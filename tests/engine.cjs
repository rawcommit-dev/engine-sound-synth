// Run with Node 22.14+ using node --test tests/engine.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { EngineDSP, STEMS } = require('../js/engine-worklet.js');
const { CylinderBank } = require('../js/dsp/cylinder.js');
const { PRESETS, presetParams } = require('../js/presets.js');
const { ENVIRONMENTS, makeImpulse } = require('../js/engine-synth.js');

test('exhaust follows the recorded orders under load, at idle and after lift', () => {
  for (const [id, rpm, main, other, mode] of [
    ['ford-mustang-gt', 4800, 2.5, 4, 'load'],
    ['ferrari-458', 3600, 8, 2, 'load'],
    ['subaru-impreza-sti', 4200, 2, 1.5, 'load'],
    ['ford-mustang-gt', 700, 4, 2, 'idle'],
    ['ferrari-458', 1000, 12, 4, 'idle'],
    ['subaru-impreza-sti', 800, 10, 4, 'idle'],
    ['ford-mustang-gt', 3600, 1.5, 4, 'lift'],
    ['ferrari-458', 4200, 4, 1, 'lift'],
    ['subaru-impreza-sti', 3300, 2, 1, 'lift'],
  ]) {
    const dsp = new EngineDSP(48000, { params: presetParams(id), rpm, throttle: Number(mode !== 'idle') });
    const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
    const samples = [];
    for (let b = 0; b < 240; b++) {
      dsp.render(out, 128, [rpm], [Number(mode === 'load')]);
      if (b >= 90) for (let i = 0; i < 128; i++) samples.push(out[1][0][i] + out[1][1][i]);
    }
    function magnitude(order) {
      // Idle wander spreads each order across adjacent 2.5 Hz bins.
      const radius = mode === 'idle' ? 2 : 0;
      let energy = 0;
      for (let bin = -radius; bin <= radius; bin++) {
        const step = 2 * Math.PI * (order * rpm / (60 * 48000) + bin / samples.length);
        let re = 0, im = 0;
        samples.forEach((v, i) => { re += v * Math.cos(step * i); im += v * Math.sin(step * i); });
        energy += re * re + im * im;
      }
      return Math.sqrt(energy);
    }
    assert.ok(magnitude(main) > 2 * magnitude(other), id + ' ' + mode);
    dsp.setParams({ 'engine.layout': 'custom' });
    dsp.rebuild();
    assert.equal(dsp.profile, null);
  }
});

test('room tails have a silent lead-in, independent channels and bounded energy', () => {
  const ctx = {
    sampleRate: 48000,
    createBuffer(count, length) {
      const channels = Array.from({ length: count }, () => new Float32Array(length));
      return { getChannelData: i => channels[i] };
    },
  };
  for (const env of Object.values(ENVIRONMENTS)) {
    const ir = makeImpulse(ctx, env.rt, env.shape, env.bright);
    const l = ir.getChannelData(0), r = ir.getChannelData(1);
    const energy = a => a.reduce((s, x) => s + x * x, 0);
    assert.equal(energy(l.subarray(0, 576)), 0);
    assert.ok(Math.abs(energy(l) - 0.42 ** 2) < 1e-6);
    assert.ok(energy(l.subarray(l.length / 2)) < 0.001);
    assert.ok(Math.abs(l.reduce((s, x, i) => s + x * r[i], 0)) < 0.03);
  }
});

test('changing header length affects exhaust independently of intake and block', () => {
  function sample(delays) {
    const params = presetParams('subaru-impreza-sti');
    params['engine.headerDelays'] = delays;
    params['vib.exhaust'] = 0;
    const dsp = new EngineDSP(48000, { params, rpm: 4000, throttle: 1 });
    const out = STEMS.map(() => [new Float32Array(4096), new Float32Array(4096)]);
    dsp.render(out, 4096, [4000], [1]);
    return out;
  }
  const a = sample('0,0,0,0'), b = sample('4,4,4,4');
  const identical = k => a[k].every((ch, i) => ch.every((x, j) => x === b[k][i][j]));
  assert.ok(!identical(1));
  assert.ok(identical(0));
  assert.ok(identical(2));
});

