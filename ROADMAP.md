# Roadmap: living procedural engine sound

Goal: realistic, non-synthetic engine sound (Forza / GT7 / ACC / BeamNG level), fully procedural, keeping the UI, export, presets and public API.
Priority cars: **Mustang GT S550** (Coyote cross-plane V8), **Ferrari 458** (F136 flat-plane V8), **Subaru Impreza STI GDB** (EJ257 boxer, unequal headers). Other presets follow once these three are good.

Fix problems at the source and in the physics, not with EQ, distortion, noise or reverb. Better metrics do not guarantee a better sound by ear. Every result below is measured and was not judged by listening.

## How to measure (from the repository root)

```
python -m venv tools/calibration/.venv
tools/calibration/.venv/Scripts/python -m pip install numpy scipy soundfile librosa optuna matplotlib
# reference recordings (CC BY 3.0, see docs/calibration.md) → tools/calibration/refs/{mus,fi,fer,sub}.opus
node --test tests/engine.cjs
cd tools/calibration
../calibration/.venv/Scripts/python evaluate.py <tag>                 # 3 seeds, all reference segments
../calibration/.venv/Scripts/python evaluate.py <tag> --worklet file   # same with another engine-worklet.js
node render.cjs tests out/<tag>/tests                                  # synthetic scenarios + click/NaN/DC/clip stats
node render.cjs perf out/<tag>                                         # ms per 128-frame block, 44.1 and 48 kHz
../calibration/.venv/Scripts/python abc.py <beforeTag> <afterTag>      # A/B/C WAV + spectrograms + texture chart
```

`out/`, `refs/` and `.venv/` are not committed. The baseline engine for comparisons is the previous commit's `js/engine-worklet.js` (`git show <rev>:js/engine-worklet.js > out/abl/head.cjs`, then `--worklet out/abl/head.cjs`).

## Metrics (tools/calibration/metrics.py)

| Metric | What it measures |
|---|---|
| band_mae | frame-wise band balance error from docs/calibration.md (the historic number) |
| band_bias | error of the **mean** band balance (dB) |
| band_std | frame-to-frame fluctuation of band levels, reference / synth |
| mrstft | multi-resolution (256/1024/4096) log spectrum distance, level-normalized |
| order_err | order spectrum error (angle-domain resampling, 720° cycles, orders 0.5–12) |
| order_var | how much each order's level moves over time (dB std over 4-cycle blocks) |
| width_db | energy beside each order relative to the order itself (harmonic broadening) |
| cycle_var | normalized difference between successive 720° cycles (0 = identical cycles) |
| hnr_db | half-order harmonic to noise ratio, 50–4000 Hz |
| mod_slow | share of envelope modulation energy at 2–30 Hz |
| lvl_std_db, crest, transients/s | envelope statistics |
| rpm_dev | harmonic-summation + Viterbi RPM tracker vs the given trace (unreliable at idle) |
| loss | weighted sum, each term normalized; texture terms compare synth to reference values |

**Important:** band_mae compares frames one by one. Two random signals with identical statistics still differ frame by frame: the same synth with seeds 42 and 7 gives 0.6–1.6 dB band_mae (baseline) and 0.9–2.1 dB after stage 3. A synth that fluctuates like the recording therefore scores a higher band_mae than a perfectly steady one. Use band_bias for spectral balance and band_std / cycle_var / order_var for texture. Always average several seeds.

## Status

| # | Stage | Status |
|---|---|---|
| 1 | Baseline: code study, renders, tests, performance | ✅ done |
| 2 | Analysis system `tools/calibration/` | ✅ core done (see open items) |
| 3 | Remove synthetic smoothness | 🟡 mostly done: lift-off chain and micro-transients open |
| 4 | Digital waveguide exhaust network | ⏳ |
| 5 | Cylinder model (geometry, Wiebe, valve flow, crank) | ⏳ |
| 6 | `setLoad()`, manifold pressure, thermal model, Helmholtz | ⏳ |
| 7 | Staged recalibration (Optuna / CMA-ES), holdout checks | ⏳ |
| 8 | Acoustics: body modes, spatial sources, tunnel FDN, street, cabin, Doppler | ⏳ |
| 9 | Character section and Factory / Sport / Race / Cinematic / Raw modes | ⏳ |
| 10 | Profiling, 44.1/48 kHz, offline, seeds, module split | 🟡 measurement in place |
| 11 | Hybrid statistical profiles (only if needed) | ⏸ only if procedural hits a ceiling |

