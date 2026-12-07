import { EngineSynth } from './engine-synth.js';
import { PRESETS, PRESET_GROUPS, SCHEMA, STEMS, STEM_LABELS, LAYOUTS, ENVS, layoutParams, presetParams } from './presets.js';
import { exportPack, download } from './export.js';

const $ = (s, el = document) => el.querySelector(s);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

const synth = new EngineSynth({ preset: store.get('ess.lastPreset', 'ford-mustang-gt') });
window.synth = synth;

// ---------- car select ----------
const carSel = $('#car');
function fillCars() {
  carSel.innerHTML = '';
  for (const g of PRESET_GROUPS) {
    const og = document.createElement('optgroup'); og.label = g;
    for (const [id, p] of Object.entries(PRESETS)) if (p.group === g) og.append(new Option(`${p.car} — ${p.engine.split(' · ')[0]}`, id));
    carSel.append(og);
  }
  const og = document.createElement('optgroup'); og.label = 'Other'; og.append(new Option('Custom (modified)', 'custom')); carSel.append(og);
}
fillCars();
$('#presetIds').textContent = Object.keys(PRESETS).join(', ');
carSel.addEventListener('change', () => { if (carSel.value !== 'custom') { synth.setPreset(carSel.value); store.set('ess.lastPreset', carSel.value); } });

// ---------- deep settings (generated from schema) ----------
const deep = $('#deep');
const controls = new Map(); // key -> {el, out, def}
function fmt(v, step) { const d = String(step).includes('.') ? String(step).split('.')[1].length : 0; return Number(v).toFixed(Math.min(d, 2)); }
for (const sec of SCHEMA) {
  const det = document.createElement('details'); det.className = 'card section'; det.id = 'sec-' + sec.id;
  det.innerHTML = `<summary>${sec.title}</summary><div class="section-body"></div>`;
  const body = $('.section-body', det);
  for (const g of sec.groups) {
    const gr = document.createElement('div'); gr.className = 'group';
    gr.innerHTML = `<h3>${g.title}</h3><div class="ctrls"></div>`;
    const box = $('.ctrls', gr);
    for (const c of g.controls) {
      const w = document.createElement('label'); w.className = 'ctrl' + (c.type === 'check' ? ' check' : '');
      let el, out = null;
      if (c.type === 'range') {
        w.innerHTML = `<div class="top-line"><span>${c.label}</span><span class="val"></span></div>`;
        el = Object.assign(document.createElement('input'), { type: 'range', min: c.min, max: c.max, step: c.step });
        out = $('.val', w); w.append(el);
        el.addEventListener('input', () => { out.textContent = `${fmt(el.value, c.step)} ${c.unit || ''}`; synth.setParam(c.k, +el.value); if (!LISTENER(c.k)) markCustom(); syncPlace(c.k); });
      } else if (c.type === 'select') {
        w.innerHTML = `<div class="top-line"><span>${c.label}</span></div>`;
        el = document.createElement('select'); for (const [v, t] of c.options) el.append(new Option(t, v)); w.append(el);
        el.addEventListener('change', () => {
          const v = isNaN(+el.value) || el.value === '' ? el.value : +el.value;
          if (c.k === 'engine.layout' && el.value !== 'custom') { synth.setParams({ ...layoutParams(el.value), 'engine.layout': el.value }); syncControls(); }
          else synth.setParam(c.k, v);
          if (c.k === 'mix.camera') $('#camera').value = el.value;
          syncPlace(c.k);
          if (!LISTENER(c.k)) markCustom();
        });
      } else if (c.type === 'check') {
        el = Object.assign(document.createElement('input'), { type: 'checkbox' });
        w.append(el, document.createTextNode(c.label));
        el.addEventListener('change', () => { synth.setParam(c.k, el.checked); markCustom(); });
      } else {
        w.innerHTML = `<div class="top-line"><span>${c.label}</span></div>`;
        el = Object.assign(document.createElement('input'), { type: 'text', spellcheck: false });
        w.append(el);
        el.addEventListener('change', () => { synth.setParam(c.k, el.value); markCustom(); });
      }
      if (c.hint) { const h = document.createElement('span'); h.className = 'hint'; h.textContent = c.hint; w.append(h); }
      controls.set(c.k, { el, out, c });
      box.append(w);
    }
    body.append(gr);
  }
  deep.append(det);
}
function syncControls() {
  const p = synth.params;
  for (const [k, { el, out, c }] of controls) {
    const v = p[k];
    if (c.type === 'check') el.checked = v === true || v === 'true';
    else el.value = v ?? '';
    if (out) out.textContent = `${fmt(v, c.step)} ${c.unit || ''}`;
  }
  $('#camera').value = p['mix.camera'] || 'exterior';
  syncPlace();
  syncMixer(); updateRpmRange();
}
let isCustom = false;
const LISTENER = (k) => k === 'mix.camera' || k === 'mix.reverb' || /^env\./.test(k);
function markCustom() { if (!isCustom) { isCustom = true; carSel.value = 'custom'; } }
function showPreset() {
  const id = synth.presetId; const p = PRESETS[id];
  isCustom = !p; carSel.value = p ? id : 'custom';
  $('#carInfo').textContent = p ? `${p.engine}` : 'Custom settings';
  syncControls();
}
synth.addEventListener('preset', showPreset);