test('exhaust opening moves continuously between cam table samples', () => {
  for (const cycle of [360, 720]) {
    const bank = new CylinderBank({ cycle, bore: 86, stroke: 86, rod: 145, cr: 10, evo: 110, evDur: 200 }, 1);
    bank.arm(1, 1, 1, -12, 45, 18);
    const area = t => {
      bank.step(1, t, 1, 0.1, 0.02);
      return bank.area[1];
    };
    const step = cycle / 1440;
    const a = area(150), b = area(150 + step / 2), c = area(150 + step);
    assert.ok(c > a && Math.abs(b - (a + c) / 2) < 1e-8);
  }
});

test('independent collector excitation stays on its own bank without a crossover', () => {
  const params = { ...presetParams('ford-mustang-gt'), 'exhaust.cross': 'none', 'exhaust.merge': false };
  const dsp = new EngineDSP(48000, { params });
  dsp.rebuild();
  const net = dsp.net;
  assert.equal(net.tails.length, 2);
  net.setState(520, 20, 1);
  let peak = 0;
  for (let i = 0; i < 2048; i++) {
    net.process(0, i === 0 ? 1 : 0);
    assert.ok(Math.abs(net.tails[0].out) < 1e-10);
    peak = Math.max(peak, Math.abs(net.tails[1].out));
  }
  assert.ok(peak > 1e-5);
});

test('throttle transitions keep lash and anti-lag free of abrupt sample jumps', () => {
  const { testRender } = require('../tools/calibration/render.cjs');
  for (const [car, scenario] of [
    ['harley-v-twin', 'tipLift'],
    ['audi-sport-quattro-s1', 'blip'],
    ['ford-f250-powerstroke', 'fastPull'],
  ]) {
    const { stats } = testRender(car, scenario);
    assert.equal(stats.nan, 0, car);
    assert.equal(stats.clickWindows, 0, car);
    assert.ok(stats.peak > 0 && !stats.clipped, car);
  }
});

test('idle voicing follows shaft speed, fades on tip-in and stays off during overrun', () => {
  const params = presetParams('nissan-skyline-r34');
  const idle = params['engine.idle'];
  const dsp = new EngineDSP(48000, { params, rpm: idle, seed: 42 });
  const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
  function run(rpm, pedal) {
    for (let b = 0; b < 180; b++) dsp.render(out, 128, [rpm], [pedal]);
  }
  run(idle, 0);
  assert.ok(dsp.idleWeight > 0.98 && dsp.cfg.fillScatter > 0);
  assert.notEqual(dsp.charge[1], dsp.charge[2]);
  run(idle, 1);
  assert.ok(dsp.idleWeight < 0.01);
  run(5000, 1);
  assert.ok(dsp.bitePower > 0 && dsp.exPower > 0);
  run(3500, 0);
  assert.ok(dsp.idleWeight < 0.01);
  run(idle, 0);
  assert.ok(dsp.idleWeight > 0.95);
});

test('Mustang follows the specified cross-plane firing order', () => {
  const dsp = new EngineDSP(48000, { params: presetParams('ford-mustang-gt') });
  dsp.rebuild();
  assert.deepEqual([...dsp.evCyl], [1, 5, 4, 8, 6, 3, 7, 2]);
  assert.deepEqual([...dsp.evBank], [0, 1, 0, 1, 1, 0, 1, 0]);
});

test('changing bank assignment rebuilds the cylinder routing even with the same firing order', () => {
  const dsp = new EngineDSP(48000, { params: presetParams('ford-mustang-gt') });
  dsp.rebuild();
  const original = dsp.net;
  dsp.P['engine.bankA'] = '1,3,5,7';
  dsp.rebuild();
  assert.notEqual(dsp.net, original);
  assert.deepEqual(dsp.cylAngles.map(c => c.bank), [...dsp.evBank]);
  assert.deepEqual([...dsp.evBank], [0, 0, 1, 1, 1, 0, 0, 1]);
});

test('fuel cut does not apply sustained braking twice to externally driven RPM', () => {
  const dsp = new EngineDSP(48000, { params: presetParams('ford-mustang-gt'), rpm: 1800, throttle: 0 });
  const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
  let average = 0;
  for (let b = 0; b < 750; b++) {
    dsp.render(out, 128, [1800], [0]);
    if (b >= 375) average += dsp.crankVel / 375;
  }
  assert.ok(dsp.cutting);
  assert.ok(Math.abs(average) < 0.002, String(average));
});

