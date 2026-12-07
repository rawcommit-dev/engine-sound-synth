// Offline export: renders the same AudioWorklet in OfflineAudioContext and
// packs stems, seamless rpm-grid loops and one-shots into a ZIP with a JSON
// manifest for game engines (rpm/load crossfade players).
import { STEMS, PRESETS } from './presets.js';
import { WORKLET_URL } from './engine-synth.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dbToGain = (d) => Math.pow(10, d / 20);

/** Render all stereo stems at once (2 channels per stem). rpm/thr: number or [[time, value], ...] */
export async function renderStems({ params, sr = 48000, seconds, rpm, thr, timeline = [], gear = 0, seed = 1, boost }) {
  const length = Math.ceil(seconds * sr);
  const ctx = new OfflineAudioContext({ numberOfChannels: STEMS.length * 2, length, sampleRate: sr });
  await ctx.audioWorklet.addModule(WORKLET_URL);
  const first = (v) => (Array.isArray(v) ? v[0][1] : v);
  const node = new AudioWorkletNode(ctx, 'engine-synth', {
    numberOfInputs: 0, numberOfOutputs: STEMS.length, outputChannelCount: STEMS.map(() => 2),
    processorOptions: { params, rpm: first(rpm), throttle: first(thr), timeline, gear, seed, boost },
  });
  const auto = (param, v) => {
    if (!Array.isArray(v)) { param.setValueAtTime(v, 0); return; }
    param.setValueAtTime(v[0][1], 0);
    for (let i = 1; i < v.length; i++) param.linearRampToValueAtTime(v[i][1], v[i][0]);
  };
  auto(node.parameters.get('rpm'), rpm); auto(node.parameters.get('throttle'), thr);
  const merger = ctx.createChannelMerger(STEMS.length * 2);
  STEMS.forEach((_, i) => { const sp = ctx.createChannelSplitter(2); node.connect(sp, i); sp.connect(merger, 0, i * 2); sp.connect(merger, 1, i * 2 + 1); });
  ctx.destination.channelCount = STEMS.length * 2; ctx.destination.channelCountMode = 'explicit'; ctx.destination.channelInterpretation = 'discrete';
  merger.connect(ctx.destination);
  const buf = await ctx.startRendering();
  return Array.from({ length: STEMS.length * 2 }, (_, c) => buf.getChannelData(c));
}

export function mixStems(ch, params, { mute = {}, solo = {}, only = null, gainDb = 0 } = {}) {
  const n = ch[0].length, L = new Float32Array(n), R = new Float32Array(n);
  const anySolo = STEMS.some((s) => solo[s]);
  STEMS.forEach((s, i) => {
    if (only ? !only.includes(s) : anySolo ? !solo[s] : mute[s]) return;
    const g = dbToGain((+params['mix.' + s] || 0) + gainDb);
    const a = ch[i * 2], b = ch[i * 2 + 1];
    for (let k = 0; k < n; k++) { L[k] += a[k] * g; R[k] += b[k] * g; }
  });
  return [L, R];
}

function softClip(chs) {
  for (const c of chs) for (let i = 0; i < c.length; i++) { const x = c[i], ax = Math.abs(x); if (ax > 0.9) c[i] = Math.sign(x) * (0.9 + 0.1 * Math.tanh((ax - 0.9) / 0.1)); }
  return chs;
}
function slice(chs, a, b) { return chs.map((c) => c.slice(a, b)); }
/** Seamless loop: render W + L + X, replace the head with a crossfade of the tail. */
function makeLoop(chs, start, L, X) {
  return chs.map((c) => {
    const out = c.slice(start, start + L);
    for (let i = 0; i < X; i++) { const a = 0.5 - 0.5 * Math.cos(Math.PI * i / X); out[i] = c[start + L + i] * (1 - a) + c[start + i] * a; }
    return out;
  });
}

