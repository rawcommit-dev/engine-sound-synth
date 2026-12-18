// EngineSynth — public API + realtime audio graph + a small car simulation
// (flywheel inertia, gearbox, shifts). All pulse scheduling happens on the
// audio thread (AudioWorklet); this file only drives rpm/throttle targets.
import { earlyReflections, fdnImpulse } from './acoustics/room.js';
import { applyCharacter } from './profiles/character.js';
import { CAR_LAYOUTS, DEFAULTS, PRESETS, STEMS, presetParams } from './presets.js';

export const WORKLET_URL = new URL('./engine-worklet.js', import.meta.url).href;
const dbToGain = (d) => Math.pow(10, d / 20);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const CAMERAS = {
  // h: microphone height (m) for the ground reflection; dist: fixed distance for close cameras (null = use env.distance)
  exterior: { lp: 20000, shelf: 0, wet: 1, h: 1.6, dist: null, stems: { chassis: 0.6 } },
  interior: { lp: 1900, shelf: 6, wet: 0.35, h: 0, dist: 1, stems: { exhaust: 0.55, engine: 1.25, intake: 1.35, transmission: 1.6, turbo: 1.0, supercharger: 1.1, pops: 0.5, chassis: 2.2 } },
  exhaust: { lp: 20000, shelf: 1, wet: 0.6, h: 0.4, dist: 0.8, stems: { exhaust: 1.45, engine: 0.35, intake: 0.35, transmission: 0.3, turbo: 0.6, supercharger: 0.5, pops: 1.6, chassis: 0.7 } },
  engine: { lp: 16000, shelf: 2, wet: 0.4, h: 1.0, dist: 0.6, stems: { exhaust: 0.55, engine: 1.6, intake: 1.6, transmission: 0.8, turbo: 1.7, supercharger: 1.6, pops: 0.5, chassis: 2.0 } },
};

/* Environments: early reflections [ms, gain, pan], reverb tail (seconds, decay shape, brightness), wet level,
   ground reflection strength and an optional low-mid "boom" (tunnels). */
export const ENVIRONMENTS = {
  open: { er: [], rt: 0.9, shape: 4, bright: 0.55, wet: 0.12, ground: 0.7 },
  // geo: cross-section for image-source early reflections; rt60: [low, mid, high] s for the FDN late field
  street: { geo: { w: 16, open: true, absorb: [0.08, 0.12, 0.3] }, rt60: [1.7, 1.4, 0.7], er: [[23, 0.45, -0.8], [29, 0.4, 0.8], [52, 0.26, -0.6], [61, 0.23, 0.6], [84, 0.15, -0.3], [97, 0.13, 0.4], [131, 0.08, -0.5]], rt: 1.5, shape: 3.2, bright: 0.5, wet: 0.35, ground: 0.7 },
  tunnel: { geo: { w: 9.5, h: 5.6, absorb: [0.04, 0.07, 0.2] }, rt60: [4.2, 3.3, 1.3], er: [[9, 0.55, -0.7], [13, 0.5, 0.7], [21, 0.45, -0.4], [27, 0.42, 0.5], [36, 0.38, -0.8], [44, 0.34, 0.8], [57, 0.3, -0.2], [66, 0.27, 0.3], [83, 0.22, -0.6], [97, 0.2, 0.6]], rt: 3.4, shape: 2.2, bright: 0.32, wet: 0.75, ground: 0.8, boom: { f: 110, g: 5 } },
  garage: { geo: { w: 14, h: 2.7, absorb: [0.06, 0.1, 0.28] }, rt60: [2.5, 2.0, 0.95], er: [[7, 0.5, -0.4], [11, 0.46, 0.5], [17, 0.4, -0.8], [24, 0.34, 0.7], [33, 0.28, -0.2], [45, 0.2, 0.3]], rt: 2.0, shape: 2.8, bright: 0.72, wet: 0.55, ground: 0.8, boom: { f: 180, g: 3 } },
  track: { er: [[112, 0.32, 0.5], [176, 0.14, -0.3]], rt: 1.1, shape: 3.5, bright: 0.45, wet: 0.14, ground: 0.7 },
  mountain: { er: [[340, 0.3, 0.6], [610, 0.16, -0.5], [905, 0.08, 0.2]], rt: 2.6, shape: 3, bright: 0.35, wet: 0.18, ground: 0.6 },
  dry: { er: [], rt: 0.5, shape: 4, bright: 0.5, wet: 0, ground: 0 },
};
// Road surface under the car and mic: ground reflection strength and brightness.
export const SURFACES = {
  asphalt: { g: 1, lp: 6000 }, concrete: { g: 1.12, lp: 9000 }, wet: { g: 1.2, lp: 11000 }, gravel: { g: 0.7, lp: 3500 }, grass: { g: 0.45, lp: 2200 },
};
// Source positions along the car (m, + = forward of the centre) per layout, by stem.
export const SOURCE_POS = {
  front: { engine: 1.3, exhaust: -2.3, intake: 1.6, turbo: 1.1, supercharger: 1.4, transmission: 0.2, pops: -2.3, chassis: 0 },
  mid: { engine: -0.9, exhaust: -2.2, intake: -0.5, turbo: -1.1, supercharger: -0.8, transmission: -1.6, pops: -2.2, chassis: 0 },
  rear: { engine: -1.7, exhaust: -2.3, intake: -1.4, turbo: -1.6, supercharger: -1.5, transmission: -0.6, pops: -2.3, chassis: 0 },
  bike: { engine: 0.1, exhaust: -0.7, intake: 0.3, turbo: 0, supercharger: 0, transmission: 0, pops: -0.7, chassis: 0 },
};
const LISTENER_KEYS = (k) => k === 'mix.camera' || k === 'mix.reverb' || k.startsWith('env.');

