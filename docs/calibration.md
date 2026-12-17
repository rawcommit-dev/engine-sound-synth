# Engine sound calibration

The three profiles in `js/engine-worklet.js` synthesize engine orders from crank phase. Order 1 means one period per crank revolution. The tables span two revolutions to include half orders. They contain rounded, adjusted amplitudes. Phases are designed, and no audio from the reference recordings is played or embedded in the synth.

The profile blends idle, overrun and acceleration with throttle and shaft speed. Load, combustion variation, cylinder levels and ignition cuts affect the result. The nearest acceleration row is held outside the measured RPM knots. Use **Engine order profile** and **Measured engine orders** in the exhaust settings. A mismatched layout bypasses the profile. Setting the blend to zero retains the new stem gains.

## Idle and throttle lift

The idle and lift comparisons use the band metric below. Each WAV contains a mono recording excerpt, the previous acceleration-calibrated synth and the updated synth, in that order. Each segment has matched RMS and short fades. Sources are credited below under CC BY 3.0. The lift excerpt for Ferrari is a separate [458 Italia Valvetronic recording by FiExhaust](https://commons.wikimedia.org/wiki/File:Ferrari_458_Italia_with_Valvetronic_exhaust_-_engine_and_exhaust_sound_%28YouTube_Wp-jyaRhL4E%29.opus).

| Model | Idle (s) | Idle MAE (dB) | Lift (s) | Lift MAE (dB) |
|---|---:|---:|---:|---:|
| Mustang | 58.25–60.75 | 12.38 → 3.04 | 176.78–179.48 | 5.15 → 2.76 |
| Ferrari | 30–34 | 5.95 → 1.97 | 28.08–30.33 | 5.04 → 4.30 |
| Subaru | 154–158 | 10.34 → 3.03 | 288.28–291.88 | 10.03 → 5.29 |

These are in-sample comparisons. Mustang idle is the settling period after startup. Ferrari lift is a rapid rev drop, while the other two clips cover the coasting part of lift. The exact pedal timing and RPM are unknown. Reference tracks use estimated speeds. The browser examples use each preset's normal idle speed.

Use the render settings below with zero initial boost. For idle use neutral and zero throttle. For lift use second gear, full throttle during warm-up, then zero. Interpolate these frequency traces as in the acceleration measurement.

| Model | Idle step / multiplier | Idle Hz | Lift step / multiplier | Lift Hz |
|---|---|---|---|---|
| Mustang | 0.5 s × 15 | 67 65 63 62 61 60 | 0.3 s × 24 | 176 170 164 164 158 152 146 141 141 135 |
| Ferrari | 0.5 s × 15 | 66 66 65 65 65 64 64 64 64 | 0.15 s × 30 | 270 234 211 193 173 149 135 111 94 82 70 64 59 53 50 47 |
| Subaru | 1 s × 30 | 27 27 27 27 27 | 0.3 s × 30 | 117 117 117 117 116 116 114 113 113 111 111 110 110 |

Rechecking the acceleration excerpts in the Check column after this update gave 2.99, 4.61 and 4.95 dB respectively. The acceleration table below records the earlier calibration pass.

## Sources

All three recordings are available via Wikimedia Commons under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The comparison files use excerpts folded to mono with short fades and matched RMS. The spectrograms show normalized power derived from these excerpts.

| Recording and author | Calibration (s) | Check (s) |
|---|---:|---:|
| [Ford Mustang GT S550, Cestni dirkač](https://commons.wikimedia.org/wiki/File:Ford_Mustang_GT_%28S550%29_-_engine_and_exhaust_sound_%28YouTube_2ceiDjGgpI8%29.opus) | 103.58–106.28 | 106.98–109.08 |
| [Ferrari 458 Italia with Fi Exhaust, FiExhaust](https://commons.wikimedia.org/wiki/File:Ferrari_458_Italia_with_Fi_Exhaust_-_engine_and_exhaust_sound_%28YouTube_bGvBhSWv1dw%29.opus) | 102.08–106.48 | 85.08–87.78 |
| [Subaru Impreza STI with A.R.T. Titanium exhaust, Great Explorer](https://commons.wikimedia.org/wiki/File:Subaru_Impreza_STI_with_modified_exhaust_-_engine_and_exhaust_sound_%28YouTube_7c4BSSRq3bo%29.opus) | 279.08–285.08 | 322.58–325.38 |

## Measurement

RPM is estimated from rising harmonic lines without tachometer data. For each trace below, multiply Hz by the stated factor and interpolate linearly. The assumed orders are 2.5, 4 and 2, respectively. These assignments are uncertain, particularly for the Ferrari. Motion, microphone response and exhaust modifications are part of the recordings.

| Car | Step (s) | RPM per Hz | Calibration trace (Hz) | Check trace (Hz) |
|---|---:|---:|---|---|
| Mustang | 0.3 | 24 | 158 174 183 195 210 222 234 246 262 275 | 222 229 235 245 253 264 274 283 |
| Ferrari | 0.2 / 0.3 | 15 | 105 109 115 121 132 142 153 167 178 193 204 218 234 255 268 281 300 321 342 360 381 398 416 | 85 91 96 105 114 121 138 156 173 189 |
| Subaru | 0.5 / 0.4 | 30 | 90 95 100 105 111 117 124 134 141 150 158 166 175 | 113 123 136 148 160 172 185 195 |

Render the dry mix at 48 kHz, 128 frames per block, full throttle, gear 2, seed 42, initial boost 0.6. Discard 0.5 s of warm-up and lead the RPM target by 25 ms to compensate for smoothing. The previous mix uses zero profile blend and default engine, intake, turbo and chassis gains.

Fold to mono, resample to 12 kHz and use a 2048-sample Hann window every 20 ms. Exclude bins below 38 Hz and normalize each frame to unit total power. Sum power between successive band edges at 38, 100, 170, 260, 400, 620, 950, 1500, 2400, 4000 and 6000 Hz. Average the absolute differences in 10 log10(power + 0.00001) over bands and frames.

| Car | Calibration MAE before → after (dB) | Check MAE before → after (dB) |
|---|---:|---:|
| Mustang | 7.73 → 3.60 | 5.85 → 3.02 |
| Ferrari | 10.01 → 4.95 | 6.52 → 5.16 |
| Subaru | 10.61 → 5.11 | 10.09 → 4.99 |

Check excerpts come from different times in the same recordings. The metric describes relative spectral balance during these pulls. It does not measure perceived realism, spatial acoustics, idle or lift-off.

## Tooling and stage-3 texture

`tools/calibration/` contains the renderer, metrics and evaluation used here (see ROADMAP.md). The Ferrari idle excerpt (30–34 s) comes from the Fi Exhaust recording; the Ferrari lift excerpt comes from the Valvetronic recording.

Since stage 3, cycles of the order tables vary like a real engine (variants, harmonic groups, combustion coupling, crank speed scatter). The frame-wise band MAE above then includes the fluctuation of both signals: two seeds of the same synth already differ by 0.9–2.1 dB. Compare averages over several seeds and read band_bias for spectral balance.