for (const sr of [44100, 48000]) {
  test('all presets render finite stereo stems at ' + sr + ' Hz', () => {
    const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
    for (const id of Object.keys(PRESETS)) {
      const params = presetParams(id);
      const idle = params['engine.idle'], red = params['engine.redline'];
      const dsp = new EngineDSP(sr, { params, rpm: idle });
      let energy = 0;
      for (let b = 0; b < 200; b++) {
        const load = b >= 30 && b < 140;
        dsp.render(out, 128, [load ? red : idle], [Number(load)]);
        for (const pair of out) for (const channel of pair) {
          assert.ok(channel.every(Number.isFinite), id);
        }
        for (const x of out[1][0]) energy += x * x;
      }
      assert.ok(energy > 0, id);
      assert.deepEqual([...dsp.evCyl], params['engine.firingOrder'].split('-').map(Number), id);
    }
  });
}

test('manifold model keeps pedal ends and setLoad overrides load', () => {
  const run = (rpm, thr, ext) => {
    const dsp = new EngineDSP(48000, { params: presetParams('ford-mustang-gt'), rpm, throttle: thr });
    if (ext != null) dsp.extLoad = ext;
    const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
    for (let b = 0; b < 120; b++) dsp.render(out, 128, [rpm], [thr]);
    return dsp.status.load;
  };
  assert.ok(run(3000, 1) > 0.99);
  assert.ok(run(3000, 0) < 0.01);
  // part throttle gives less load at high rpm than at low rpm
  assert.ok(run(1500, 0.25) > run(6000, 0.25) + 0.2);
  assert.ok(Math.abs(run(4000, 0, 0.5) - 0.5) < 0.02);
});

test('physical exhaust model stays finite for every preset', () => {
  for (const id of Object.keys(PRESETS)) {
    const dsp = new EngineDSP(44100, { params: { ...presetParams(id), 'exhaust.model': 'dwg' }, rpm: 2000, throttle: 1 });
    const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
    let peak = 0;
    for (let b = 0; b < 200; b++) {
      dsp.render(out, 128, [1000 + b * 30], [b < 150 ? 1 : 0]);
      for (const ch of out[1]) for (const v of ch) { assert.ok(Number.isFinite(v), id); peak = Math.max(peak, Math.abs(v)); }
    }
    assert.ok(peak < 4, id + ' peak ' + peak);
  }
});

test('same seed renders the same samples at 44.1 and 48 kHz, with physics and character', () => {
  for (const sr of [44100, 48000]) {
    const render = (seed) => {
      const params = { ...presetParams('subaru-impreza-sti'), 'exhaust.model': 'dwg', 'char.mode': 'race', 'char.growl': 0.5 };
      const dsp = new EngineDSP(sr, { params, rpm: 1500, throttle: 1, seed });
      const out = STEMS.map(() => [new Float32Array(128), new Float32Array(128)]);
      let h = 0;
      for (let b = 0; b < 150; b++) {
        dsp.render(out, 128, [1500 + b * 25], [b < 100 ? 1 : 0]);
        for (const st of out) for (const ch of st) for (let i = 0; i < 128; i += 7) h = (h * 31 + Math.round(ch[i] * 1e6)) % 1000000007;
      }
      return h;
    };
    assert.equal(render(5), render(5), 'sr ' + sr);
    assert.notEqual(render(5), render(6), 'sr ' + sr);
  }
});

test('character section is neutral at zero and moves parameters when set', async () => {
  const { applyCharacter } = await import('../js/profiles/character.js');
  const base = presetParams('ferrari-458');
  assert.equal(applyCharacter(base), base);
  const race = applyCharacter({ ...base, 'char.mode': 'race' });
  assert.ok(race['dist.drive'] > base['dist.drive']);
  assert.equal(race['exhaust.mufflerType'], 'straight');
  const warm = applyCharacter({ ...base, 'char.warmth': 1 });
  assert.ok(warm['eq.gainHi'] < base['eq.gainHi']);
});

test('tunnel late field decays with the requested RT60 per band', async () => {
  const { fdnImpulse, measureRt60 } = await import('../js/acoustics/room.js');
  const ir = fdnImpulse(24000, { rt60: [3, 2, 0.8] });
  const [lo, mid, hi] = measureRt60(ir.L, 24000);
  assert.ok(lo > mid && mid > hi, [lo, mid, hi].join(' '));
  assert.ok(Math.abs(mid - 2) < 0.5, 'mid ' + mid);
});