## Stage 1: baseline (2026-12-18, commit 7a111fe)

- The working tree was clean; the Codex calibration (tests, docs/calibration.md, measured order tables) was already committed in 7a111fe.
- `node --test tests/engine.cjs`: 6/6 pass.
- The band metric reproduced the documented numbers for 8 of 9 cases (e.g. Subaru 3.03 / 4.95 / 5.29 exactly). The Ferrari idle excerpt comes from the **Fi Exhaust** recording (`fi.opus`, 30–34 s), not from the Valvetronic one. With that file it gives 1.97 exactly.
- Performance (Node, 128-frame blocks): 0.15–0.4 ms average per block = 6–14 % of the 2.67 ms budget at 48 kHz. Worst single blocks are 2–9 ms in Node. This is probably JIT/GC warm-up and still needs checking in a browser worklet.
- Scenario checks: no NaN, no clipping (peak ≤ 0.61), DC < 2e-3 (limiter scenes show −1.6e-3, which predates this work).

Baseline, mean of seeds 42 / 7 / 1001 (`out/base`):

| Car | band_mae idle / accel / lift | band_bias idle / accel / lift | cycle_var ref / synth (accel) | order_var ref / synth (accel) |
|---|---|---|---|---|
| Mustang | 2.80 / 2.99 / 2.69 | 1.78 / 2.74 / 2.27 | 0.44 / 0.25 | 4.10 / 2.61 |
| Ferrari | 1.94 / 4.58 / 4.36 | 1.11 / 3.80 / 2.54 | 0.75 / 0.40 | 6.00 / 4.27 |
| Subaru | 3.09 / 5.00 / 5.31 | 2.44 / 3.55 / 3.05 | 0.30 / 0.21 | 6.98 / 4.16 |

The numbers confirm the complaints. In every segment, successive cycles of the recordings differ 1.2–2.5× more than in the synth. Order levels move more in the recordings, and their harmonics are wider. The synth was too clean.

## Stage 2: analysis system

Done: `scenarios.cjs` (reference segments, baselines and synthetic tests), `render.cjs` (Node renderer with stats and perf), `metrics.py`, `evaluate.py` (multi-seed), `abc.py`, `bands.py`, `banddelta.py`.
Order tracking resamples to the crank angle (256 samples per 720° cycle). The DFT over whole cycles puts half-orders exactly on bins.

Open items:
- RPM tracker: harmonic summation and Viterbi work under load. At idle the rpm lines are too weak and the tracker runs to the search limit. Needs cepstrum and a better order set.
- Crank-synchronous / broadband / transient separation exists only as numbers (sync fraction, hnr, transients/s). A synchronous-average residual signal is still to be written.
- Optuna / CMA-ES loop (stage 7).
- Independent holdout segments: only the "accel-cal" vs "accel" split exists so far. Idle and lift need second excerpts.

## Stage 3: remove synthetic smoothness

Implemented in `js/engine-worklet.js`:

1. **Working-cycle variants.** Each measured order table (per rpm knot, idle and coast) is built as 6 variants with scattered amplitude and phase. Variants keep each order's geometric-mean amplitude, because the levels were fitted as mean dB. Playback crossfades continuously between random variants with constant power, correcting for the expected correlation between variants.
2. **Three harmonic groups** with their own dynamics. Low (orders ≤ 4) stays phase-locked to the crank, with small slow level drift and 3-cycle crossfades, and has no chorus. Mid (≤ 9) has moderate scatter and 1-cycle crossfades. High has strong scatter and ½-cycle crossfades. Each group level follows a slow (0.7 s) and a fast (60 ms) correlated process. The low and mid groups also follow the combustion pressure drift.
3. **Combustion coupling between cycles.** Each firing has its own burn strength. Residual gas couples successive cycles of one cylinder: a weak burn strengthens the next one (coefficient −0.35, fading to 0 at full load). Burn strength modulates the order waveform per firing slot. Interpolation runs between already-fired slots, so it never steps.
4. **Crank speed from torque scatter.** Each firing kicks the crank speed in proportion to its burn deviation. The kick scales as (idle/rpm)² for flywheel inertia and falls with load. Speed relaxes with τ = 0.2 s. The resulting crank angle drift frequency-modulates every order in proportion to its order number, which widens the high harmonics. It also drives the pulse scheduler.
5. **Turbulent jet noise.** Tailpipe flow noise has amplitude ∝ |v|^1.5 of the instantaneous pulse (dipole power ∝ U³ scaling). Its band centre sits at the Strouhal frequency 0.2·U/D, which moves with rpm and load. Mixed with the existing port noise per car (`jet`: Mustang 0.6, Ferrari 0.15, Subaru 0.5).
6. **Idle-speed governor** (`engine.idleMode`: stock / warm / rough / cam / cold). A damped second-order loop is driven by slow torque noise and combustion quality. Modes set disturbance, damping, hunting frequency, fast-idle offset and burn scatter. The parameter is available in the UI.