// ---------- mixer ----------
const mixer = $('#mixer'); const strips = {};
for (const s of STEMS) {
  const d = document.createElement('div'); d.className = 'strip';
  d.innerHTML = `<div class="name">${STEM_LABELS[s]}</div><div class="meter"><i></i></div><input type="range" min="-30" max="6" step="0.5"><div class="db"></div><div class="ms"><button class="m" title="Mute">M</button><button class="s" title="Solo">S</button></div>`;
  const range = $('input', d), db = $('.db', d), m = $('.m', d), so = $('.s', d);
  range.addEventListener('input', () => { synth.setStemGain(s, +range.value); db.textContent = `${(+range.value).toFixed(1)} dB`; markCustom(); });
  m.addEventListener('click', () => { m.classList.toggle('on'); synth.setStemMute(s, m.classList.contains('on')); });
  so.addEventListener('click', () => { so.classList.toggle('on'); synth.setStemSolo(s, so.classList.contains('on')); });
  strips[s] = { range, db, meter: $('.meter i', d) };
  mixer.append(d);
}
function syncMixer() { for (const s of STEMS) { const v = +synth.params['mix.' + s] || 0; strips[s].range.value = v; strips[s].db.textContent = `${v.toFixed(1)} dB`; } }

// ---------- transport ----------
const power = $('#power');
async function togglePower() {
  if (synth.running) { await synth.stop(); } else { await synth.start(); }
  power.textContent = synth.running ? 'Stop engine' : 'Start engine'; power.classList.toggle('on', synth.running);
  $('#dockPower').textContent = synth.running ? 'Stop' : 'Start'; $('#dockPower').classList.toggle('on', synth.running);
}
power.addEventListener('click', togglePower);
const ensureOn = async () => { if (!synth.running) await togglePower(); };

document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b));
  synth.setMode(b.dataset.mode); $('.drive-ctl').hidden = b.dataset.mode !== 'drive';
}));

const rpmIn = $('#rpm'), rpmOut = $('#rpmOut');
let dragging = false;
function updateRpmRange() { const p = synth.params; rpmIn.min = 0; rpmIn.max = Math.ceil((+p['engine.limiter'] + 300) / 500) * 500; }
rpmIn.addEventListener('pointerdown', () => { dragging = true; ensureOn(); });
window.addEventListener('pointerup', () => { dragging = false; });
rpmIn.addEventListener('input', () => { synth.setThrottle(null); synth.setRPM(Math.max(+synth.params['engine.idle'], +rpmIn.value)); });