// Diffuse field. The low band takes the full RT60 to decay by 60 dB.
// The upper bands lose energy faster on each reflection.
export function makeImpulse(ctx, seconds = 2.2, decay = 3.2, bright = 0.6, onset = 0.012) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds), buf = ctx.createBuffer(2, len, sr);
  const pre = Math.floor(sr * onset);
  const pole = hz => 1 - Math.exp(-2 * Math.PI * hz / sr);
  const k0 = pole(55), k1 = pole(410), k2 = pole(3100);
  const fall = Math.exp(-Math.log(1000) / Math.max(1, len - pre));
  const midFall = fall ** (1 + decay * 0.11), hiFall = fall ** (2.1 / bright);
  let seed = 294827;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let sub = 0, bass = 0, mid = 0, loEnv = 1, midEnv = 1, hiEnv = 1, energy = 0;
    for (let i = pre; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = seed / 2147483648 - 1;
      sub += k0 * (x - sub); bass += k1 * (x - bass); mid += k2 * (x - mid);
      const build = Math.min(1, (i - pre) / (sr * 0.028));
      d[i] = build * ((bass - sub) * loEnv + (mid - bass) * midEnv * 0.72 + (x - mid) * hiEnv * bright * 0.45);
      energy += d[i] * d[i];
      loEnv *= fall; midEnv *= midFall; hiEnv *= hiFall;
    }
    const scale = 0.42 / Math.sqrt(energy || 1);
    for (let i = pre; i < len; i++) d[i] *= scale;
  }
  return buf;
}

export class EngineSynth extends EventTarget {
  constructor(opts = {}) {
    super();
    this.presetId = opts.preset && PRESETS[opts.preset] ? opts.preset : 'ford-mustang-gt';
    this.params = presetParams(this.presetId);
    this.mute = {}; this.solo = {};
    this.sim = {
      mode: 'free', gas: false, pedal: 1, rpm: this.params['engine.idle'], thr: 0,
      external: false, extRpm: null, extThr: null, lastExtRpm: 0,
      gear: 0, speed: 0, shiftT: 0, shiftDir: 0, nextGear: 0, auto: true, brake: false, flyby: 0,
    };
    this.status = { rpm: this.sim.rpm, boost: 0, lim: false, thr: 0 };
    this.ctx = null; this.running = false;
  }