// ---------- WAV ----------
export function encodeWav(chs, sr, { bits = 16, loop = null, mono = false } = {}) {
  if (mono && chs.length > 1) { const m = new Float32Array(chs[0].length); for (let i = 0; i < m.length; i++) m[i] = (chs[0][i] + chs[1][i]) * 0.5; chs = [m]; }
  const nc = chs.length, n = chs[0].length, bps = bits / 8, dataLen = n * nc * bps;
  const smplLen = loop ? 60 : 0;
  const buf = new ArrayBuffer(44 + dataLen + (smplLen ? smplLen + 8 : 0));
  const v = new DataView(buf); let o = 0;
  const str = (s) => { for (let i = 0; i < s.length; i++) v.setUint8(o++, s.charCodeAt(i)); };
  const u32 = (x) => { v.setUint32(o, x, true); o += 4; }; const u16 = (x) => { v.setUint16(o, x, true); o += 2; };
  str('RIFF'); u32(buf.byteLength - 8); str('WAVE');
  str('fmt '); u32(16); u16(1); u16(nc); u32(sr); u32(sr * nc * bps); u16(nc * bps); u16(bits);
  str('data'); u32(dataLen);
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    const x = clamp(chs[c][i], -1, 1);
    if (bits === 16) { v.setInt16(o, Math.round(x * 32767), true); o += 2; }
    else { const s = Math.round(x * 8388607); v.setUint8(o++, s & 255); v.setUint8(o++, (s >> 8) & 255); v.setUint8(o++, (s >> 16) & 255); }
  }
  if (smplLen) { // sampler chunk with one forward loop (read by Unity/FMOD/Wwise/samplers)
    str('smpl'); u32(smplLen); u32(0); u32(0); u32(Math.round(1e9 / sr)); u32(60); u32(0); u32(0); u32(0); u32(1); u32(0);
    u32(0); u32(0); u32(loop[0]); u32(loop[1]); u32(0); u32(0);
  }
  return new Uint8Array(buf);
}

// ---------- ZIP (store, no compression) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export class ZipWriter {
  constructor() { this.parts = []; this.central = []; this.offset = 0; }
  add(name, data) {
    if (typeof data === 'string') data = new TextEncoder().encode(data);
    const nameB = new TextEncoder().encode(name), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, nameB.length, true); h.setUint16(28, 0, true);
    this.parts.push(h.buffer, nameB, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, nameB.length, true); c.setUint32(42, this.offset, true);
    this.central.push(c.buffer, nameB);
    this.offset += 30 + nameB.length + data.length; this.count = (this.count || 0) + 1;
  }
  blob() {
    const size = this.central.reduce((a, b) => a + b.byteLength, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.count, true); e.setUint16(10, this.count, true); e.setUint32(12, size, true); e.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.central, e.buffer], { type: 'application/zip' });
  }
}

export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

function cycleSeconds(params, rpm) {
  const rot = params['engine.rotary'] === true || params['engine.rotary'] === 'true';
  const rpc = rot || +params['engine.strokes'] === 2 ? 1 : 2;
  return 60 / Math.max(60, rpm) * rpc;
}
function boostAt(params, rpm, thr) {
  if (!(params['turbo.enabled'] === true || params['turbo.enabled'] === 'true')) return 0;
  const sp = +params['turbo.spoolRPM'] || 3500; return thr * smoothstep(sp * 0.55, sp * 1.15, rpm);
}
const pad = (n) => String(Math.round(n)).padStart(5, '0');

/**
 * Build the export ZIP.
 * opts: { sr, bits, loopSeconds, rpmStep, rpmFrom, loads:{on,off}, stemLoops, oneShots, stems, demoSeconds, gainDb, mono, mute, solo, presetId, onProgress }
 */
