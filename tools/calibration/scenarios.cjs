// Reference excerpts and synthetic test scenarios for the three priority cars.
// Reference audio: Wikimedia Commons, CC BY 3.0 (see docs/calibration.md).
// The .opus files live in tools/calibration/refs/ (not committed).
'use strict';

const CARS = {
  mustang: { preset: 'ford-mustang-gt', title: 'Ford Mustang GT S550' },
  ferrari: { preset: 'ferrari-458', title: 'Ferrari 458 Italia' },
  subaru: { preset: 'subaru-impreza-sti', title: 'Subaru Impreza STI GDB' },
};

// Measured segments. trace = fundamental-line Hz sampled every `dt` seconds,
// rpm = Hz * k. mode: accel (full throttle, gear 2, boost 0.6),
// idle (neutral, throttle 0, boost 0), lift (gear 2, full throttle during
// warm-up, then 0, boost 0). Values from docs/calibration.md.
const SEGMENTS = [
  { car: 'mustang', name: 'accel-cal', file: 'mus.opus', a: 103.58, dt: 0.3, k: 24, mode: 'accel', hz: [158, 174, 183, 195, 210, 222, 234, 246, 262, 275] },
  { car: 'mustang', name: 'accel', file: 'mus.opus', a: 106.98, dt: 0.3, k: 24, mode: 'accel', hz: [222, 229, 235, 245, 253, 264, 274, 283] },
  { car: 'mustang', name: 'idle', file: 'mus.opus', a: 58.25, dt: 0.5, k: 15, mode: 'idle', hz: [67, 65, 63, 62, 61, 60] },
  { car: 'mustang', name: 'lift', file: 'mus.opus', a: 176.78, dt: 0.3, k: 24, mode: 'lift', hz: [176, 170, 164, 164, 158, 152, 146, 141, 141, 135] },
  { car: 'ferrari', name: 'accel-cal', file: 'fi.opus', a: 102.08, dt: 0.2, k: 15, mode: 'accel', hz: [105, 109, 115, 121, 132, 142, 153, 167, 178, 193, 204, 218, 234, 255, 268, 281, 300, 321, 342, 360, 381, 398, 416] },
  { car: 'ferrari', name: 'accel', file: 'fi.opus', a: 85.08, dt: 0.3, k: 15, mode: 'accel', hz: [85, 91, 96, 105, 114, 121, 138, 156, 173, 189] },
  { car: 'ferrari', name: 'idle', file: 'fi.opus', a: 30, dt: 0.5, k: 15, mode: 'idle', hz: [66, 66, 65, 65, 65, 64, 64, 64, 64] },
  { car: 'ferrari', name: 'lift', file: 'fer.opus', a: 28.08, dt: 0.15, k: 30, mode: 'lift', hz: [270, 234, 211, 193, 173, 149, 135, 111, 94, 82, 70, 64, 59, 53, 50, 47] },
  { car: 'subaru', name: 'accel-cal', file: 'sub.opus', a: 279.08, dt: 0.5, k: 30, mode: 'accel', hz: [90, 95, 100, 105, 111, 117, 124, 134, 141, 150, 158, 166, 175] },
  { car: 'subaru', name: 'accel', file: 'sub.opus', a: 322.58, dt: 0.4, k: 30, mode: 'accel', hz: [113, 123, 136, 148, 160, 172, 185, 195] },
  { car: 'subaru', name: 'idle', file: 'sub.opus', a: 154, dt: 1, k: 30, mode: 'idle', hz: [27, 27, 27, 27, 27] },
  { car: 'subaru', name: 'lift', file: 'sub.opus', a: 288.28, dt: 0.3, k: 30, mode: 'lift', hz: [117, 117, 117, 117, 116, 116, 114, 113, 113, 111, 111, 110, 110] },
  // Holdout excerpts (not used for tuning). Traces from tools/calibration/trace.py.
  { car: 'mustang', name: 'idle-hold', file: 'mus.opus', a: 61, dt: 0.5, k: 15, mode: 'idle', hz: [61, 61, 61, 61, 61, 61, 61] },
  { car: 'ferrari', name: 'idle-hold', file: 'fi.opus', a: 25, dt: 0.5, k: 15, mode: 'idle', hz: [67.3, 67.2, 67.6, 66.2, 66.1, 66.7, 65.7, 65.2, 65.8] },
  { car: 'subaru', name: 'lift-hold', file: 'sub.opus', a: 302, dt: 0.5, k: 30, mode: 'lift', hz: [131.4, 128.2, 123.7, 117.8, 111.6, 105.5, 100.3, 95.6, 91.4, 87.3, 82.9, 78.9, 74] },
];

// Baseline band-MAE (dB) recorded by the previous calibration (docs/calibration.md).
const BASELINE = {
  mustang: { idle: 3.04, accel: 2.99, lift: 2.76 },
  ferrari: { idle: 1.97, accel: 4.61, lift: 4.30 },
  subaru: { idle: 3.03, accel: 4.95, lift: 5.29 },
};

// Synthetic test scenarios. rpm/thr in fractions of the idle..redline span
// (`k`) or absolute (`abs`). Times in seconds.
const TESTS = {
  idle15: { seconds: 15, gear: 0, rpm: [[0, 0, 'k']], thr: [[0, 0]] },
  slowPull: { seconds: 12, gear: 2, rpm: [[0, 0.05, 'k'], [0.5, 0.05, 'k'], [11.5, 0.97, 'k'], [12, 0.97, 'k']], thr: [[0, 1]] },
  fastPull: { seconds: 5, gear: 2, rpm: [[0, 0.05, 'k'], [0.3, 0.05, 'k'], [4.6, 0.97, 'k'], [5, 0.97, 'k']], thr: [[0, 1]] },
  blip: { seconds: 5, gear: 0, rpm: [[0, 0, 'k'], [1, 0, 'k'], [1.25, 0.55, 'k'], [1.3, 0.55, 'k'], [2.6, 0, 'k'], [5, 0, 'k']], thr: [[0, 0], [1, 0], [1.02, 1], [1.28, 1], [1.3, 0], [5, 0]] },
  tipLift: { seconds: 7, gear: 2, rpm: [[0, 0.3, 'k'], [2.5, 0.75, 'k'], [5, 0.3, 'k'], [7, 0.3, 'k']], thr: [[0, 1], [2.5, 1], [2.52, 0], [5, 0], [5.02, 0.4], [7, 0.4]] },
  load3000: { seconds: 8, gear: 3, rpm: [[0, 3000, 'abs']], thr: [[0, 0.1], [2, 0.1], [2.3, 1], [4.5, 1], [4.7, 0.4], [6.5, 0.4], [6.6, 0], [8, 0]] },
  limiter: { seconds: 4, gear: 2, rpm: [[0, 0.8, 'k'], [1, 1.2, 'k']], thr: [[0, 1]] },
};

module.exports = { CARS, SEGMENTS, BASELINE, TESTS };