  // ---------- public API ----------
  async start() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      await this.ctx.audioWorklet.addModule(WORKLET_URL);
      this._build();
    }
    await this.ctx.resume();
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now); this.out.gain.setValueAtTime(this.out.gain.value, now); this.out.gain.linearRampToValueAtTime(1, now + 0.08);
    this.running = true;
    if (!this.timer) { this._last = performance.now(); this.timer = setInterval(() => this._tick(), 15); }
    this.dispatchEvent(new Event('state'));
  }
  async stop() {
    if (!this.ctx) return;
    this.running = false;
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now); this.out.gain.setValueAtTime(this.out.gain.value, now); this.out.gain.linearRampToValueAtTime(0, now + 0.12);
    clearInterval(this.timer); this.timer = null;
    await new Promise((r) => setTimeout(r, 150));
    if (!this.running) await this.ctx.suspend();
    this.dispatchEvent(new Event('state'));
  }
  /** Direct control (e.g. from a game). Overrides the built-in simulation until gas()/setMode() is used. */
  setRPM(rpm) { this.sim.external = true; this.sim.extRpm = +rpm; }
  setThrottle(x) { this.sim.extThr = x == null ? null : clamp(+x, 0, 1); this.sim.pedal = this.sim.extThr == null ? 1 : Math.max(0.05, this.sim.extThr); }
  // Engine load (0..1) independent of the pedal: e.g. a game's torque demand.
  // null hands load back to the throttle and the manifold model.
  setLoad(x) { this.extLoad = x == null ? null : clamp(+x, 0, 1); if (this.node) this.node.port.postMessage({ type: 'load', value: this.extLoad }); }
  setPreset(name) {
    if (!PRESETS[name]) throw new Error('Unknown preset: ' + name);
    this.presetId = name;
    const keep = Object.fromEntries(Object.entries(this.params).filter(([k]) => LISTENER_KEYS(k))); // camera & environment survive car changes
    this.setParams({ ...presetParams(name), ...keep }, true);
    this.sim.rpm = Math.max(this.sim.rpm, this.params['engine.idle']);
    this.dispatchEvent(new CustomEvent('preset', { detail: name }));
  }
  /** Load a full parameter object (e.g. from a user JSON). */
  loadParams(obj, presetId = 'custom') { this.presetId = presetId; this.setParams({ ...DEFAULTS, ...obj }, true); this.dispatchEvent(new CustomEvent('preset', { detail: presetId })); }
  setParam(key, value) { this.setParams({ [key]: value }); }
  setParams(obj, replace = false) {
    this.params = replace ? { ...obj } : { ...this.params, ...obj };
    if (this.node) this.node.port.postMessage({ type: 'params', params: this.params });
    this._applyMix();
  }
  getParams() { return { ...this.params }; }
  setStemMute(stem, on) { this.mute[stem] = !!on; this._applyMix(); }
  setStemSolo(stem, on) { this.solo[stem] = !!on; this._applyMix(); }
  setStemGain(stem, db) { this.setParam('mix.' + stem, +db); }
  setMode(mode) {
    const s = this.sim; s.mode = mode === 'drive' ? 'drive' : 'free'; s.external = false;
    if (s.mode === 'drive') { s.gear = 1; s.speed = 0; } else { s.gear = 0; }
    this._sendGear();
  }
  gas(on, pedal) { const s = this.sim; s.gas = !!on; if (pedal != null) s.pedal = clamp(pedal, 0.05, 1); if (on) s.external = false; }
  brake(on) { this.sim.brake = !!on; }
  shift(dir) { const s = this.sim; if (s.mode !== 'drive' || s.shiftT > 0) return; const ng = s.gear + dir; if (ng < 1 || ng > this._ratios().length) return; this._beginShift(ng); }
  trigger(name, value) { if (this.node) this.node.port.postMessage({ type: 'trigger', name, value }); }
  flyby(seconds = 6) {
    if (!this.ctx || this.sim.flyby > 0) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.05, n = 240, v = 300 / seconds, h = 7, c = 343;
    const dl = new Float32Array(n), pan = new Float32Array(n), gn = new Float32Array(n), lp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const tt = i / (n - 1) * seconds, x = -150 + v * tt, d = Math.hypot(x, h);
      dl[i] = d / c; pan[i] = clamp(x / (Math.abs(x) + 12), -1, 1); gn[i] = Math.min(1.4, 10 / d) * (i === 0 || i === n - 1 ? 0 : 1);
      lp[i] = clamp(22000 * Math.pow(12 / d, 0.9), 900, 20000);
    }
    const D = this.dop, end = t0 + seconds + 0.02;
    D.gain.gain.setValueAtTime(D.gain.gain.value, ctx.currentTime);
    D.gain.gain.linearRampToValueAtTime(0, t0 - 0.002);
    [[D.delay.delayTime, dl], [D.pan.pan, pan], [D.gain.gain, gn], [D.lp.frequency, lp]].forEach(([p, arr]) => { p.cancelScheduledValues(t0); p.setValueCurveAtTime(arr, t0, seconds); });
    // per-source offsets: front and rear of the car reach the listener at different times and angles
    const lay = this.params['car.layout'] && this.params['car.layout'] !== 'auto' ? this.params['car.layout'] : CAR_LAYOUTS[this.presetId] || 'front';
    const pos = SOURCE_POS[lay] || SOURCE_POS.front, off = 0.012;
    STEMS.forEach((stem, k) => {
      const sd = new Float32Array(n), sp = new Float32Array(n), q = pos[stem] || 0;
      for (let i = 0; i < n; i++) {
        const tt = i / (n - 1) * seconds, x = -150 + v * tt;
        sd[i] = off + (Math.hypot(x + q, h) - Math.hypot(x, h)) / c;
        sp[i] = clamp(((x + q) / (Math.abs(x + q) + 12) - x / (Math.abs(x) + 12)) * 0.8, -1, 1);
      }
      const P = this.srcPath[k];
      P.d.delayTime.cancelScheduledValues(t0); P.d.delayTime.setValueCurveAtTime(sd, t0, seconds); P.d.delayTime.setValueAtTime(0, end);
      P.p.pan.cancelScheduledValues(t0); P.p.pan.setValueCurveAtTime(sp, t0, seconds); P.p.pan.setValueAtTime(0, end);
    });
    D.delay.delayTime.setValueAtTime(0, end); D.pan.pan.setValueAtTime(0, end); D.lp.frequency.setValueAtTime(20000, end);
    D.gain.gain.setValueAtTime(0, end); D.gain.gain.linearRampToValueAtTime(1, end + 0.3);
    this.sim.flyby = seconds + 0.4;
  }
  get analyser() { return this.an; }

  // ---------- internals ----------
  _ratios() { const r = String(this.params['trans.ratios']).split(/[^0-9.]+/).map(Number).filter((x) => x > 0); return r.length ? r : [3, 2, 1.5, 1.2, 1]; }
  _build() {
    const ctx = this.ctx;
    this.node = new AudioWorkletNode(ctx, 'engine-synth', {
      numberOfInputs: 0, numberOfOutputs: STEMS.length, outputChannelCount: STEMS.map(() => 2),
      processorOptions: { params: this.params, rpm: this.sim.rpm, report: true, seed: (Math.random() * 1e9) | 0 },
    });
    this.node.port.onmessage = (e) => { if (e.data && e.data.type === 'status') Object.assign(this.status, e.data); };
    if (this.extLoad != null) this.node.port.postMessage({ type: 'load', value: this.extLoad });
    this.rpmP = this.node.parameters.get('rpm'); this.thrP = this.node.parameters.get('throttle');
    this.bus = ctx.createGain();
    // each stem is its own source: a small delay and pan of its own during pass-bys
    this.srcPath = STEMS.map(() => ({ d: ctx.createDelay(0.1), p: ctx.createStereoPanner() }));
    this.stemGains = STEMS.map((s, i) => { const g = ctx.createGain(); this.node.connect(g, i); g.connect(this.srcPath[i].d).connect(this.srcPath[i].p).connect(this.bus); return g; });
    this.stemAn = this.stemGains.map((g) => { const a = ctx.createAnalyser(); a.fftSize = 512; g.connect(a); return a; });
    this.camLP = ctx.createBiquadFilter(); this.camLP.type = 'lowpass'; this.camLP.Q.value = 0.5;
    this.camShelf = ctx.createBiquadFilter(); this.camShelf.type = 'lowshelf'; this.camShelf.frequency.value = 140;
    this.bus.connect(this.camLP).connect(this.camShelf);
    // structure-borne path into the cabin: engine, gearbox and body vibration through
    // the mounts and floor, low-passed and coloured by a floor-panel resonance
    this.sbLP = ctx.createBiquadFilter(); this.sbLP.type = 'lowpass'; this.sbLP.frequency.value = 170; this.sbLP.Q.value = 0.6;
    this.sbRes = ctx.createBiquadFilter(); this.sbRes.type = 'peaking'; this.sbRes.frequency.value = 48; this.sbRes.Q.value = 2.2; this.sbRes.gain.value = 6;
    this.sbG = ctx.createGain(); this.sbG.gain.value = 0;
    ['engine', 'transmission', 'chassis'].forEach((st) => this.stemGains[STEMS.indexOf(st)].connect(this.sbLP));
    this.sbLP.connect(this.sbRes).connect(this.sbG).connect(this.camShelf);
    // cabin: fixed acoustic modes — engine harmonics sweeping through them give rpm-dependent boom
    let node = this.camShelf;
    this.modes = [0, 1, 2, 3].map(() => { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.gain.value = 0; node.connect(b); node = b; return b; });
    // environment: ground reflection → distance (level + air absorption) → dry / early reflections / reverb tail
    const envIn = node;
    this.gSum = ctx.createGain(); envIn.connect(this.gSum);
    this.gDel = ctx.createDelay(0.05); this.gLP = ctx.createBiquadFilter(); this.gLP.type = 'lowpass'; this.gLP.frequency.value = 6000; this.gGain = ctx.createGain();
    envIn.connect(this.gDel).connect(this.gLP).connect(this.gGain).connect(this.gSum);
    this.envBoom = ctx.createBiquadFilter(); this.envBoom.type = 'peaking'; this.envBoom.Q.value = 1.2; this.envBoom.gain.value = 0;
    this.distG = ctx.createGain(); this.air = ctx.createBiquadFilter(); this.air.type = 'lowpass'; this.air.Q.value = 0.5;
    this.gSum.connect(this.distG).connect(this.air).connect(this.envBoom);
    // Apply motion to the source before exciting stationary walls and reverb.
    const dop = { delay: ctx.createDelay(1.5), pan: ctx.createStereoPanner(), gain: ctx.createGain(), lp: ctx.createBiquadFilter() };
    dop.lp.type = 'lowpass'; dop.lp.frequency.value = 20000;
    this.dop = dop;
    this.envBoom.connect(dop.delay).connect(dop.lp).connect(dop.gain);
    const post = dop.gain;
    this.dry = ctx.createGain(); this.wet = ctx.createGain(); this.erSum = ctx.createGain();
    post.connect(dop.pan).connect(this.dry);
    this.convPre = ctx.createGain();
    this.convPre.channelCount = 1; this.convPre.channelCountMode = 'explicit';
    post.connect(this.convPre);
    this.erLP = ctx.createBiquadFilter(); this.erLP.type = 'lowpass'; this.convPre.connect(this.erLP);
    this.envKey = null;
    this.master = ctx.createGain();
    this.dry.connect(this.master); this.wet.connect(this.master); this.erSum.connect(this.master);
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.ratio.value = 3; this.comp.knee.value = 8; this.comp.attack.value = 0.005; this.comp.release.value = 0.12;
    this.lim = ctx.createDynamicsCompressor();
    this.lim.threshold.value = -2; this.lim.ratio.value = 20; this.lim.knee.value = 0; this.lim.attack.value = 0.001; this.lim.release.value = 0.06;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.an = ctx.createAnalyser(); this.an.fftSize = 4096; this.an.smoothingTimeConstant = 0.6;
    this.distPost = ctx.createGain(); // distance attenuation after the dynamics, so the compressor does not undo it
    this.master.connect(this.comp).connect(this.lim).connect(this.distPost).connect(this.out);
    this.out.connect(this.an); this.out.connect(ctx.destination);
    this._applyMix();
  }
  _changeEnvironment(key, env, now) {
    // Crossfade whole reflection paths. Sweeping a live delay from a tunnel
    // tap to a mountain echo would cause a large, audible pitch bend.
    const ctx = this.ctx;
    if (this.conv) {
      const { conv, taps, tail } = this;
      tail.gain.setTargetAtTime(0, now, 0.045);
      taps.forEach(tp => tp.g.gain.setTargetAtTime(0, now, 0.035));
      setTimeout(() => {
        this.convPre.disconnect(conv); tail.disconnect();
        taps.forEach(tp => { this.erLP.disconnect(tp.d); tp.p.disconnect(); });
      }, 350);
    }
    this.envKey = key;
    const nTaps = env.geo ? 12 : env.er.length;
    this.taps = Array.from({ length: nTaps }, (_, i) => {
      const e = env.geo ? [0, 0, 0] : env.er[i];
      const d = ctx.createDelay(1.2), g = ctx.createGain(), p = ctx.createStereoPanner();
      g.gain.value = 0; p.pan.value = e[2];
      this.erLP.connect(d).connect(g).connect(p).connect(this.erSum);
      return { d, g, p };
    });
    this.conv = ctx.createConvolver();
    this.conv.normalize = false;
    const onset = env.er.length ? Math.min(0.15, env.er[0][0] / 1000 + 0.016) : 0.028;
    if (env.rt60) {
      const { L, R } = fdnImpulse(ctx.sampleRate, { rt60: env.rt60, onset, density: env.geo && env.geo.h ? env.geo.h / 5 + 0.5 : 1 });
      const b = ctx.createBuffer(2, L.length, ctx.sampleRate); b.copyToChannel(L, 0); b.copyToChannel(R, 1);
      this.conv.buffer = b;
    } else this.conv.buffer = makeImpulse(ctx, env.rt, env.shape, env.bright, onset);
    this.tail = ctx.createGain();
    this.tail.gain.value = 0;
    this.tail.gain.setTargetAtTime(1, now, 0.045);
    this.convPre.connect(this.conv).connect(this.tail).connect(this.wet);
  }
  _applyMix() {
    if (!this.ctx || !this.stemGains) return;
    const p = applyCharacter(this.params), cam = CAMERAS[p['mix.camera']] || CAMERAS.exterior, now = this.ctx.currentTime;
    const anySolo = STEMS.some((s) => this.solo[s]);
    STEMS.forEach((s, i) => {
      const on = anySolo ? !!this.solo[s] : !this.mute[s];
      const g = on ? dbToGain(+p['mix.' + s] || 0) * (cam.stems[s] ?? 1) : 0;
      this.stemGains[i].gain.setTargetAtTime(g, now, 0.02);
    });
    this.camLP.frequency.setTargetAtTime(cam.lp, now, 0.05);
    this.sbG.gain.setTargetAtTime(p['mix.camera'] === 'interior' ? dbToGain(+(p['cabin.structure'] ?? 4)) * 0.6 : 0, now, 0.05);
    this.camShelf.gain.setTargetAtTime(cam.shelf, now, 0.05);
    // cabin modes (only heard from the cabin camera)
    const modes = String(p['cabin.modes'] ?? '').split(/[^0-9.]+/).map(Number).filter((x) => x > 0);
    const boom = p['mix.camera'] === 'interior' ? +p['cabin.boom'] || 0 : 0, mq = clamp(+p['cabin.q'] || 6, 0.5, 30);
    this.modes.forEach((b, i) => {
      b.frequency.setTargetAtTime(modes[i] || 100, now, 0.05); b.Q.setTargetAtTime(mq, now, 0.05);
      b.gain.setTargetAtTime(modes[i] ? boom * (i === 0 ? 1 : 0.85) : 0, now, 0.05);
    });
    // environment + distance
    const env = ENVIRONMENTS[p['env.type']] || ENVIRONMENTS.open;
    const d = cam.dist ?? clamp(+p['env.distance'] || 6, 0.5, 500);
    const amt = clamp(+(p['mix.reverb'] ?? 0.5), 0, 1) * 2;
    const g = clamp(6 / d, 0, 4); // inverse distance, 1.0 at 6 m
    const gd = cam.dist == null ? g : 1;
    this.distG.gain.setTargetAtTime(Math.max(1, gd), now, 0.05); this.distPost.gain.setTargetAtTime(Math.min(1, gd), now, 0.05);
    this.air.frequency.setTargetAtTime(clamp(24000 / (1 + d / 40), 2500, 20000), now, 0.05);
    const hs = 0.35, hl = cam.h; // source / listener height → ground reflection path difference
    const dt = hl > 0 ? (Math.hypot(d, hl + hs) - Math.hypot(d, hl - hs)) / 343 : 0;
    this.gDel.delayTime.setTargetAtTime(clamp(dt, 0, 0.045), now, 0.05);
    const groundRatio = Math.hypot(d, hl - hs) / Math.hypot(d, hl + hs);
    this.gGain.gain.setTargetAtTime(hl > 0 ? env.ground * groundRatio * 0.63 * (SURFACES[p['env.surface']] || SURFACES.asphalt).g : 0, now, 0.05);
    this.envBoom.frequency.value = env.boom ? env.boom.f : 120;
    this.envBoom.gain.setTargetAtTime(env.boom ? env.boom.g * cam.wet * Math.min(1, amt) * 0.6 : 0, now, 0.05);
    const far = cam.dist == null ? clamp(Math.sqrt(d / 6), 0.6, 4) : 0.6; // the farther, the more space relative to the direct sound
    const wet = env.wet * amt * cam.wet * far;
    this.wet.gain.setTargetAtTime(wet * 0.74, now, 0.05); this.dry.gain.setTargetAtTime(1 / (1 + wet * 0.4), now, 0.05);
    this.erLP.frequency.setTargetAtTime(1600 + 5200 * env.bright, now, 0.05);
    const key = p['env.type'] || 'open';
    const changed = key !== this.envKey;
    if (changed) this._changeEnvironment(key, env, now);
    const surf = SURFACES[p['env.surface']] || SURFACES.asphalt;
    this.gLP.frequency.setTargetAtTime(surf.lp, now, 0.05);
    const img = env.geo ? earlyReflections(env.geo, Math.max(d, 1), { hl: hl > 0 ? hl : 1.2 }) : null;
    this.taps.forEach((tp, i) => {
      if (img) {
        const e = img[i];
        if (changed) tp.d.delayTime.value = e.delay; else tp.d.delayTime.setTargetAtTime(e.delay, now, 0.05);
        tp.p.pan.setTargetAtTime(e.pan, now, 0.05);
        tp.g.gain.setTargetAtTime(e.gain * 0.55 * amt * cam.wet * (0.6 + 0.4 * e.hf), now, 0.05);
        return;
      }
      const e = env.er[i];
      // Infer lateral image-source separation from the reference delay at 6 m.
      const extra = 0.343 * e[0];
      const path = Math.sqrt(d * d + extra * (12 + extra));
      const relative = Math.min(2, d * (6 + extra) / (6 * path));
      const delay = (path - d) / 343;
      if (changed) tp.d.delayTime.value = delay;
      else tp.d.delayTime.setTargetAtTime(delay, now, 0.05);
      tp.g.gain.setTargetAtTime(e[1] * amt * cam.wet * relative, now, 0.05);
    });
    this.master.gain.setTargetAtTime(dbToGain(+p['mix.master'] || 0) * 1.5, now, 0.05);
  }
  _sendGear() { if (this.node) this.node.port.postMessage({ type: 'gear', value: this.sim.gear }); }
  _beginShift(ng) {
    const s = this.sim; s.nextGear = ng; s.shiftDir = Math.sign(ng - s.gear);
    s.shiftDur = clamp(+this.params['trans.shiftTime'] || 150, 30, 800) / 1000; s.shiftT = s.shiftDur;
    this.trigger('shift', ng);
  }
  _coupled(gear, speed) { // engine rpm from road speed (m/s)
    const r = this._ratios(), fd = +this.params['trans.final'] || 3.6;
    return speed / (2 * Math.PI * 0.33) * 60 * r[gear - 1] * fd;
  }
  _tick() {
    const now = performance.now(); let dt = (now - this._last) / 1000; this._last = now; dt = clamp(dt, 0, 0.1);
    const p = this.params, s = this.sim;
    const idle = +p['engine.idle'], red = Math.max(idle + 500, +p['engine.redline']), lim = +p['engine.limiter'] || red;
    const range = red - idle, inertia = Math.max(0.15, +p['engine.inertia'] || 1);
    const t = clamp((s.rpm - idle) / range, 0, 1.1);
    let thrIn = s.gas ? s.pedal : 0;
    let rpmCmd;
    if (s.flyby > 0) {
      s.flyby -= dt; thrIn = 1;
      s.rpm += ((idle + 0.82 * range) - s.rpm) * Math.min(1, dt * 3);
      rpmCmd = s.rpm; s.thr = 1;
    } else if (s.external && !s.gas) {
      const target = clamp(s.extRpm ?? idle, 0, lim + 60);
      const rate = range / (0.35 * inertia);
      s.rpm += clamp(target - s.rpm, -rate * dt, rate * dt);
      if (s.extThr != null) thrIn = s.extThr;
      else { // auto throttle from movement
        const dr = (target - s.rpm);
        thrIn = dr > 40 ? 1 : dr < -40 ? 0 : (s.rpm > idle + 80 ? 0.3 : 0.1);
        if (target >= lim - 1) thrIn = 1;
      }
      s.thr = thrIn; rpmCmd = target >= lim - 1 ? lim + 30 : s.rpm;
    } else if (s.mode === 'free') {
      const torque = 0.75 + 0.45 * Math.sin(Math.PI * clamp(t, 0, 1));
      const up = thrIn * torque * range / (1.25 * inertia);
      const down = (1 - thrIn) * (range / (0.8 * inertia) * (0.45 + 0.55 * clamp(t, 0, 1)) + 250);
      s.rpm += (up - down) * dt;
      if (s.rpm < idle) s.rpm = idle;
      s.rpm = Math.min(s.rpm, lim + 20);
      s.thr = thrIn; rpmCmd = s.rpm >= lim ? lim + 30 : s.rpm;
    } else { // drive
      const r = this._ratios(); s.gear = clamp(s.gear || 1, 1, r.length);
      let thrOut = thrIn;
      if (s.shiftT > 0) {
        s.shiftT -= dt;
        if (s.shiftT <= s.shiftDur * 0.5 && s.gear !== s.nextGear) { s.gear = s.nextGear; this._sendGear(); }
        thrOut = s.shiftDir > 0 ? 0 : 0.55; // ignition cut on upshift, blip on downshift
        if (s.shiftT <= 0) s.shiftT = 0;
      }
      const ratio = r[s.gear - 1], fd = +p['trans.final'] || 3.6;
      const torque = 0.75 + 0.45 * Math.sin(Math.PI * clamp(t, 0, 1));
      const drive = s.shiftT > 0 ? 0 : thrOut * torque * 3.2 * ratio * fd / 3.6 / Math.sqrt(inertia);
      const engBrake = (1 - thrOut) * 0.6 * ratio / r[0] * clamp(t + 0.2, 0, 1);
      const drag = 0.00042 * s.speed * s.speed + 0.15 + (s.brake ? 9 : 0);
      s.speed = Math.max(0, s.speed + (drive - drag - engBrake) * dt);
      const coupled = this._coupled(s.gear, s.speed);
      // clutch slip at low speed
      // Hold launch rpm until road speed catches up, avoiding a sudden rpm drop
      // as the clutch starts to engage.
      const launch = s.gear === 1 ? 0.24 * range * thrOut : 0;
      const target = Math.max(coupled, idle + launch);
      const follow = s.shiftT > 0 ? Math.min(1, dt / Math.max(0.02, s.shiftDur * 0.45)) : Math.min(1, dt * 14 / inertia);
      s.rpm += (target - s.rpm) * follow;
      if (s.rpm >= lim) s.rpm = lim;
      if (coupled >= lim) s.speed = lim / this._coupled(s.gear, 1);
      // auto gearbox
      if (s.auto && s.shiftT <= 0) {
        if (thrIn > 0.5 && s.rpm >= (+p['trans.shiftAt'] || 0.97) * red && s.gear < r.length) this._beginShift(s.gear + 1);
        else if (s.gear > 1 && this._coupled(s.gear - 1, s.speed) < red * 0.82 && coupled < idle + range * (thrIn > 0.5 ? 0.45 : 0.22)) this._beginShift(s.gear - 1);
      }
      s.thr = thrOut; rpmCmd = s.rpm >= lim - 1 && thrOut > 0.3 ? lim + 30 : s.rpm;
    }
    if (this.ctx && this.running) {
      const ct = this.ctx.currentTime;
      this.rpmP.setTargetAtTime(Math.max(50, rpmCmd), ct, 0.012);
      this.thrP.setTargetAtTime(clamp(s.thr, 0, 1), ct, 0.012);
    }
    this.dispatchEvent(new Event('tick'));
  }
}