export async function exportPack(params, opts = {}) {
  const sr = opts.sr || 48000, bits = opts.bits || 16, gainDb = opts.gainDb || 0, mono = !!opts.mono;
  const idle = +params['engine.idle'], red = +params['engine.redline'], lim = +params['engine.limiter'] || red;
  const top = Math.min(red, lim - 25);
  const step = Math.max(100, opts.rpmStep || 500);
  const from = Math.max(idle + step * 0.5, opts.rpmFrom || 1000);
  const grid = [];
  for (let r = Math.ceil(from / step) * step; r < top - step * 0.3; r += step) grid.push(r);
  grid.push(Math.round(top));
  const loads = [];
  if (opts.loads?.on !== false) loads.push(['on', 1]);
  if (opts.loads?.off !== false) loads.push(['off', 0]);
  const jobs = [];
  jobs.push({ kind: 'loop', name: 'idle', rpm: idle, load: 0, folder: 'loops' });
  for (const [ln, lv] of loads) for (const r of grid) jobs.push({ kind: 'loop', name: `${ln}/rpm_${pad(r)}`, rpm: r, load: lv, folder: 'loops', loadName: ln });
  jobs.push({ kind: 'loop', name: 'limiter', rpm: lim + 30, load: 1, folder: 'loops', limiter: true });
  if (opts.oneShots !== false) {
    const tOn = params['turbo.enabled'] === true || params['turbo.enabled'] === 'true';
    if (tOn && params['turbo.bov'] !== 'none') jobs.push({ kind: 'shot', name: 'blowoff', only: ['turbo'], seconds: 1.4, tl: [{ time: 0.03, type: 'bov', value: 1 }] });
    for (let k = 1; k <= 3; k++) jobs.push({ kind: 'shot', name: `backfire_series_${k}`, only: ['pops'], seconds: 1.8, tl: [{ time: 0.02, type: 'backfire', value: 1 }], seed: 100 + k });
    for (let k = 1; k <= 3; k++) jobs.push({ kind: 'shot', name: `bang_${k}`, only: ['pops'], seconds: 0.6, tl: [{ time: 0.01, type: 'bang', value: 1 }], seed: 200 + k });
    jobs.push({ kind: 'shot', name: 'crackle', only: ['pops'], seconds: 0.6, tl: [{ time: 0.01, type: 'crackle' }], seed: 300 });
    jobs.push({ kind: 'shot', name: 'shift_clunk', only: ['transmission'], seconds: 0.5, tl: [{ time: 0.01, type: 'shift' }], gear: 2 });
    jobs.push({ kind: 'shot', name: 'shift_up', seconds: 1.4, shift: true });
    jobs.push({ kind: 'shot', name: 'rev_blip', seconds: 3.2, blip: true });
  }
  if (opts.stems !== false) jobs.push({ kind: 'demo', name: 'demo_run', seconds: opts.demoSeconds || 9 });

  const zip = new ZipWriter();
  const manifest = {
    generator: 'Engine Sound Synth (procedural)', format: 1, created: new Date().toISOString(),
    preset: opts.presetId || 'custom', car: PRESETS[opts.presetId]?.car || null, engine: PRESETS[opts.presetId]?.engine || null,
    sampleRate: sr, bitDepth: bits, channels: mono ? 1 : 2, gainDb,
    rpm: { idle, redline: red, limiter: lim },
    playback: 'Crossfade the two nearest loops of the current load by rpm (equal-gain) and pitch each by playbackRate = rpm / loop.rpm; blend "on"/"off" sets by throttle. Loop points are in samples (also stored in the WAV smpl chunk).',
    loops: [], oneShots: [], stems: [], params,
  };
  const loopSec = clamp(opts.loopSeconds || 2, 0.5, 10);
  let done = 0;
  const report = (label) => opts.onProgress && opts.onProgress(done / jobs.length, label);
  for (const job of jobs) {
    report(job.name);
    if (job.kind === 'loop') {
      const W = Math.round(0.45 * sr);
      const cyc = cycleSeconds(params, job.limiter ? lim : job.rpm);
      const unit = job.limiter ? 1 / (+params['lim.rate'] || 22) : cyc;
      const Lsec = Math.max(1, Math.round(loopSec / unit)) * unit;
      const L = Math.round(Lsec * sr), X = Math.round(Math.min(0.12, Lsec * 0.25) * sr);
      const ch = await renderStems({ params, sr, seconds: (W + L + X) / sr + 0.01, rpm: job.rpm, thr: job.load, seed: 1000 + done, boost: boostAt(params, job.rpm, job.load) });
      const mix = softClip(makeLoop(mixStems(ch, params, { mute: opts.mute, solo: opts.solo, gainDb }), W, L, X));
      const file = `${job.folder}/${job.name}.wav`;
      zip.add(file, encodeWav(mix, sr, { bits, loop: [0, L - 1], mono }));
      const entry = { file, rpm: job.limiter ? lim : job.rpm, load: job.load, type: job.limiter ? 'limiter' : job.name === 'idle' ? 'idle' : job.loadName, lengthSamples: L, loopStart: 0, loopEnd: L - 1 };
      if (opts.stemLoops) {
        entry.stems = {};
        STEMS.forEach((s) => {
          const st = softClip(makeLoop(mixStems(ch, params, { only: [s], gainDb }), W, L, X));
          const f = `${job.folder}/stems/${s}/${job.name}.wav`; zip.add(f, encodeWav(st, sr, { bits, loop: [0, L - 1], mono })); entry.stems[s] = f;
        });
      }
      manifest.loops.push(entry);
    } else if (job.kind === 'shot') {
      let rpm = idle + 0.6 * (red - idle), thr = 0, tl = job.tl || [], gear = job.gear || 0;
      if (job.shift) {
        const rs = String(params['trans.ratios']).split(/[^0-9.]+/).map(Number).filter((x) => x > 0);
        const st = clamp(+params['trans.shiftTime'] || 150, 30, 800) / 1000, r1 = red * 0.96, r2 = r1 * (rs[2] || 1.3) / (rs[1] || 1.7);
        rpm = [[0, r1 * 0.9], [0.3, r1], [0.3 + st * 0.5, r2], [1.4, r2 * 1.12]];
        thr = [[0, 1], [0.3, 1], [0.301, 0], [0.3 + st, 0], [0.3 + st + 0.01, 1], [1.4, 1]];
        tl = [{ time: 0.3, type: 'shift', value: 3 }]; gear = 2;
      } else if (job.blip) {
        rpm = [[0, idle], [0.25, idle], [0.85, red * 0.85], [2.6, idle], [3.2, idle]];
        thr = [[0, 0], [0.25, 0], [0.26, 1], [0.8, 1], [0.81, 0], [3.2, 0]];
      }
      const ch = await renderStems({ params, sr, seconds: job.seconds, rpm, thr, timeline: tl, gear, seed: job.seed || 77 });
      const mix = softClip(mixStems(ch, params, { only: job.only || null, mute: opts.mute, solo: job.only ? {} : opts.solo, gainDb }));
      const file = `oneshots/${job.name}.wav`;
      zip.add(file, encodeWav(mix, sr, { bits, mono }));
      manifest.oneShots.push({ file, type: job.name.replace(/_\d+$/, ''), stems: job.only || 'mix', lengthSamples: mix[0].length });
    } else if (job.kind === 'demo') {
      const S = job.seconds, lift = S * 0.62;
      const rpm = [[0, idle], [1, idle], [lift - 1.2, lim + 30], [lift, lim + 30], [lift + 0.05, red * 0.98], [S - 1, idle], [S, idle]];
      const thr = [[0, 0], [1, 0], [1.01, 1], [lift, 1], [lift + 0.01, 0], [S, 0]];
      const ch = await renderStems({ params, sr, seconds: S, rpm, thr, seed: 4242, gear: 3 });
      STEMS.forEach((s) => {
        const st = softClip(mixStems(ch, params, { only: [s], gainDb })); const f = `stems/${s}.wav`;
        zip.add(f, encodeWav(st, sr, { bits, mono })); manifest.stems.push({ file: f, stem: s });
      });
      const mx = softClip(mixStems(ch, params, { mute: opts.mute, solo: opts.solo, gainDb }));
      zip.add('stems/_mix.wav', encodeWav(mx, sr, { bits, mono })); manifest.stems.push({ file: 'stems/_mix.wav', stem: 'mix' });
      manifest.demoRun = { description: 'idle 1 s → full throttle to limiter → limiter → lift-off & decel → idle', rpm, throttle: thr };
    }
    done++;
  }
  zip.add('manifest.json', JSON.stringify(manifest, null, 2));
  report('ZIP');
  return { blob: zip.blob(), manifest };
}
