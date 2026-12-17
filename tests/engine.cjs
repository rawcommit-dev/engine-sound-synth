// Run with Node 22.14+ using node --test tests/engine.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { EngineDSP, STEMS } = require('../js/engine-worklet.js');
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

test('Mustang follows the specified cross-plane firing order', () => {
  const dsp = new EngineDSP(48000, { params: presetParams('ford-mustang-gt') });
  dsp.rebuild();
  assert.deepEqual([...dsp.evCyl], [1, 5, 4, 8, 6, 3, 7, 2]);
  assert.deepEqual([...dsp.evBank], [0, 1, 0, 1, 1, 0, 1, 0]);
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
