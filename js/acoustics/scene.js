// Offline scene renderer: places the dry stems of the DSP in an environment
// for test scenarios and offline renders (Node or browser, no Web Audio).
// It follows the live graph in engine-synth.js: camera weighting, cabin
// structure-borne path, ground reflection by surface, image-source early
// reflections, FDN late field — and, for pass-bys, a moving source per stem
// with its own Doppler delay, distance gain, air absorption and pan.

import { earlyReflections, FDN } from './room.js';

const C = 343;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const onePole = (hz, sr) => 1 - Math.exp(-2 * Math.PI * Math.min(hz, sr * 0.45) / sr);

// Fractional read from a ring of stereo history.
function readFrac(buf, w, n, d) {
  let r = w - d; while (r < 0) r += n;
  const i = r | 0, f = r - i, j = i + 1 < n ? i + 1 : 0;
  return buf[i] + (buf[j] - buf[i]) * f;
}

/*
 * stems: { name: [Float32Array L, Float32Array R] } (dry DSP stems)
 * opts: { cameras, environments, surfaces, sourcePos, camera, env, distance, surface, reverb,
 *         passby: { speed m/s, side m, start m } | null, layout, structure dB }
 * Returns [L, R].
 */
export function renderScene(stems, sr, opts) {
  const cam = opts.cameras[opts.camera] || opts.cameras.exterior;
  const env = opts.environments[opts.env] || opts.environments.open;
  const surf = (opts.surfaces || {})[opts.surface] || { g: 1, lp: 6000 };
  const amt = clamp(opts.reverb ?? 0.5, 0, 1) * 2;
  const names = Object.keys(stems);
  const len = stems[names[0]][0].length;
  const L = new Float32Array(len), R = new Float32Array(len);
  const pos = (opts.sourcePos || {})[opts.layout || 'front'] || {};
  const pass = opts.passby;
  const hist = 1 << 16; // > 1.3 s at 48 kHz: enough for the pass-by delay range
  const hs = 0.35, hl = cam.h;
  const d0 = cam.dist ?? clamp(opts.distance ?? 6, 0.5, 500);

  // 1) sources → listener, per stem
  const mono = new Float32Array(len); // send to reflections and reverb
  for (const name of names) {
    const w = cam.stems[name] ?? 1;
    if (!w) continue;
    const [sl, sr_] = stems[name];
    if (!pass) {
      for (let i = 0; i < len; i++) { L[i] += sl[i] * w; R[i] += sr_[i] * w; }
      continue;
    }
    const q = pos[name] || 0, side = pass.side ?? 7, v = pass.speed ?? 40, x0 = pass.start ?? -v * len / sr / 2;
    const bl = new Float32Array(hist), br = new Float32Array(hist);
    let lpL = 0, lpR = 0;
    for (let i = 0; i < len; i++) {
      bl[i & (hist - 1)] = sl[i]; br[i & (hist - 1)] = sr_[i];
      // emission time: solve t_e = t - d(t_e)/c with one fixed-point step
      const t = i / sr;
      let x = x0 + v * t + q; let d = Math.hypot(x, side);
      x = x0 + v * (t - d / C) + q; d = Math.hypot(x, side);
      const delay = Math.min(hist - 4, d / C * sr);
      const a = readFrac(bl, i & (hist - 1), hist, delay), b = readFrac(br, i & (hist - 1), hist, delay);
      const g = w * Math.min(1.6, 6 / d);
      const k = onePole(clamp(22000 * Math.pow(12 / d, 0.9), 900, 20000), sr);
      lpL += k * (a - lpL); lpR += k * (b - lpR);
      const pan = clamp(x / (Math.abs(x) + 12), -1, 1), pl = Math.cos((pan + 1) * Math.PI / 4), pr = Math.sin((pan + 1) * Math.PI / 4);
      L[i] += lpL * g * pl * Math.SQRT2; R[i] += lpR * g * pr * Math.SQRT2;
    }
  }
  // 2) camera colour and the cabin structure-borne path
  {
    const k = onePole(cam.lp, sr), ks = onePole(140, sr), shelf = Math.pow(10, (cam.shelf || 0) / 20) - 1;
    const interior = opts.camera === 'interior';
    const kSb = onePole(170, sr), sbG = interior ? Math.pow(10, (opts.structure ?? 4) / 20) * 0.6 : 0;
    const sb = interior ? ['engine', 'transmission', 'chassis'].filter((n) => stems[n]) : [];
    let a = 0, b = 0, la = 0, lb = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < len; i++) {
      a += k * (L[i] - a); b += k * (R[i] - b);
      la += ks * (a - la); lb += ks * (b - lb);
      let sbx = 0; for (const n of sb) sbx += (stems[n][0][i] + stems[n][1][i]) * 0.5;
      s1 += kSb * (sbx - s1); s2 += kSb * (s1 - s2);
      L[i] = a + la * shelf + s2 * sbG; R[i] = b + lb * shelf + s2 * sbG;
      mono[i] = (L[i] + R[i]) * 0.5;
    }
  }
  // 3) distance (static cameras), ground reflection, early reflections, late field
  const gd = pass ? 1 : Math.min(4, 6 / d0) / (cam.dist == null ? 1 : Math.min(4, 6 / d0));
  const out = [new Float32Array(len), new Float32Array(len)];
  const dG = hl > 0 && !pass ? (Math.hypot(d0, hl + hs) - Math.hypot(d0, hl - hs)) / C * sr : 0;
  const gG = hl > 0 ? env.ground * surf.g * 0.63 * Math.hypot(d0, hl - hs) / Math.hypot(d0, hl + hs) : 0;
  const kG = onePole(surf.lp, sr), kAir = onePole(clamp(24000 / (1 + d0 / 40), 2500, 20000), sr);
  const taps = env.geo ? earlyReflections(env.geo, Math.max(d0, 1), { hl: hl > 0 ? hl : 1.2 }).map((e) => [e.delay * sr, e.gain * 0.55 * (0.6 + 0.4 * e.hf), e.pan])
    : env.er.map((e) => { const extra = 0.343 * e[0], path = Math.sqrt(d0 * d0 + extra * (12 + extra)); return [(path - d0) / C * sr, e[1] * Math.min(2, d0 * (6 + extra) / (6 * path)), e[2]]; });
  const rt60 = env.rt60 || [env.rt * 1.15, env.rt, env.rt * 0.55];
  const fdn = new FDN(sr, { rt60, density: env.geo && env.geo.h ? env.geo.h / 5 + 0.5 : 1 });
  const far = cam.dist == null ? clamp(Math.sqrt(d0 / 6), 0.6, 4) : 0.6;
  const wet = env.wet * amt * cam.wet * far, dry = 1 / (1 + wet * 0.4);
  const erAmt = amt * cam.wet, hb = new Float32Array(hist);
  const kEr = onePole(1600 + 5200 * env.bright, sr);
  let g1 = 0, er = 0;
  const onset = Math.floor((env.er.length ? Math.min(0.15, env.er[0][0] / 1000 + 0.016) : 0.028) * sr);
  const lateIn = new Float32Array(len + onset);
  for (let i = 0; i < len; i++) {
    const w = i & (hist - 1);
    hb[w] = mono[i];
    // ground bounce: delayed, darker copy (mono, it arrives from below)
    g1 += kG * ((dG > 0 ? readFrac(hb, w, hist, dG) : 0) - g1);
    const groundS = g1 * gG * gd;
    let el = 0, erR = 0;
    for (let k = 0; k < taps.length; k++) {
      const [dl, g, pan] = taps[k];
      if (!g) continue;
      const v = readFrac(hb, w, hist, Math.min(hist - 4, dl)) * g;
      el += v * (1 - pan) * 0.5; erR += v * (1 + pan) * 0.5;
    }
    er += kEr * ((el + erR) - er);
    const s = (el - erR) * 0.5;
    out[0][i] = (L[i] * gd + groundS) * dry + (er * 0.5 + s) * erAmt * gd;
    out[1][i] = (R[i] * gd + groundS) * dry + (er * 0.5 - s) * erAmt * gd;
    lateIn[i + onset] = mono[i] * gd;
  }
  for (let i = 0; i < len; i++) {
    fdn.process(lateIn[i] * 0.08);
    out[0][i] += fdn.l * wet * 0.74; out[1][i] += fdn.r * wet * 0.74;
  }
  // air absorption for the static distance
  if (!pass) for (const ch of out) { let a = 0; for (let i = 0; i < len; i++) { a += kAir * (ch[i] - a); ch[i] = a; } }
  return out;
}
