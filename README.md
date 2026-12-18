# Engine Sound Synth · procedural car engine audio for racing games

**A browser synthesizer that generates each cylinder firing on the audio clock without recordings. Export seamless rpm loops, stems and one-shots for your game.**

[![Visits](https://hits.sh/rawcommit-dev.github.io/engine-sound-synth.svg?view=total&label=demo%20visits&color=14b8a6)](https://hits.sh/rawcommit-dev.github.io/engine-sound-synth/)

[**▶ Live demo**](https://rawcommit-dev.github.io/engine-sound-synth/)

![Main screen: Lamborghini Murciélago preset bouncing off the rev limiter](docs/main.jpg)

## How it works

Mustang GT, Ferrari 458 and Impreza STI use [calibrated engine orders](docs/calibration.md) at idle, under load and during throttle lift. The exhaust settings let you adjust their contribution.

In **Combustion pulse**, raise **Exhaust pressure pulse** (`engine.pressure`, default 0.8) to sharpen individual exhaust beats. Raise **Throttle punch** (`engine.punch`, default 0.65) to accent rapid throttle openings. This accent fades under steady load, so audition it during acceleration. For a game using fixed-load loops, capture a throttle transition separately if you want that accent.

1. **Pulse.** Cylinder impacts excite a block resonance and opposing banks drive a low rocking mode. Intake pulses follow a separate crank phase and continue through ignition cuts. Exhaust pulses combine a pitched body, a short pressure front and a negative tail. They arrive at the collector according to each header delay. The primary runner and airbox resonances stay roughly fixed as the firing rate rises. These are acoustic approximations tuned for games.
2. **Firing order and banks.** Pulses fire in the real order (V8 cross-plane `1-8-4-3-6-5-7-2`, banks A = 1,3,5,7 / B = 2,4,6,8 → the uneven `A-B-B-A-B-A-A-B` burble). The two banks are tuned apart (semitone, minor third, fifth, octave), which is the main timbre control. Uneven crank intervals (V-twin 315°/405°, odd-fire V6), per-cylinder header delays (Subaru rumble), per-cylinder pitch and level differences, turbulent body noise inside each pulse, idle misfires (2-stroke) and ±1–3 % jitter in time, pitch and level are all configurable.
3. **Audio-clock scheduling.** Firing frequency = rpm / 60 × cylinders / 2 for a 4-stroke (V8 at 1000 rpm ≈ 66.7 Hz). The AudioWorklet accumulates a continuous cycle phase and fires a pulse when the phase crosses the next event, with sub-sample offset. No timers, no frame-rate dependence, no clicks when rpm changes.
4. **One knob drives everything.** `t = (rpm − idle) / (redline − idle)` feeds curves (linear, pow, smoothstep, exp or a table) for pulse pitch (+0…+7 semitones), a peaking EQ (800 Hz → 2.5 kHz, +0 → +6 dB), exhaust noise, distortion and the high-rpm scream above t ≈ 0.8. Throttle adds drive and low end; lift-off gets quieter and crackles.
5. **Chain.** Pulses → exhaust waveguide per bank (comb filter from pipe length/diameter, muffler, resonator, straight pipe, X-pipe) → 4× oversampled tanh distortion → EQ → mix with noise, intake, turbo, supercharger and gearbox → compressor/limiter.
6. **The dirt around the tone.** A clean synth sounds like a drum machine; real engines are recognised by everything around the fundamental. Every firing burns a little differently (correlated cycle-to-cycle variation of pitch sweep, length, click and turbulence, strongest at idle), and the pulse shape follows load (harder and longer on throttle, softer and airier off it). Around it: alternator whine, injector ticking, timing-chain whir, fuel-pump hum, belt squeal on fast revs, panel rattle when the firing frequency hits a panel resonance, exhaust heat-shield ticks at idle and on lift-off, and a driveline lash clunk on throttle changes.
7. **Rev limiter.** At t ≥ ~0.98: 15–30 Hz tremolo at 80–100 % depth, rpm bouncing in a ±100–200 rpm saw, skipped firings and pops.

![Deep settings: engine configuration, pulse, jitter, limiter](docs/settings.jpg)

## Features

- **Engines:** inline I3/I4/I5/I6, V6 (even and odd-fire), V8 cross-plane and flat-plane, V10, V12, boxer-4/6, 2- and 4-rotor Wankel, 45° V-twin, single-cylinder 2-stroke, diesel knock, or your own cylinder count, firing order, banks and intervals.
- **Exhaust:** pipe length and diameter (resonance), damping, muffler, Helmholtz resonator, straight pipe, 2-stroke expansion chamber, bank B delay and length, X-pipe crossover, stereo width.
- **Pops & bangs:** decel pops that fade out after lift-off, backfire series, pops on shifts and on the limiter, anti-lag (ALS).
- **Forced induction:** turbo (whistle grows with boost, spool rpm, lag, twin turbo, blow-off or flutter on lift-off), supercharger (Roots, twin-screw, centrifugal whine tied to rpm).
- **Intake and transmission:** induction roar, VTEC-style cam switch, gear whine, straight-cut gearbox, shift clunk, shifts with ignition cut and rpm drop.
- **Accessories & rattles:** alternator, injectors, timing chain, fuel pump, belt squeal, panel / trim rattle with its own resonance, exhaust hanger ticks, driveline lash. They get their own stem, so a game can mix them separately.
- **Listener acoustics (live):** cabin resonances (fixed modes that boom when an engine harmonic passes through them), environments (open road with ground reflection, city street, tunnel, parking garage, race track, mountain road with echo) built from early reflections and a matching reverb tail, distance with inverse-distance level and air absorption. Camera and environment stay when you switch cars. Exports stay dry so your game engine can add its own space.
- **Test bench:** big rpm slider, hold-to-rev **GAS** button (space bar) with flywheel inertia, drive mode with a gearbox (auto or ↑/↓), tachometer with boost and limiter, oscilloscope + spectrum, camera positions (outside / cabin / exhaust / engine bay), place and distance, Doppler fly-by (`F`).
- **Stems:** engine, exhaust, intake, turbo, supercharger, transmission, pops, accessories & rattles — each with mute, solo and gain.
- **Presets:** 16 car presets, your own presets in localStorage, JSON save and load.

### Car presets

| Car | Engine |
|---|---|
| Nissan Skyline GT-R (R34) | RB26DETT 2.6 I6 twin-turbo |
| Mazda RX-7 (FD3S) | 13B-REW twin-rotor, twin-turbo |
| Mazda 787B | R26B 4-rotor |
| Subaru Impreza WRX STI | EJ257 boxer-4 turbo, unequal headers |
| Honda S2000 | F20C 2.0 I4 VTEC |
| Honda Civic Type R (EK9) | B16B 1.6 I4 VTEC |
| Lexus LFA | 1LR-GUE 4.8 V10 |
| Ferrari 458 Italia | F136 4.5 flat-plane V8 |
| Lamborghini Murciélago LP640 | 6.5 V12 |
| Porsche 911 GT3 (991) | 4.0 flat-6 |
| Audi Sport quattro S1 E2 | 2.1 I5 turbo, anti-lag |
| Ford Mustang GT | 5.0 Coyote cross-plane V8 |
| Dodge Challenger SRT Hellcat | 6.2 V8, twin-screw supercharger |
| Ford F-250 Super Duty | 6.7 turbo-diesel V8 |
| Harley-Davidson | 45° V-twin |
| Honda CR250R | 250 cc single-cylinder 2-stroke |

## Export for games

**Export ZIP** renders with an `OfflineAudioContext` running the same AudioWorklet as the live sound, so what you hear is what you get:

```
loops/idle.wav
loops/on/rpm_01000.wav … rpm_09000.wav     # on-load (throttle)
loops/off/rpm_01000.wav …                  # off-load (lift-off)
loops/limiter.wav
loops/stems/<stem>/…                       # optional per-stem loops
oneshots/blowoff.wav, backfire_series_*.wav, bang_*.wav, crackle.wav, shift_up.wav, shift_clunk.wav, rev_blip.wav
stems/engine.wav … stems/chassis.wav, stems/_mix.wav   # idle → full throttle → limiter → lift-off run
manifest.json
```

- Loops are seamless: their length is a whole number of engine cycles and the tail is crossfaded into the head. Loop points are written to the WAV `smpl` chunk (read by most samplers and middleware) and to `manifest.json`.
- 48 / 44.1 / 22.05 kHz, 16 or 24 bit, stereo or mono, rpm step, loop length and gain are all selectable.
- `manifest.json` lists every file with its `rpm`, `load`, `loopStart`/`loopEnd`, plus the full parameter set. Playback in a game: crossfade the two nearest loops by rpm, pitch each by `rpm / loop.rpm`, blend the on/off sets by throttle.

## API

```js
import { EngineSynth } from './js/engine-synth.js';

const synth = new EngineSynth({ preset: 'ferrari-458' });
await synth.start();              // call from a user gesture (browser autoplay rules)
synth.setRPM(6500);               // drive it from your own physics
synth.setThrottle(1);             // 0…1 pedal: on-throttle / lift-off
synth.setLoad(0.4);               // optional 0…1 engine load from your torque model; null = from pedal
synth.setPreset('mazda-rx7-fd');
synth.setParam('exhaust.length', 1.8);
synth.setStemSolo('turbo', true);
synth.trigger('backfire');        // 'bov' | 'bang' | 'crackle' | 'shift'
synth.stop();
```

The demo page exposes the instance as `window.synth`. The offline renderer is available too:

```js
import { exportPack, renderStems } from './js/export.js';
const { blob, manifest } = await exportPack(synth.getParams(), { sr: 48000, rpmStep: 500 });
```

## Run locally

It is a static site: no build step, no dependencies. AudioWorklet needs `http://`, so use any static server:

```bash
git clone https://github.com/rawcommit-dev/engine-sound-synth.git
cd engine-sound-synth
python -m http.server 8000     # or: npx serve
# open http://localhost:8000
```

Files: `js/engine-worklet.js` (DSP, runs on the audio thread and in offline export), `js/engine-synth.js` (API, audio graph, car simulation), `js/presets.js` (defaults, layouts, presets, UI schema), `js/export.js` (offline render, WAV, ZIP), `js/ui.js` (interface).

## Disclaimer

All sounds are a procedural approximation produced by synthesis. They are not recordings of real vehicles. Car and engine names are used only to describe the character a preset aims for; no logos, brand imagery or recordings are used. All trademarks belong to their respective owners, and this project is not affiliated with or endorsed by any of them.

## License

[MIT](LICENSE) © RawCommit
