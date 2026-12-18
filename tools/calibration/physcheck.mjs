// Standalone check of js/dsp: cylinder bank feeding the exhaust waveguide network.
// node tools/calibration/physcheck.mjs [rpm] [out.wav]
import { ExhaustNetwork } from '../../js/dsp/waveguide.js';
import { CylinderBank } from '../../js/dsp/cylinder.js';
import fs from 'fs';
const sr = 48000, rpm = +(process.argv[2] || 3000), secs = 2;
const order = [1, 5, 4, 8, 6, 3, 7, 2], bankA = new Set([1, 2, 3, 4]);
const cyls = order.map((c, i) => ({ cyl: c, bank: bankA.has(c) ? 0 : 1, len: 0.45 + 0.05 * (c % 3), angle: i * 90 }));
const net = new ExhaustNetwork({ sr, cylinders: cyls, primaryD: 0.042, collectorLen: 0.25, pipeLen: 1.6, pipeD: 0.064,
  dual: true, cross: 'x', resonator: { len: 0.4 }, helmholtz: { f: 110 }, muffler: 'sport', tailLen: 0.5, tailD: 0.076 });
const cb = new CylinderBank({ bore: 92.2, stroke: 92.7, rod: 150.7, cr: 11, evo: 130, evDur: 245 }, 8);
const L = new Float32Array(sr * secs), R = new Float32Array(sr * secs);
const dth = rpm / 60 * 360 / sr; let ph = 0; const prevTh = new Float64Array(9);
net.setState(520, 40, 1);
let bad = 0;
for (let n = 0; n < L.length; n++) {
  ph = (ph + dth) % 720;
  for (const c of cyls) {
    const th = (ph - c.angle + 720) % 720;
    if (prevTh[c.cyl] < cb.evo && th >= cb.evo) cb.arm(c.cyl, 1, 1, -10 + 4 * Math.random(), 50, 18);
    prevTh[c.cyl] = th;
    const t = net.prim.get(c.cyl);
    const pe = 1 + (t.fIn + t.bOut) * 0.5;
    const q = cb.step(c.cyl, th, pe, dth, 0.02);
    net.setValve(c.cyl, cb.area[c.cyl] * 0.6);
    net.inject(c.cyl, q * 4);
  }
  net.process(0);
  L[n] = net.tails[0].out; R[n] = net.tails[1].out;
  if (!Number.isFinite(L[n])) bad++;
}
let peak = 0, sum = 0; for (const x of L) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
console.log('rpm', rpm, 'nan', bad, 'peak', peak.toFixed(3), 'rms', Math.sqrt(sum / L.length).toFixed(4));
// order spectrum of L over the last second (orders of crank speed)
const f0 = rpm / 60, x = L.subarray(sr), M = x.length;
const ord = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 12, 16];
console.log(ord.map(o => { let re = 0, im = 0; const w = 2 * Math.PI * o * f0 / sr; for (let i = 0; i < M; i++) { re += x[i] * Math.cos(w * i); im += x[i] * Math.sin(w * i); } return o + ':' + (20 * Math.log10(Math.hypot(re, im) / M + 1e-12)).toFixed(0); }).join(' '));
if (process.argv[3]) {
  const buf = Buffer.alloc(44 + L.length * 4); buf.write('RIFF', 0); buf.writeUInt32LE(36 + L.length * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(32, 34);
  buf.write('data', 36); buf.writeUInt32LE(L.length * 4, 40); L.forEach((v, i) => buf.writeFloatLE(v / (peak || 1) * 0.8, 44 + i * 4)); fs.writeFileSync(process.argv[3], buf);
}