const gasBtn = $('#gas'), pedal = $('#pedal');
pedal.addEventListener('input', () => { $('#pedalOut').textContent = pedal.value + '%'; synth.sim.pedal = pedal.value / 100; });
const dockGas = $('#dockGas');
const gasOn = () => { ensureOn(); synth.gas(true, pedal.value / 100); gasBtn.classList.add('active'); dockGas.classList.add('active'); };
const gasOff = () => { synth.gas(false); gasBtn.classList.remove('active'); dockGas.classList.remove('active'); };
dockGas.addEventListener('pointerdown', (e) => { e.preventDefault(); dockGas.setPointerCapture(e.pointerId); gasOn(); });
dockGas.addEventListener('pointerup', gasOff); dockGas.addEventListener('pointercancel', gasOff);
$('#dockPower').addEventListener('click', togglePower);
// show the dock once the main controls scroll out of view
function updateDock() { const off = $('.gas-row').getBoundingClientRect().bottom < 0; $('#dock').hidden = !off; document.body.classList.toggle('docked', off); }
addEventListener('scroll', updateDock, { passive: true }); addEventListener('resize', updateDock); updateDock();
gasBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); gasBtn.setPointerCapture(e.pointerId); gasOn(); });
gasBtn.addEventListener('pointerup', gasOff); gasBtn.addEventListener('pointercancel', gasOff);
$('#up').addEventListener('click', () => synth.shift(1));
$('#down').addEventListener('click', () => synth.shift(-1));
$('#auto').addEventListener('change', (e) => { synth.sim.auto = e.target.checked; });
const brakeBtn = $('#brake');
brakeBtn.addEventListener('pointerdown', () => synth.brake(true)); brakeBtn.addEventListener('pointerup', () => synth.brake(false)); brakeBtn.addEventListener('pointerleave', () => synth.brake(false));
$('#camera').addEventListener('change', (e) => { synth.setParam('mix.camera', e.target.value); const c = controls.get('mix.camera'); if (c) c.el.value = e.target.value; });
for (const [v, t] of ENVS) $('#env').append(new Option(t, v));
function syncPlace(k) {
  if (k && !/^env\./.test(k)) return;
  const p = synth.params; $('#env').value = p['env.type'] || 'open';
  const d = +p['env.distance'] || 6; $('#dist').value = d; $('#distOut').textContent = `${d} m`;
  $('#dist').disabled = (p['mix.camera'] || 'exterior') !== 'exterior';
}
const mirror = (k, v) => { const c = controls.get(k); if (c) { c.el.value = v; if (c.out) c.out.textContent = `${v} ${c.c.unit || ''}`; } };
$('#env').addEventListener('change', (e) => { synth.setParam('env.type', e.target.value); mirror('env.type', e.target.value); });
$('#dist').addEventListener('input', (e) => { synth.setParam('env.distance', +e.target.value); mirror('env.distance', +e.target.value); $('#distOut').textContent = `${e.target.value} m`; });
$('#camera').addEventListener('change', () => syncPlace('env.'));
syncPlace();
$('#flyby').addEventListener('click', async () => { await ensureOn(); synth.flyby(); });

// a changed dropdown gives focus back to the page, so the space bar keeps working as GAS
document.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') e.target.blur(); });
const typing = (e) => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
window.addEventListener('keydown', (e) => {
  if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) gasOn(); }
  else if (e.code === 'ArrowUp' || e.code === 'KeyE') { e.preventDefault(); synth.shift(1); }
  else if (e.code === 'ArrowDown' || e.code === 'KeyQ') { e.preventDefault(); synth.shift(-1); }
  else if (e.code === 'KeyB') synth.brake(true);
  else if (e.code === 'KeyF') { ensureOn().then(() => synth.flyby()); }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') { e.preventDefault(); gasOff(); }
  else if (e.code === 'KeyB') synth.brake(false);
});

