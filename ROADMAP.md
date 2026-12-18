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
| 3 | Remove synthetic smoothness | ✅ done (micro-transients built but off: they did not help the metrics) |
| 4 | Digital waveguide exhaust network | ✅ `js/dsp/waveguide.js`, default for every car |
| 5 | Cylinder model (geometry, Wiebe, valve flow, crank) | ✅ `js/dsp/cylinder.js` (crank from stage 3) |
| 6 | `setLoad()`, manifold pressure, thermal model, Helmholtz | ✅ |
| 7 | Staged recalibration (Optuna / CMA-ES), holdout checks | ✅ lift chain, then physical exhaust per car |
| 8 | Acoustics: body modes, spatial sources, tunnel FDN, street, cabin, Doppler | ✅ `js/acoustics/` (see limits) |
| 9 | Character section and Factory / Sport / Race / Cinematic / Raw modes | ✅ `js/profiles/character.js` |
| 10 | Profiling, 44.1/48 kHz, offline, seeds, module split | ✅ |
| 11 | Hybrid statistical profiles (only if needed) | ⏸ not started: see "Stage 11 decision" |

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

Stage 3, second part (lift-off and micro-transients):
- **Lift-off as a chain of states.** Residual burn for `engine.cutDelay` (0.12 s), then fuel cut: unburned cylinders only pump air (`engine.pumpPressure`, `pumpLevel`, `pumpOrder`), then recovery near idle. Fuel left on the port walls is released into the pipe during the cut; it and the exhaust temperature (EGT, own thermal model with 1.2 s up / 3.5 s down) drive the overrun pops (`pops.fuelGain`). EGT also sets the speed of sound in the pipes.
- Pumping parameters tuned with `tools/calibration/tune.py` on the three lift segments (2 seeds): lift loss 13.11 → 11.82.
- **Micro-transients** (`engine.micro`): sparse Poisson cracks scaled by gas speed. They moved transient density toward the recordings on accel but made band balance worse on idle and holdouts (mean loss 11.35 → 11.47), so they are off by default.
- Holdout segments added: `mustang idle-hold`, `ferrari idle-hold`, `subaru lift-hold` (traces from `trace.py`). They are never used for tuning.

## Stage 4–5: physical exhaust (cylinders + waveguide pipes)

