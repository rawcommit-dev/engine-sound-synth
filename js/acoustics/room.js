// Room acoustics used to build the environment responses.
//
// earlyReflections(): image sources of a rectangular cross-section (tunnel,
//   garage, street canyon) for a car at distance d from the listener: lateral
//   and vertical images up to a given order, with per-band wall absorption.
// fdnImpulse(): late field from a feedback delay network of 8–16 lines with a
//   Hadamard matrix and a per-line three-band absorption filter that gives the
//   requested RT60 in each band. The response is rendered offline (once per
//   environment change) and played by a ConvolverNode, so the audio thread
//   only runs a convolution.
//
// Pure functions without Web Audio dependencies: they run in Node too.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const C = 343;

// geo: { w: width m, h: height m, open: true for a street (no ceiling), absorb: [lo, mid, hi] energy absorption }
// d: distance car → listener along the road (m); ys/yl: lateral positions (m from the left wall); hs/hl: heights.
// Returns [{ delay (s, relative to direct), gain (vs direct), pan, hf (0..1 share kept in the high band) }].
export function earlyReflections(geo, d, { ys = null, yl = null, hs = 0.35, hl = 1.6, maxOrder = 3, count = 12 } = {}) {
  const w = geo.w, h = geo.h || 0;
  ys = ys ?? w * 0.35; yl = yl ?? w * 0.75;
  const direct = Math.hypot(d, ys - yl, hs - hl);
  const r = geo.absorb.map(a => Math.sqrt(1 - clamp(a, 0, 0.99))); // pressure reflection per band
  const list = [];
  for (let m = -maxOrder; m <= maxOrder; m++) {
    // lateral images: walls at y = 0 and y = w
    const yImg = m % 2 === 0 ? m * w + ys : (m + 1) * w - ys;
    const nl = Math.abs(m);
    const vMax = geo.open || !h ? 0 : maxOrder - nl;
    for (let n = -vMax; n <= vMax; n++) {
      if (m === 0 && (n === 0 || n === -1)) continue; // direct and plain floor bounce (handled as ground reflection)
      // vertical: floor at z = 0 is handled as the ground reflection elsewhere,
      // so only images that involve the ceiling count here
      const zImg = n % 2 === 0 ? n * h + hs : (n + 1) * h - hs;
      const nv = Math.abs(n);
      if (nl + nv > maxOrder) continue;
      const path = Math.hypot(d, yImg - yl, zImg - hl);
      const k = nl + nv;
      const g = direct / path;
      list.push({
        delay: (path - direct) / C,
        gain: g * Math.pow(r[1], k),
        hf: Math.pow(r[2] / Math.max(1e-3, r[1]), k),
        pan: clamp((yImg - yl) / (Math.abs(yImg - yl) + 2), -1, 1),
      });
    }
  }
  list.sort((a, b) => b.gain - a.gain);
  const out = list.slice(0, count).sort((a, b) => a.delay - b.delay);
  while (out.length < count) out.push({ delay: 0.001, gain: 0, hf: 1, pan: 0 });
  return out;
}