// ---------- tachometer & scope ----------
const tach = $('#tach'), tctx = tach.getContext('2d');
const scope = $('#scope'), sctx = scope.getContext('2d');
function fitCanvas(c) { const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return dpr; }
const INK = '#121212', SHEET = '#f4f3ee', PAPER = '#e9e7e0', DIM = '#67655e', SIG = '#ffc800', WARN = '#ff8a00', BOOST = '#1f4fd6';
const MONO = '"JetBrains Mono", "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
function drawTach() {
  const dpr = fitCanvas(tach); const W = tach.width, H = tach.height, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 6 * dpr;
  const p = synth.params, red = +p['engine.redline'], lim = +p['engine.limiter'];
  const max = Math.ceil((lim + 300) / 1000) * 1000;
  const a0 = Math.PI * 0.75, span = Math.PI * 1.5, ang = (r) => a0 + span * clamp(r / max, 0, 1);
  const st = synth.status, rpm = synth.running ? st.rpm || synth.sim.rpm : 0;
  const P = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  tctx.clearRect(0, 0, W, H);
  // face
  tctx.beginPath(); tctx.arc(cx, cy, R, 0, Math.PI * 2); tctx.fillStyle = SHEET; tctx.fill();
  tctx.lineWidth = 2 * dpr; tctx.strokeStyle = INK; tctx.stroke();
  tctx.beginPath(); tctx.arc(cx, cy, R - 6 * dpr, 0, Math.PI * 2); tctx.lineWidth = 1 * dpr; tctx.stroke();
  // redline zone: hatched band
  const rIn = R - 30 * dpr, rOut = R - 12 * dpr;
  tctx.save(); tctx.beginPath(); tctx.arc(cx, cy, rOut, ang(red), ang(max)); tctx.arc(cx, cy, rIn, ang(max), ang(red), true); tctx.closePath();
  tctx.fillStyle = WARN; tctx.fill(); tctx.clip();
  tctx.strokeStyle = INK; tctx.lineWidth = 2 * dpr;
  for (let k = -W; k < W * 2; k += 9 * dpr) { tctx.beginPath(); tctx.moveTo(k, 0); tctx.lineTo(k + H, H); tctx.stroke(); }
  tctx.restore();
  // live rpm strip
  tctx.beginPath(); tctx.arc(cx, cy, (rIn + rOut) / 2, ang(0), ang(rpm)); tctx.lineWidth = 5 * dpr; tctx.strokeStyle = rpm >= red ? INK : SIG; tctx.lineCap = 'butt'; tctx.stroke();
  // ticks
  tctx.strokeStyle = INK; tctx.fillStyle = INK; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
  tctx.font = `700 ${14 * dpr}px ${MONO}`;
  for (let r = 0; r <= max; r += 250) {
    const a = ang(r), major = r % 1000 === 0, half = r % 500 === 0;
    const [x1, y1] = P(a, rOut), [x2, y2] = P(a, rOut - (major ? 22 : half ? 13 : 8) * dpr);
    tctx.lineWidth = (major ? 3 : 1.2) * dpr; tctx.beginPath(); tctx.moveTo(x1, y1); tctx.lineTo(x2, y2); tctx.stroke();
    if (major) { const [tx, ty] = P(a, rOut - 38 * dpr); tctx.fillText(String(r / 1000), tx, ty); }
  }
  tctx.font = `${10 * dpr}px ${MONO}`; tctx.fillStyle = DIM; tctx.fillText('RPM × 1000', cx, cy - R * 0.3);
  // boost
  if (p['turbo.enabled'] === true || p['turbo.enabled'] === 'true') {
    const b = synth.running ? st.boost || 0 : 0;
    tctx.lineWidth = 6 * dpr; tctx.strokeStyle = PAPER; tctx.beginPath(); tctx.arc(cx, cy, R * 0.5, Math.PI * 0.15, Math.PI * 0.85); tctx.stroke();
    tctx.strokeStyle = BOOST; tctx.beginPath(); tctx.arc(cx, cy, R * 0.5, Math.PI * 0.85, Math.PI * 0.85 - Math.PI * 0.7 * b, true); tctx.stroke();
    tctx.font = `700 ${9 * dpr}px ${MONO}`; tctx.fillStyle = BOOST; tctx.fillText('BOOST', cx, cy + R * 0.18);
  }
  // digital readout + gear
  const bw = R * 0.62, bh = 30 * dpr, by = cy + R * 0.34;
  tctx.fillStyle = INK; tctx.fillRect(cx - bw / 2, by, bw, bh);
  tctx.fillStyle = SIG; tctx.font = `700 ${20 * dpr}px ${MONO}`; tctx.fillText(String(Math.round(rpm / 10) * 10).padStart(5, ' '), cx, by + bh / 2 + 1);
  const gear = synth.sim.mode === 'drive' ? String(synth.sim.gear) : 'N', gs = 30 * dpr;
  tctx.fillStyle = SIG; tctx.fillRect(cx - gs / 2, by + bh + 8 * dpr, gs, gs); tctx.lineWidth = 2 * dpr; tctx.strokeStyle = INK; tctx.strokeRect(cx - gs / 2, by + bh + 8 * dpr, gs, gs);
  tctx.fillStyle = INK; tctx.font = `700 ${18 * dpr}px ${MONO}`; tctx.fillText(gear, cx, by + bh + 8 * dpr + gs / 2 + 1);
  if (st.lim && synth.running) {
    const on = (performance.now() / 110 | 0) % 2, lw = R * 0.62, lh = 22 * dpr, ly = cy - R * 0.56;
    tctx.fillStyle = on ? WARN : INK; tctx.fillRect(cx - lw / 2, ly, lw, lh);
    tctx.fillStyle = on ? INK : WARN; tctx.font = `700 ${12 * dpr}px ${MONO}`; tctx.fillText('LIMITER', cx, ly + lh / 2 + 1);
  }
  // needle
  const a = ang(rpm), [nx, ny] = P(a, rOut - 4 * dpr), [bx, by2] = P(a + Math.PI, 18 * dpr);
  tctx.strokeStyle = INK; tctx.lineWidth = 3 * dpr; tctx.lineCap = 'square';
  tctx.beginPath(); tctx.moveTo(bx, by2); tctx.lineTo(nx, ny); tctx.stroke();
  tctx.beginPath(); tctx.arc(cx, cy, 8 * dpr, 0, Math.PI * 2); tctx.fillStyle = INK; tctx.fill();
  tctx.beginPath(); tctx.arc(cx, cy, 3 * dpr, 0, Math.PI * 2); tctx.fillStyle = SIG; tctx.fill();
  // throttle bar
  const thr = synth.running ? st.thr || 0 : 0, tw = R * 0.62, ty2 = cy + R * 0.86;
  tctx.strokeStyle = INK; tctx.lineWidth = 1 * dpr; tctx.strokeRect(cx - tw / 2, ty2, tw, 6 * dpr);
  tctx.fillStyle = INK; tctx.fillRect(cx - tw / 2, ty2, tw * thr, 6 * dpr);
}
let tBuf, fBuf;
const stemBuf = new Float32Array(512);
function drawScope() {
  const dpr = fitCanvas(scope); const W = scope.width, H = scope.height;
  sctx.fillStyle = PAPER; sctx.fillRect(0, 0, W, H);
  const an = synth.analyser; if (!an || !synth.running) { sctx.fillStyle = DIM; sctx.font = `${11 * dpr}px ${MONO}`; sctx.fillText('NO SIGNAL — PRESS START ENGINE OR SPACE', 12 * dpr, H / 2); return; }
  if (!tBuf) { tBuf = new Float32Array(an.fftSize); fBuf = new Float32Array(an.frequencyBinCount); }
  an.getFloatFrequencyData(fBuf); an.getFloatTimeDomainData(tBuf);
  const sr = synth.ctx.sampleRate, lo = Math.log(30), hi = Math.log(12000);
  const lo2 = lo; sctx.strokeStyle = '#c9c6bc'; sctx.lineWidth = 1; sctx.setLineDash([2 * dpr, 3 * dpr]);
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const x = Math.round((Math.log(f) - lo2) / (hi - lo2) * W) + 0.5; sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, H); sctx.stroke(); }
  sctx.beginPath(); sctx.moveTo(0, H / 2); sctx.lineTo(W, H / 2); sctx.stroke(); sctx.setLineDash([]);
  sctx.beginPath();
  for (let x = 0; x < W; x++) { const f = Math.exp(lo + (hi - lo) * x / W), bin = Math.min(fBuf.length - 1, Math.round(f / (sr / 2) * fBuf.length)); const y = H - clamp((fBuf[bin] + 100) / 90, 0, 1) * H; x ? sctx.lineTo(x, y) : sctx.moveTo(x, y); }
  sctx.lineTo(W, H); sctx.lineTo(0, H); sctx.fillStyle = 'rgba(255,200,0,.6)'; sctx.fill();
  sctx.beginPath(); sctx.strokeStyle = INK; sctx.lineWidth = 1.5 * dpr;
  const n = Math.min(tBuf.length, 2048);
  for (let i = 0; i < n; i++) { const x = i / n * W, y = H / 2 - tBuf[i] * H * 0.45; i ? sctx.lineTo(x, y) : sctx.moveTo(x, y); }
  sctx.stroke();
  sctx.fillStyle = DIM; sctx.font = `${9 * dpr}px ${MONO}`;
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const x = (Math.log(f) - lo) / (hi - lo) * W; sctx.fillText(f >= 1000 ? f / 1000 + 'k' : f, x + 2, H - 4 * dpr); }
  if (synth.stemAn) STEMS.forEach((s, i) => { synth.stemAn[i].getFloatTimeDomainData(stemBuf); let ss = 0; for (const v of stemBuf) ss += v * v; const db = 20 * Math.log10(Math.sqrt(ss / stemBuf.length) + 1e-6); strips[s].meter.style.width = clamp((db + 48) / 48, 0, 1) * 100 + '%'; });
}
function frame() {
  const rpm = synth.running ? synth.status.rpm || synth.sim.rpm : 0;
  rpmOut.textContent = Math.round(rpm);
  if (!$('#dock').hidden) {
    const p = synth.params, mx = +p['engine.limiter'] || 7000;
    $('#dockRpm').textContent = Math.round(rpm); $('#dockBar').style.width = clamp(rpm / mx, 0, 1) * 100 + '%';
    $('#dockBar').classList.toggle('red', rpm >= +p['engine.redline']); $('#dockLim').classList.toggle('on', !!(synth.status.lim && synth.running));
    $('#dockCar').textContent = carSel.value === 'custom' ? 'Custom' : (PRESETS[carSel.value]?.car || '');
  }
  if (!dragging && synth.running && (synth.sim.gas || !synth.sim.external || synth.sim.mode === 'drive')) rpmIn.value = rpm;
  if (synth.sim.mode === 'drive') $('#gearOut').textContent = synth.sim.gear;
  drawTach(); drawScope();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- user presets ----------
const upList = $('#userPresets');
function renderUserPresets() {
  const all = store.get('ess.userPresets', {}); upList.innerHTML = '';
  const names = Object.keys(all);
  if (!names.length) { upList.innerHTML = '<li><span class="hint">No saved presets yet.</span></li>'; return; }
  for (const n of names) {
    const li = document.createElement('li'); li.innerHTML = '<span></span><button class="btn small">Load</button><button class="btn small">Delete</button>';
    $('span', li).textContent = n;
    const [ld, del] = li.querySelectorAll('button');
    ld.addEventListener('click', () => synth.loadParams(all[n].params, all[n].base || 'custom'));
    del.addEventListener('click', () => { delete all[n]; store.set('ess.userPresets', all); renderUserPresets(); });
    upList.append(li);
  }
}
renderUserPresets();
$('#savePreset').addEventListener('click', () => {
  const name = $('#presetName').value.trim() || `Preset ${new Date().toLocaleString()}`;
  const all = store.get('ess.userPresets', {}); all[name] = { params: synth.getParams(), base: PRESETS[synth.presetId] ? synth.presetId : 'custom' };
  store.set('ess.userPresets', all); renderUserPresets();
});
$('#saveJson').addEventListener('click', () => {
  const name = ($('#presetName').value.trim() || synth.presetId || 'engine').replace(/[^\w-]+/g, '_');
  download(new Blob([JSON.stringify({ name, base: synth.presetId, params: synth.getParams() }, null, 2)], { type: 'application/json' }), `${name}.json`);
});
$('#loadJson').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()); synth.loadParams(j.params || j, 'custom'); $('#presetName').value = j.name || f.name.replace(/\.json$/, ''); }
  catch (err) { alert('Could not read JSON: ' + err.message); }
  e.target.value = '';
});
$('#resetPreset').addEventListener('click', () => { const id = PRESETS[carSel.value] ? carSel.value : store.get('ess.lastPreset', 'ford-mustang-gt'); synth.setPreset(PRESETS[id] ? id : 'ford-mustang-gt'); });

