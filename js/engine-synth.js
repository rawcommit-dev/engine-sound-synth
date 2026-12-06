// EngineSynth — public API + realtime audio graph + a small car simulation
// (flywheel inertia, gearbox, shifts). All pulse scheduling happens on the
// audio thread (AudioWorklet); this file only drives rpm/throttle targets.
import { DEFAULTS, PRESETS, STEMS, presetParams } from './presets.js';

export const WORKLET_URL = new URL('./engine-worklet.js', import.meta.url).href;
const dbToGain = (d) => Math.pow(10, d / 20);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const CAMERAS = {
  exterior: { lp: 20000, shelf: 0, wet: 1, stems: {} },
  interior: { lp: 1900, shelf: 6, wet: 0.35, stems: { exhaust: 0.55, engine: 1.25, intake: 1.35, transmission: 1.6, turbo: 1.0, supercharger: 1.1, pops: 0.5 } },
  exhaust: { lp: 20000, shelf: 1, wet: 0.6, stems: { exhaust: 1.45, engine: 0.35, intake: 0.35, transmission: 0.3, turbo: 0.6, supercharger: 0.5, pops: 1.6 } },
  engine: { lp: 16000, shelf: 2, wet: 0.4, stems: { exhaust: 0.55, engine: 1.6, intake: 1.6, transmission: 0.8, turbo: 1.7, supercharger: 1.6, pops: 0.5 } },
};

export function makeImpulse(ctx, seconds = 2.2, decay = 3.2) {
  const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.6 - 0.45 * t);
      d[i] = lp * Math.pow(1 - t, decay) * (i < 200 ? i / 200 : 1);
    }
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
  setPreset(name) {
    if (!PRESETS[name]) throw new Error('Unknown preset: ' + name);
    this.presetId = name;
    this.setParams(presetParams(name), true);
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
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.05, n = 240, v = 300 / seconds, h = 7, c = 343;
    const dl = new Float32Array(n), pan = new Float32Array(n), gn = new Float32Array(n), lp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const tt = i / (n - 1) * seconds, x = -150 + v * tt, d = Math.hypot(x, h);
      dl[i] = d / c; pan[i] = clamp(x / (Math.abs(x) + 12), -1, 1); gn[i] = Math.min(1.4, 10 / d) * (i === 0 || i === n - 1 ? 0 : 1);
      lp[i] = clamp(22000 * Math.pow(12 / d, 0.9), 900, 20000);
    }
    const D = this.dop;
    [[D.delay.delayTime, dl], [D.pan.pan, pan], [D.gain.gain, gn], [D.lp.frequency, lp]].forEach(([p, arr]) => { p.cancelScheduledValues(t0); p.setValueCurveAtTime(arr, t0, seconds); });
    const end = t0 + seconds + 0.02;
    D.delay.delayTime.setValueAtTime(0, end); D.pan.pan.setValueAtTime(0, end); D.lp.frequency.setValueAtTime(20000, end);
    D.gain.gain.setValueAtTime(0, end); D.gain.gain.linearRampToValueAtTime(1, end + 0.3);
    this.sim.flyby = seconds + 0.1;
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
    this.rpmP = this.node.parameters.get('rpm'); this.thrP = this.node.parameters.get('throttle');
    this.bus = ctx.createGain();
    this.stemGains = STEMS.map((s, i) => { const g = ctx.createGain(); this.node.connect(g, i); g.connect(this.bus); return g; });
    this.stemAn = this.stemGains.map((g) => { const a = ctx.createAnalyser(); a.fftSize = 512; g.connect(a); return a; });
    this.camLP = ctx.createBiquadFilter(); this.camLP.type = 'lowpass'; this.camLP.Q.value = 0.5;
    this.camShelf = ctx.createBiquadFilter(); this.camShelf.type = 'lowshelf'; this.camShelf.frequency.value = 140;
    this.bus.connect(this.camLP).connect(this.camShelf);
    this.conv = ctx.createConvolver(); this.conv.buffer = makeImpulse(ctx);
    this.wet = ctx.createGain(); this.dry = ctx.createGain();
    this.camShelf.connect(this.dry); this.camShelf.connect(this.conv).connect(this.wet);
    const dop = { delay: ctx.createDelay(1.5), pan: ctx.createStereoPanner(), gain: ctx.createGain(), lp: ctx.createBiquadFilter() };
    dop.delay.delayTime.value = 0; dop.lp.type = 'lowpass'; dop.lp.frequency.value = 20000;
    this.dop = dop;
    this.dry.connect(dop.delay); this.wet.connect(dop.delay);
    dop.delay.connect(dop.lp).connect(dop.pan).connect(dop.gain);
    this.master = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.ratio.value = 3; this.comp.knee.value = 8; this.comp.attack.value = 0.005; this.comp.release.value = 0.12;
    this.lim = ctx.createDynamicsCompressor();
    this.lim.threshold.value = -2; this.lim.ratio.value = 20; this.lim.knee.value = 0; this.lim.attack.value = 0.001; this.lim.release.value = 0.06;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.an = ctx.createAnalyser(); this.an.fftSize = 4096; this.an.smoothingTimeConstant = 0.6;
    dop.gain.connect(this.master).connect(this.comp).connect(this.lim).connect(this.out);
    this.out.connect(this.an); this.out.connect(ctx.destination);
    this._applyMix();
  }
  _applyMix() {
    if (!this.ctx || !this.stemGains) return;
    const p = this.params, cam = CAMERAS[p['mix.camera']] || CAMERAS.exterior, now = this.ctx.currentTime;
    const anySolo = STEMS.some((s) => this.solo[s]);
    STEMS.forEach((s, i) => {
      const on = anySolo ? !!this.solo[s] : !this.mute[s];
      const g = on ? dbToGain(+p['mix.' + s] || 0) * (cam.stems[s] ?? 1) : 0;
      this.stemGains[i].gain.setTargetAtTime(g, now, 0.02);
    });
    this.camLP.frequency.setTargetAtTime(cam.lp, now, 0.05);
    this.camShelf.gain.setTargetAtTime(cam.shelf, now, 0.05);
    const rv = clamp(+p['mix.reverb'] || 0, 0, 1) * cam.wet;
    this.wet.gain.setTargetAtTime(rv * 0.8, now, 0.05); this.dry.gain.setTargetAtTime(1 - rv * 0.35, now, 0.05);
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
      let target = coupled;
      if (coupled < idle * 1.15) target = thrOut > 0.05 ? Math.max(coupled, idle + 0.32 * range * thrOut) : idle;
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