// Feedback delay network: 8 or 16 lines, Walsh–Hadamard mixing, per-line
// three-band absorption giving the requested RT60 per band. Streams audio
// (process) or renders its own impulse response (fdnImpulse).
export class FDN {
  constructor(sr, { rt60 = [2, 1.6, 0.8], lines = 16, density = 1, seed = 1234 } = {}) {
    const n = (lines | 0) >= 16 ? 16 : 8;
    this.n = n;
    const primes = [443, 503, 571, 619, 683, 751, 809, 863, 941, 997, 1061, 1129, 1201, 1277, 1361, 1433];
    const base = sr / 48000 * density;
    this.del = new Int32Array(n); this.buf = []; this.pos = new Int32Array(n);
    for (let i = 0; i < n; i++) { this.del[i] = Math.max(8, Math.round(primes[i * (16 / n)] * base * 1.45)); this.buf.push(new Float32Array(this.del[i])); }
    this.kLo = 1 - Math.exp(-2 * Math.PI * 250 / sr); this.kHi = 1 - Math.exp(-2 * Math.PI * 3000 / sr);
    this.gl = new Float64Array(n); this.gm = new Float64Array(n); this.gh = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = this.del[i] / sr;
      this.gl[i] = Math.pow(10, -3 * t / rt60[0]); this.gm[i] = Math.pow(10, -3 * t / rt60[1]); this.gh[i] = Math.pow(10, -3 * t / rt60[2]);
    }
    this.lo = new Float64Array(n); this.hi = new Float64Array(n); this.x = new Float64Array(n); this.y = new Float64Array(n);
    let s = seed >>> 0;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1; };
    this.inG = Float64Array.from({ length: n }, () => rnd()); this.outL = Float64Array.from({ length: n }, () => rnd()); this.outR = Float64Array.from({ length: n }, () => rnd());
    this.norm = 1 / Math.sqrt(n); this.l = 0; this.r = 0;
  }
  // one sample in, this.l / this.r out
  process(inp) {
    const n = this.n, x = this.x, y = this.y, buf = this.buf, pos = this.pos;
    let l = 0, r = 0;
    for (let i = 0; i < n; i++) {
      const v = buf[i][pos[i]];
      this.lo[i] += this.kLo * (v - this.lo[i]); this.hi[i] += this.kHi * (v - this.hi[i]);
      const vl = this.lo[i], vm = this.hi[i] - this.lo[i], vh = v - this.hi[i];
      x[i] = vl * this.gl[i] + vm * this.gm[i] + vh * this.gh[i];
      l += v * this.outL[i]; r += v * this.outR[i];
    }
    for (let i = 0; i < n; i++) y[i] = x[i];
    for (let h = 1; h < n; h *= 2) for (let i = 0; i < n; i += h * 2) for (let j = i; j < i + h; j++) {
      const a = y[j], b = y[j + h]; y[j] = a + b; y[j + h] = a - b;
    }
    for (let i = 0; i < n; i++) { buf[i][pos[i]] = y[i] * this.norm + inp * this.inG[i]; pos[i] = pos[i] + 1 < this.del[i] ? pos[i] + 1 : 0; }
    this.l = l; this.r = r;
  }
}

// rt60: [low (<~250 Hz), mid, high (>~3 kHz)] seconds. Returns { L, R } Float32Arrays,
// normalized to a fixed energy so environments differ in decay, not loudness.
export function fdnImpulse(sr, { rt60 = [2, 1.6, 0.8], seconds = null, lines = 16, onset = 0.02, density = 1, seed = 1234 } = {}) {
  const len = Math.floor(sr * (seconds ?? clamp(Math.max(...rt60) * 1.15, 0.4, 6)));
  const L = new Float32Array(len), R = new Float32Array(len);
  const f = new FDN(sr, { rt60, lines, density, seed });
  const pre = Math.floor(onset * sr);
  for (let t = 0; t < len - pre; t++) {
    f.process(t === 0 ? 1 : 0);
    const build = Math.min(1, t / (sr * 0.025)); // gentle fade-in of the diffuse field
    L[t + pre] = f.l * build; R[t + pre] = f.r * build;
  }
  let e = 0; for (let i = 0; i < len; i++) e += L[i] * L[i] + R[i] * R[i];
  const sc = 0.42 * Math.SQRT2 / Math.sqrt(e || 1);
  for (let i = 0; i < len; i++) { L[i] *= sc; R[i] *= sc; }
  return { L, R };
}

// Decay time per band measured from an impulse response (Schroeder backward
// integration, T20 extrapolated to 60 dB). For tests and documentation.
export function measureRt60(ir, sr) {
  const band = (lo, hi) => {
    const kl = lo ? 1 - Math.exp(-2 * Math.PI * lo / sr) : 0, kh = hi ? 1 - Math.exp(-2 * Math.PI * hi / sr) : 1;
    let a = 0, b = 0, a2 = 0, b2 = 0; const y = new Float64Array(ir.length);
    for (let i = 0; i < ir.length; i++) { a += kh * (ir[i] - a); a2 += kh * (a - a2); b += kl * (ir[i] - b); b2 += kl * (b - b2); y[i] = kh < 1 ? a2 - (kl ? b2 : 0) : ir[i] - b2; }
    const sch = new Float64Array(ir.length); let acc = 0;
    for (let i = ir.length - 1; i >= 0; i--) { acc += y[i] * y[i]; sch[i] = acc; }
    const db = i => 10 * Math.log10(sch[i] / sch[0] + 1e-30);
    let i5 = 0; while (i5 < ir.length && db(i5) > -5) i5++;
    let i25 = i5; while (i25 < ir.length && db(i25) > -25) i25++;
    return (i25 - i5) / sr * 3;
  };
  return [band(0, 200), band(400, 2000), band(4000, 0)];
}
