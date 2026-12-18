#!/usr/bin/env node
// Offline renderer for calibration and regression checks. Runs EngineDSP
// directly in Node (same code as the AudioWorklet), block size 128.
//
//   node tools/calibration/render.cjs segments [outDir] [--sr 48000] [--seed 42] [--params file.json]
//   node tools/calibration/render.cjs tests [outDir] [--cars mustang,ferrari] [--tests idle15,fastPull]
//   node tools/calibration/render.cjs tests --cars all --tests fastPull,tipLift
//   node tools/calibration/render.cjs perf
//
// Writes 32-bit float WAV files (dry mix = stems * mix gains, as export.js
// mixStems) plus a JSON report with peak, RMS, DC, NaN count, clicks and
// DSP time per block.
'use strict';
const fs = require('fs');
const path = require('path');
const WORKLET = process.env.WORKLET ? path.resolve(process.env.WORKLET) : '../../js/engine-worklet.js';
const { EngineDSP, STEMS } = require(WORKLET);
const { PRESETS, presetParams } = require(path.join(path.dirname(path.resolve(__dirname, WORKLET)), 'presets.js'));
const { CARS, SEGMENTS, TESTS } = require('./scenarios.cjs');

const BLOCK = 128;

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : def;
}

function interp(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (t <= points[i][0]) {
      const [t0, v0] = points[i - 1], [t1, v1] = points[i];
      return v0 + (v1 - v0) * (t - t0) / Math.max(1e-9, t1 - t0);
    }
  }
  return points[points.length - 1][1];
}