Results, mean of 3 seeds (`out/s3h`):

| Car | band_mae idle / accel / lift | band_bias idle / accel / lift | cycle_var ref / before / after (accel) | order_var ref / before / after (accel) |
|---|---|---|---|---|
| Mustang | 2.84 / 3.06 / 2.76 | 1.71 / 2.84 / 2.28 | 0.44 / 0.25 / 0.32 | 4.10 / 2.61 / 3.16 |
| Ferrari | 2.46 / 4.62 / 4.43 | 1.22 / 3.86 / 2.60 | 0.75 / 0.40 / 0.48 | 6.00 / 4.27 / 4.55 |
| Subaru | 3.05 / 4.97 / 5.51 | 2.24 / 3.55 / 3.05 | 0.30 / 0.21 / 0.25 | 6.98 / 4.16 / 4.41 |

The mean loss over all 12 segments went from 10.91 to 10.52 (lower is better).

Regressions and their cause:
- **Ferrari idle** band_mae 1.94 → 2.46. The mean balance (band_bias) moved only 1.11 → 1.22. The rest is frame-wise fluctuation: band_std 0.97 → 1.92, recording 1.75. This is the expected texture cost of band_mae (see Metrics). The remaining low-band rise (+1 dB at 38–170 Hz) comes from crank-speed modulation. It was reduced by halving the crank kick (0.0055 → 0.003).
- **Subaru lift** 5.31 → 5.51 (bias unchanged at 3.05). Lift has no stage-3 work yet.
- Accel and the other idle values changed by less than ±0.07 dB, which is within seed noise.

Dead ends, kept for the record:
- RMS-normalized variants and group gains shifted the mean dB spectrum by up to −1.8 dB at high orders (Jensen: a fluctuating level has a lower mean dB). Fixed with geometric-mean normalization.
- A plain linear crossfade between variants with independent phases lost about 1.8 dB of high-order power mid-fade. Fixed with constant-power crossfading.
- Strouhal noise at the tailpipe alone moved the Ferrari's flow noise from ~550 Hz down to ~200 Hz, giving −1 to −2 dB above 400 Hz. A "primary runner jet" at higher velocity made the Mustang about 7 dB too bright above 1.5 kHz. Kept: the calibrated port noise plus a per-car tailpipe share.

Still open in stage 3:
- **Lift-off state chain:** residual burn → fuel cut with air pumping → recovery, and pops from fuel that has built up in the pipe. Lift texture is the furthest from the recordings: Subaru lift band_std is 4.75 in the recording and 1.0 in the synth, Ferrari lift cycle_var is 0.82 vs 0.44.
- Quiet micro-transients (valve seating, small knocks): transient density is not yet compared with the recordings.
- Check how the lift-off pitch drop sounds against the lift segments (rpm traces exist).

## Next steps (in order)

1. Stage 3 lift-off chain and micro-transients, measured on the lift segments.
2. Stage 2: second idle and lift excerpts for holdout, idle-capable rpm tracker, synchronous-average residual.
3. Stage 4: waveguide exhaust for the Mustang first, behind a parameter, keeping the comb path until the measurements confirm the replacement.

## Licences and references

- Reference recordings: Wikimedia Commons, CC BY 3.0. Authors and links are in docs/calibration.md. No recording audio is embedded in the synth.
- Not yet studied: AngeTheGreat Engine Simulator (check its licence before borrowing any idea or code) and digital-waveguide engine sound publications.