// ---------- export ----------
let exporting = false;
async function runExport() {
  if (exporting) return; exporting = true;
  const prog = $('#exProg'), stat = $('#exStatus'); prog.hidden = false; prog.value = 0;
  const btns = [$('#doExport'), $('#quickExport')]; btns.forEach((b) => (b.disabled = true));
  const t0 = performance.now();
  try {
    const opts = {
      sr: +$('#exSr').value, bits: +$('#exBits').value, mono: $('#exMono').value === '1', loopSeconds: +$('#exLoop').value,
      rpmStep: +$('#exStep').value, rpmFrom: +$('#exFrom').value, gainDb: +$('#exGain').value,
      loads: { on: $('#exOn').checked, off: $('#exOff').checked }, stemLoops: $('#exStemLoops').checked, oneShots: $('#exShots').checked, stems: $('#exStems').checked,
      mute: synth.mute, solo: synth.solo, presetId: synth.presetId,
      onProgress: (v, label) => { prog.value = v; stat.textContent = `Rendering: ${label} (${Math.round(v * 100)}%)`; },
    };
    const { blob, manifest } = await exportPack(synth.getParams(), opts);
    const name = `engine_${PRESETS[synth.presetId] ? synth.presetId : 'custom'}_${opts.sr}.zip`;
    download(blob, name);
    window.lastExport = { blob, manifest, name };
    stat.textContent = `Done: ${name} · ${(blob.size / 1048576).toFixed(1)} MB · ${manifest.loops.length} loops, ${manifest.oneShots.length} one-shots, ${manifest.stems.length} stems · ${((performance.now() - t0) / 1000).toFixed(1)} s`;
  } catch (err) { console.error(err); stat.textContent = 'Export failed: ' + err.message; }
  finally { exporting = false; prog.hidden = true; btns.forEach((b) => (b.disabled = false)); }
}
$('#doExport').addEventListener('click', runExport);
$('#quickExport').addEventListener('click', () => { $('#exportSec').open = true; $('#exportSec').scrollIntoView({ behavior: 'smooth', block: 'start' }); runExport(); });

showPreset();