`exhaust.model: 'dwg'` replaces the two comb filters with a physical chain. It is the default for every car; the comb path stays available (`'comb'`):
- `js/dsp/cylinder.js`: slider-crank volume V(θ) from bore / stroke / rod / CR (1440-point table), Wiebe heat release tabulated against start and duration, exhaust valve lift curve, quasi-steady orifice flow (choked above the critical ratio) against the **port pressure fed back from the pipe**. So neighbouring pulses change each other's flow (scavenging, back-pressure). Spark timing and burn duration move with load, lift-off and residual gas; each firing's burn fraction comes from the stage-3 combustion model.
- `js/dsp/waveguide.js`: every duct is a pair of fractional delay lines (rate-limited delay changes, no zipper). Wave speeds are c ± U, c from EGT. Losses depend on length and diameter. Scattering junctions conserve flow with port admittance ∝ area (Z = ρc/A). Topology: primaries per cylinder (explicit lengths for the Subaru's unequal headers) → collector → optional turbine housing → X-pipe / H-pipe / none → quarter-wave resonator → Helmholtz resonator (neck + cavity sized from the target frequency) → muffler (stock two chambers / sport / straight / race / valved with a flap-scaled bypass) → tailpipe. The open end has frequency-dependent reflection, and radiation is a leaky differentiator (`exhaust.radiation`).
- Nothing is allocated in the audio loop (indexed loops, typed arrays, all tubes built on parameter change).
- `tools/calibration/physcheck.mjs` runs the cylinder + pipe chain alone and prints the order spectrum.

### All cars (2026-12-18)

The other 14 presets now use the physical exhaust too, with their real engine geometry (bore, stroke, rod, compression) and exhaust layout:
- two-stroke (CR250R) and rotary (RX-7, 787B) engines run the cylinder model on a 360° cycle with later, shorter port timing; rotaries use an equivalent displacement with a long-rod (near-sinusoidal) volume curve;
- the CR250R gets a two-stroke expansion chamber (diffuser, belly, baffle cone, stinger) as a new muffler type;
- single-exit turbo cars and the diesel merge the banks; V8/V10/V12 get X- or H-pipes; Porsche, Lamborghini, Lexus and the Hellcat get valved mufflers.

There are no reference recordings for these 14 cars, so they are not calibrated against recordings. Their waveguide level and a load tilt (`exhaust.dwgIdleDb`) were fitted so the exhaust stem keeps its previous level at idle, mid load and near redline within ±2 dB (the three calibrated cars show that the old balance matches the recordings within 1 dB). Checked: idle → limiter → lift for all 16 presets, no NaN, no clipping, peak ≤ 0.77; the click detector's few extra windows are in the engine, turbo and chassis stems, not the exhaust. Not checked by ear.

## Stage 6: load and manifold

- `EngineSynth.setLoad(x)` (0…1, `null` = from the pedal) sets engine load apart from the pedal; `setThrottle` is unchanged. The worklet takes `{ type: 'load' }`.
- Manifold pressure model: throttle-plate flow (plate area 1 − cos) against the engine's pumping demand (∝ rpm·MAP), with a plenum filling time of about one revolution. Load is the pressure between the closed and wide-open equilibria at the current rpm. Pedal 0 and 1 keep their old meaning, so the calibration is untouched, while part throttle now gives less load at high rpm, as a real engine does. MAP feeds the cylinder model (plus boost).
- Exhaust thermal model: see stage 3 (EGT → pops, speed of sound in the pipes).

## Stage 7: recalibration

Per car, Optuna TPE, 40 trials × 2 seeds on accel-cal / idle / lift, with the physical exhaust enabled. Tuned: blend with the old path, waveguide level, valve flow, combustion pressure, primary and mid-pipe length, order-profile share. Then a one-parameter check of the radiation coefficient (0.86 / 0.97 / 0.99 on all segments): Ferrari 0.97, the others keep 0.86.

Result, mean of 3 seeds (`python evaluate.py s6`):

| Car | band_mae idle / accel / lift | band_bias idle / accel / lift | stage-1 band_mae |
|---|---|---|---|
| Mustang | 2.25 / 2.70 / 2.60 | 1.27 / 2.27 / 2.12 | 2.80 / 2.99 / 2.69 |
| Ferrari | 2.50 / 3.85 / 4.62 | 1.50 / 1.96 / 2.91 | 1.94 / 4.58 / 4.36 |
| Subaru | 3.41 / 4.62 / 5.34 | 2.66 / 2.59 / 2.64 | 3.09 / 5.00 / 5.31 |

- Mean loss on the 12 calibration segments: 10.91 (stage 1) → 10.47 (stage 3 complete) → **9.42**.
- The `accel` segments were not used in this tuning (only `accel-cal`). They improved for all three cars: Mustang 8.19 → 8.07, Ferrari 11.23 → 8.04, Subaru 11.88 → 9.76.
- Holdouts: Ferrari idle-hold 7.18 → 6.49 (better). Subaru lift-hold 16.41 → 17.33 and **Mustang idle-hold 21.47 → 24.87 (worse)**. The two Mustang idle excerpts disagree with each other: the synth is too bright for `idle` (+2…+5 dB above 1 kHz) and too dark for `idle-hold` (−10…−17 dB). Tuning toward one moves away from the other, so this is mostly a reference problem (mic position or other noise in that excerpt), but it is a real open question.
- Regressions against stage 1: Ferrari idle 1.94 → 2.50 (stage 3 texture, see above), Ferrari lift 4.36 → 4.62 and Subaru idle 3.09 → 3.41. In the lift recordings the orders are smeared and noisy; the synth keeps clean sweeping orders.
- Visible in the spectrograms (`out/abc6/spectrograms.png`): the waveguide adds fixed pipe resonances (horizontal bands, e.g. Ferrari ~400 / 700 / 1200 Hz). Real exhausts have them, but they are stronger than in the recordings.
- **Not checked by ear.** Better numbers do not guarantee a better sound.

## Stage 8: acoustics

- `js/acoustics/room.js`: image-source early reflections for a rectangular cross-section (tunnel, garage, street canyon without a ceiling) with per-band wall absorption, recomputed with distance; FDN late field with 8 or 16 lines, Walsh–Hadamard mixing and a three-band absorption filter per line that sets RT60 per band (tested: decay ordered low > mid > high, mid within 0.5 s of the target). In the browser the FDN renders an impulse response once per environment change and a ConvolverNode plays it.
- Road surfaces (`env.surface`: asphalt, concrete, wet, gravel, grass) change the ground reflection.
- Spatial sources: each stem has its own position along the car (front-, mid-, rear-engine, bike; Ferrari 458, Murciélago and 787B are mid-engine, the 911 rear). During a pass-by each stem gets its own delay and pan, so the front and rear of the car pass at different times.
- Cabin: an airborne path (camera filter and the existing cabin modes) and a new structure-borne path (engine, gearbox and body vibration, low-passed with a floor-panel resonance, `cabin.structure`).
- `js/acoustics/scene.js` renders the same chain offline (Doppler per stem with emission-time delay, distance gain, air absorption). `node tools/calibration/render.cjs scenes` writes dry / open / street / tunnel / garage / interior / pass-by / tunnel pass-by for each car.
- Limits: the live pass-by still uses one shared Doppler path for the whole car plus per-stem offsets; there is no per-band ER filtering per tap (one shared low-pass); body resonances are the existing panel-rattle and cabin-mode filters.

## Stage 9: character

`js/profiles/character.js`: macros realism, aggression, warmth, depth, growl, rasp, scream, punch, roughness, cinematic (−1…1, 0 = as calibrated) and modes Factory / Sport / Race / Cinematic / Raw. They act on the parameters, both live and in export, and are exactly neutral at zero (tested). New UI section "Character".

## Stage 10: performance and reproducibility

- `node tools/calibration/render.cjs perf`: 128-sample blocks, mean 0.29–1.17 ms (11–40 % of the 2.67 / 2.90 ms budget at 48 / 44.1 kHz), measured while three tuners ran on the same machine. The waveguide adds 0.1–0.25 ms per block. Worst single blocks (2–33 ms) are JIT warm-up and machine load; check in a browser profiler before relying on low-end devices.
- Tests (`node --test tests/engine.cjs`, 11): identical output for the same seed and different output for another seed at 44.1 and 48 kHz with the physical model and a character mode; manifold / setLoad; physical exhaust stays finite for every preset; character neutrality; FDN RT60.
- Test scenarios (`render.cjs tests` and `scenes`): no NaN, no clipping, |DC| < 7e-4, peak ≤ 0.93. The click detector flags 4–8 windows in `tipLift` for Ferrari and Subaru; the stage-1 code gives the same count without pops (sharp combustion pulses when the throttle reopens at low rpm), and Mustang's 4 are overrun pops.
- Modules: `js/dsp/` (waveguide, cylinder), `js/acoustics/` (room, scene), `js/profiles/` (character). The worklet is now an ES module (works in AudioWorklet and Node 22).

## Stage 11 decision

Not started. The procedural path still improves with each stage (calibration loss 10.91 → 9.42, accel holdouts better for all three cars), so it has not hit a ceiling. The clearest remaining gaps — lift texture (smeared orders and noise), the Mustang idle disagreement and the strength of the fixed pipe resonances — are model and reference questions, not reasons to embed recorded material.

## Next steps

1. Listen: A/B/C files in `tools/calibration/out/abc6/` (A = recording, B = stage 1, C = now, matched loudness).
2. Lift texture: order smearing during fuel cut (cycle-to-cycle phase noise of pumping cylinders) and broadband flow noise in the pipe.
3. Resolve the Mustang idle reference disagreement (a third excerpt, or weight the two).
4. Damp the fixed waveguide resonances where the recordings show less (wall losses, muffler packing).
5. Check the 14 uncalibrated cars by ear; find reference recordings for them to calibrate like the first three.

## Licences and references

- Reference recordings: Wikimedia Commons, CC BY 3.0. Authors and links are in docs/calibration.md. No recording audio is embedded in the synth.
- No code or data was taken from other engine-sound projects (AngeTheGreat Engine Simulator, digital-waveguide engine sound papers); their licences were not checked because nothing from them is used. The waveguide follows textbook digital-waveguide theory (J. O. Smith, *Physical Audio Signal Processing*); slider-crank geometry and Wiebe heat release follow standard engine texts (Heywood, *Internal Combustion Engine Fundamentals*).