function writeWav(file, chans, sr) {
  const n = chans[0].length, nc = chans.length;
  const buf = Buffer.alloc(44 + n * nc * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * nc * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(nc, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * nc * 4, 28); buf.writeUInt16LE(nc * 4, 32); buf.writeUInt16LE(32, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * nc * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { buf.writeFloatLE(chans[c][i], o); o += 4; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}

// Core: render with per-block rpm/throttle functions of time (s).
// Returns { mix: [L, R], stems, stats }.
function render({ params, sr = 48000, seconds, rpmAt, thrAt, gear = 0, seed = 42, boost = 0, warm = 0, keepStems = false, timeline = [] }) {
  const dsp = new EngineDSP(sr, { params, rpm: rpmAt(-warm), throttle: thrAt(-warm), gear, seed, boost, timeline });
  const out = STEMS.map(() => [new Float32Array(BLOCK), new Float32Array(BLOCK)]);
  const gains = STEMS.map(s => Math.pow(10, (+params['mix.' + s] || 0) / 20));
  const total = Math.ceil((seconds + warm) * sr / BLOCK);
  const skip = Math.round(warm * sr / BLOCK);
  const n = (total - skip) * BLOCK;
  const L = new Float32Array(n), R = new Float32Array(n);
  const stems = keepStems ? STEMS.map(() => [new Float32Array(n), new Float32Array(n)]) : null;
  const rpmBuf = [0], thrBuf = [0];
  let dspTime = 0, worst = 0, nan = 0;
  for (let b = 0; b < total; b++) {
    const t = b * BLOCK / sr - warm;
    rpmBuf[0] = rpmAt(t); thrBuf[0] = thrAt(t);
    const t0 = process.hrtime.bigint();
    dsp.render(out, BLOCK, rpmBuf, thrBuf);
    const dt = Number(process.hrtime.bigint() - t0) / 1e6;
    if (b < skip) continue;
    dspTime += dt; if (dt > worst) worst = dt;
    const o = (b - skip) * BLOCK;
    for (let s = 0; s < STEMS.length; s++) {
      const g = gains[s], a = out[s][0], c = out[s][1];
      for (let i = 0; i < BLOCK; i++) {
        L[o + i] += a[i] * g; R[o + i] += c[i] * g;
        if (stems) { stems[s][0][o + i] = a[i] * g; stems[s][1][o + i] = c[i] * g; }
      }
    }
  }
  for (let i = 0; i < n; i++) if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) { nan++; L[i] = 0; R[i] = 0; }
  return { mix: [L, R], stems, stats: { ...signalStats([L, R], sr), nan, msPerBlock: dspTime / (total - skip), worstMs: worst } };
}

function signalStats(ch, sr) {
  let peak = 0, sum = 0, dc = 0, clicks = 0, maxStep = 0;
  const n = ch[0].length;
  for (const c of ch) {
    let p2 = 0, p1 = 0;
    for (let i = 0; i < n; i++) {
      const x = c[i]; const a = Math.abs(x);
      if (a > peak) peak = a; sum += x * x; dc += x;
      // second difference spikes: discontinuities that a band-limited signal can't make
      const d2 = Math.abs(x - 2 * p1 + p2); if (d2 > maxStep) maxStep = d2;
      p2 = p1; p1 = x;
    }
  }
  const rms = Math.sqrt(sum / (n * ch.length));
  // count frames whose 2nd difference exceeds 8× the local RMS of 2nd differences (10 ms windows)
  const W = Math.round(sr * 0.01);
  for (const c of ch) {
    for (let s = 2; s + W < n; s += W) {
      let e = 0, m = 0;
      for (let i = s; i < s + W; i++) { const d = c[i] - 2 * c[i - 1] + c[i - 2]; e += d * d; if (Math.abs(d) > m) m = Math.abs(d); }
      const r = Math.sqrt(e / W);
      if (r > 1e-5 && m > 10 * r && m > 0.05) clicks++;
    }
  }
  return { peak, rms, dc: dc / (n * ch.length), clipped: peak > 1, clickWindows: clicks, maxD2: maxStep };
}

function segmentRender(seg, opts = {}) {
  const params = { ...presetParams(CARS[seg.car].preset), ...(opts.params || {}) };
  const pts = seg.hz.map((h, i) => [i * seg.dt, h * seg.k]);
  const seconds = (seg.hz.length - 1) * seg.dt;
  const lead = 0.025;
  const mode = seg.mode;
  return render({
    params, sr: opts.sr || 48000, seconds, warm: 0.5, seed: opts.seed || 42,
    gear: mode === 'idle' ? 0 : 2, boost: mode === 'accel' ? 0.6 : 0,
    rpmAt: t => interp(pts, Math.max(0, t) + lead),
    thrAt: t => mode === 'accel' ? 1 : mode === 'lift' ? (t < 0 ? 1 : 0) : 0,
    keepStems: opts.keepStems,
  });
}

function testRender(car, name, opts = {}) {
  const test = TESTS[name];
  const preset = CARS[car]?.preset || car;
  if (!Object.hasOwn(PRESETS, preset)) throw new Error('Unknown preset: ' + car);
  const params = { ...presetParams(preset), ...(opts.params || {}) };
  const idle = +params['engine.idle'], red = +params['engine.redline'];
  const rpmPts = test.rpm.map(([t, v, kind]) => [t, kind === 'abs' ? v : idle + (red - idle) * v]);
  return render({
    params, sr: opts.sr || 48000, seconds: test.seconds, warm: 0.5, seed: opts.seed || 42, gear: test.gear, boost: 0,
    rpmAt: t => interp(rpmPts, Math.max(0, t)), thrAt: t => interp(test.thr, Math.max(0, t)),
    keepStems: opts.keepStems,
  });
}

async function main() {
  const cmd = process.argv[2] || 'segments';
  const outDir = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : path.join(__dirname, 'out', 'current');
  const sr = +arg('sr', 48000), seed = +arg('seed', 42);
  const pfile = arg('params');
  const extra = pfile ? JSON.parse(fs.readFileSync(pfile, 'utf8')) : {};
  const selection = arg('cars', 'mustang,ferrari,subaru');
  const cars = selection === 'all' && cmd !== 'segments' ? Object.keys(PRESETS) :
    selection === 'all' ? Object.keys(CARS) : selection.split(',');
  const report = {};
  if (cmd === 'segments') {
    for (const seg of SEGMENTS) {
      if (!cars.includes(seg.car)) continue;
      if (arg('names') && !arg('names').split(',').includes(seg.name)) continue;
      const r = segmentRender(seg, { sr, seed, params: extra[seg.car] || {} });
      const file = path.join(outDir, `${seg.car}-${seg.name}.wav`);
      writeWav(file, r.mix, sr);
      report[`${seg.car}-${seg.name}`] = r.stats;
    }
  } else if (cmd === 'tests') {
    const tests = (arg('tests', Object.keys(TESTS).join(','))).split(',');
    for (const car of cars) for (const t of tests) {
      const r = testRender(car, t, { sr, seed, params: extra[car] || {} });
      writeWav(path.join(outDir, `${car}-${t}.wav`), r.mix, sr);
      report[`${car}-${t}`] = r.stats;
    }
  } else if (cmd === 'scenes') {
    // environments and a pass-by on the dry stems of one test per car
    const { renderScene } = await import('../../js/acoustics/scene.js');
    const syn = await import('../../js/engine-synth.js');
    const { CAR_LAYOUTS } = await import('../../js/presets.js');
    const base = { cameras: syn.CAMERAS, environments: syn.ENVIRONMENTS, surfaces: syn.SURFACES, sourcePos: syn.SOURCE_POS };
    const scenes = [['dry', { env: 'dry' }], ['open', { env: 'open' }], ['street', { env: 'street', distance: 10 }], ['tunnel', { env: 'tunnel', distance: 8 }],
      ['garage', { env: 'garage', distance: 6, surface: 'concrete' }], ['interior', { env: 'open', camera: 'interior' }],
      ['passby', { env: 'open', passby: { speed: 38, side: 7 } }], ['passby-tunnel', { env: 'tunnel', passby: { speed: 30, side: 3 } }]];
    for (const car of cars) {
      const r = testRender(car, arg('test', 'load3000'), { sr, seed, params: extra[car] || {}, keepStems: true });
      const stems = {}; STEMS.forEach((n, k) => { stems[n] = r.stems[k]; });
      for (const [name, o] of scenes) {
        const out = renderScene(stems, sr, { ...base, camera: 'exterior', reverb: 0.5, layout: CAR_LAYOUTS[CARS[car]?.preset || car] || 'front', ...o });
        writeWav(path.join(outDir, `${car}-${name}.wav`), out, sr);
        report[`${car}-${name}`] = signalStats(out, sr);
      }
    }
  } else if (cmd === 'perf') {
    for (const car of cars) for (const s of [44100, 48000]) for (const model of ['comb', 'dwg']) {
      const r = testRender(car, 'fastPull', { sr: s, seed, params: { ...(extra[car] || {}), 'exhaust.model': model } });
      const budget = 128 / s * 1000;
      report[`${car}@${s}/${model}`] = { msPerBlock: +r.stats.msPerBlock.toFixed(4), worstMs: +r.stats.worstMs.toFixed(3), budgetMs: +budget.toFixed(3), load: +(r.stats.msPerBlock / budget).toFixed(3) };
    }
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `report-${cmd}.json`), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
}

module.exports = { render, segmentRender, testRender, writeWav, interp, signalStats };
if (require.main === module) main();
