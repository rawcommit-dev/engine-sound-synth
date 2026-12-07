// Default parameters, engine layouts, car presets and the UI schema.
// Presets are only synthesis parameters labelled with the car/engine they
// approximate. No recordings, logos or brand imagery are used.

export const STEMS = ['engine', 'exhaust', 'intake', 'turbo', 'supercharger', 'transmission', 'pops', 'chassis'];
export const STEM_LABELS = {
  engine: 'Engine', exhaust: 'Exhaust', intake: 'Intake', turbo: 'Turbo',
  supercharger: 'Supercharger', transmission: 'Gearbox', pops: 'Pops', chassis: 'Accessories',
};

export const DEFAULTS = {
  // engine configuration
  'engine.layout': 'V8cross', 'engine.cylinders': 8, 'engine.strokes': 4, 'engine.rotary': false,
  'engine.firingOrder': '1-8-4-3-6-5-7-2', 'engine.bankA': '1,3,5,7', 'engine.intervals': '',
  'engine.headerDelays': '', 'engine.headerSpread': 0, 'engine.cylVariance': 0.06, 'engine.cylLevels': '',
  'engine.idle': 750, 'engine.redline': 6500, 'engine.limiter': 6700, 'engine.inertia': 1, 'engine.vtecRPM': 0,
  // combustion pulse
  'engine.basePitch': 45, 'engine.sweepStart': 2.6, 'engine.sweepTime': 30, 'engine.decay': 22, 'engine.overlap': 1.4,
  'engine.click': 0.35, 'engine.clickTone': 2500, 'engine.harmonics': 0.25, 'engine.bankInterval': 0.7, 'engine.pitchRise': 7,
  'engine.jitterTime': 1.5, 'engine.jitterPitch': 1.5, 'engine.jitterAmp': 2.5, 'engine.body': 0.35, 'engine.cylPitch': 0.3, 'engine.misfire': 0, 'engine.cycleVar': 0.45, 'engine.loadShape': 0.5, 'engine.sweepAdapt': 1, 'engine.idleWobble': 12, 'engine.idleRough': 1.5,
  'engine.mechanical': 0.12, 'engine.knock': 0, 'engine.knockFreq': 3200,
  // exhaust
  'exhaust.length': 2.2, 'exhaust.diameter': 63, 'exhaust.feedback': 0.5, 'exhaust.damping': 0.4, 'exhaust.muffler': 0.35,
  'exhaust.straight': false, 'exhaust.resonatorFreq': 180, 'exhaust.resonatorGain': 2, 'exhaust.bankDelay': 0, 'exhaust.bankLength': 8,
  'exhaust.crossover': 0.15, 'exhaust.width': 0.6, 'exhaust.expansion': 0, 'exhaust.expansionPeak': 0.75,
  'exhaust.noise': 0.25, 'exhaust.noiseColor': 1800, 'exhaust.scream': 0.3, 'exhaust.screamStart': 0.8, 'exhaust.decelGain': -9,
  // distortion & EQ
  'dist.drive': 2, 'dist.rpmDrive': 2, 'dist.loadDrive': 2.5, 'dist.asym': 0.1, 'dist.oversample': 4,
  'eq.freqLo': 800, 'eq.freqHi': 2500, 'eq.gainLo': 0, 'eq.gainHi': 6, 'eq.q': 0.9, 'eq.loadLow': 5,
  // curves of t = (rpm-idle)/(redline-idle)
  'curve.pitch': 'pow', 'curve.pitchK': 0.85, 'curve.eq': 'smooth', 'curve.eqK': 1, 'curve.noise': 'pow', 'curve.noiseK': 1.5,
  'curve.drive': 'linear', 'curve.driveK': 1, 'curve.table': '0, 0.12, 0.35, 0.65, 1',
  // pops & bangs
  'pops.crackle': 0.3, 'pops.backfire': 0.45, 'pops.bangs': 4, 'pops.bangLevel': 0.7, 'pops.tone': 2200,
  'pops.antilag': false, 'pops.antilagRate': 8, 'pops.onShift': 0.4, 'pops.limiter': 0.3,
  // intake
  'intake.level': 0.5, 'intake.tone': 900, 'intake.q': 1.2, 'intake.track': 0.6, 'intake.honk': 0.4,
  // forced induction
  'turbo.enabled': false, 'turbo.level': 0.6, 'turbo.spoolRPM': 3500, 'turbo.lag': 0.8, 'turbo.whistleMin': 1800, 'turbo.whistleMax': 6500,
  'turbo.whoosh': 0.4, 'turbo.twin': false, 'turbo.bov': 'bov', 'turbo.bovLevel': 0.8, 'turbo.bovTone': 2500,
  'sc.enabled': false, 'sc.type': 'roots', 'sc.level': 0.5, 'sc.ratio': 30,
  // transmission
  'trans.whine': 0.2, 'trans.teeth': 23, 'trans.straightCut': false, 'trans.ratios': '3.4, 2.2, 1.6, 1.25, 1.0, 0.82',
  'trans.final': 3.6, 'trans.shiftTime': 150, 'trans.clunk': 0.5, 'trans.shiftAt': 0.97,
  // accessories & chassis
  'acc.alternator': 0.25, 'acc.altRatio': 2.8, 'acc.altPoles': 36, 'acc.injectors': 0.2, 'acc.injTone': 6500, 'acc.chain': 0.2, 'acc.fuelPump': 0.2, 'acc.belt': 0.15,
  'vib.panels': 0.35, 'vib.panelFreq': 45, 'vib.rattleTone': 1300, 'vib.exhaust': 0.3, 'vib.hangerTone': 2400, 'vib.lash': 0.5,
  // rev limiter
  'lim.rate': 22, 'lim.depth': 0.9, 'lim.bounce': 150, 'lim.skip': 0.6, 'lim.duty': 0.45,
  // mix
  'mix.engine': -2, 'mix.exhaust': 0, 'mix.intake': -3, 'mix.turbo': -2, 'mix.supercharger': -3, 'mix.transmission': -4, 'mix.pops': -2, 'mix.chassis': 0,
  'mix.master': 0, 'mix.camera': 'exterior', 'mix.reverb': 0.5,
  // listener: environment, distance, cabin acoustics (live only; exports stay dry for the game engine)
  'env.type': 'open', 'env.distance': 6, 'cabin.modes': '41, 66, 104, 150', 'cabin.boom': 9, 'cabin.q': 6,
};

// Engine layouts: firing order, banks (cylinders of bank A) and crank intervals.
export const LAYOUTS = {
  I3: { name: 'Inline-3 (I3)', 'engine.cylinders': 3, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2-3', 'engine.bankA': '', 'engine.intervals': '' },
  I4: { name: 'Inline-4 (I4)', 'engine.cylinders': 4, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-3-4-2', 'engine.bankA': '', 'engine.intervals': '' },
  I5: { name: 'Inline-5 (I5)', 'engine.cylinders': 5, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2-4-5-3', 'engine.bankA': '', 'engine.intervals': '' },
  I6: { name: 'Inline-6 (I6)', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-5-3-6-2-4', 'engine.bankA': '', 'engine.intervals': '' },
  V6: { name: 'V6 (60°, even fire)', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2-3-4-5-6', 'engine.bankA': '1,3,5', 'engine.intervals': '' },
  V6odd: { name: 'V6 90° odd-fire', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-6-5-4-3-2', 'engine.bankA': '1,3,5', 'engine.intervals': '150,90,150,90,150,90' },
  V8cross: { name: 'V8 cross-plane', 'engine.cylinders': 8, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-8-4-3-6-5-7-2', 'engine.bankA': '1,3,5,7', 'engine.intervals': '' },
  V8flat: { name: 'V8 flat-plane', 'engine.cylinders': 8, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-5-3-7-4-8-2-6', 'engine.bankA': '1,2,3,4', 'engine.intervals': '' },
  V10: { name: 'V10 (72°)', 'engine.cylinders': 10, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-6-5-10-2-7-3-8-4-9', 'engine.bankA': '1,2,3,4,5', 'engine.intervals': '' },
  V12: { name: 'V12 (60°)', 'engine.cylinders': 12, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-7-5-11-3-9-6-12-2-8-4-10', 'engine.bankA': '1,2,3,4,5,6', 'engine.intervals': '' },
  B4: { name: 'Boxer-4', 'engine.cylinders': 4, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-3-2-4', 'engine.bankA': '1,3', 'engine.intervals': '' },
  B6: { name: 'Flat-6 (boxer)', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-6-2-4-3-5', 'engine.bankA': '1,2,3', 'engine.intervals': '' },
  R2: { name: 'Rotary, 2 rotors (Wankel)', 'engine.cylinders': 2, 'engine.strokes': 4, 'engine.rotary': true, 'engine.firingOrder': '1-2', 'engine.bankA': '', 'engine.intervals': '' },
  R4: { name: 'Rotary, 4 rotors', 'engine.cylinders': 4, 'engine.strokes': 4, 'engine.rotary': true, 'engine.firingOrder': '1-3-2-4', 'engine.bankA': '', 'engine.intervals': '' },
  VT45: { name: 'V-twin 45° (uneven)', 'engine.cylinders': 2, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2', 'engine.bankA': '1', 'engine.intervals': '315,405' },
  S1T2: { name: 'Single, 2-stroke', 'engine.cylinders': 1, 'engine.strokes': 2, 'engine.rotary': false, 'engine.firingOrder': '1', 'engine.bankA': '', 'engine.intervals': '' },
  custom: { name: 'Custom' },
};

export function layoutParams(id) { const { name, ...rest } = LAYOUTS[id] || {}; return rest; }
const P = (meta, layout, over) => ({ ...meta, params: { ...layoutParams(layout), 'engine.layout': layout, ...over } });

export const PRESETS = {
  'nissan-skyline-r34': P({ car: 'Nissan Skyline GT-R (R34)', engine: 'RB26DETT · 2.6 I6 twin-turbo', group: 'Japan' }, 'I6', {
    'engine.idle': 950, 'engine.redline': 8000, 'engine.limiter': 8200, 'engine.inertia': 0.9,
    'engine.basePitch': 62, 'engine.sweepStart': 2.3, 'engine.sweepTime': 22, 'engine.decay': 14, 'engine.click': 0.45, 'engine.harmonics': 0.35, 'engine.pitchRise': 6,
    'exhaust.length': 2.6, 'exhaust.diameter': 76, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.4, 'exhaust.scream': 0.35, 'exhaust.screamStart': 0.75,
    'dist.drive': 1.8, 'dist.rpmDrive': 2.5, 'dist.loadDrive': 2,
    'turbo.enabled': true, 'turbo.twin': true, 'turbo.spoolRPM': 3800, 'turbo.lag': 0.9, 'turbo.whistleMin': 2200, 'turbo.whistleMax': 7500, 'turbo.bov': 'bov', 'turbo.bovTone': 2800, 'turbo.level': 0.7,
    'pops.backfire': 0.25, 'pops.crackle': 0.2,
    'trans.ratios': '3.827, 2.360, 1.685, 1.312, 1.000, 0.793', 'trans.final': 3.545,
    'engine.body': 0.15, 'engine.cylPitch': 0, 'engine.sweepAdapt': 0, 'engine.idleWobble': 0, 'engine.idleRough': 0,
    'engine.cycleVar': 0.25, 'engine.loadShape': 0.4,
  }),
  'mazda-rx7-fd': P({ car: 'Mazda RX-7 (FD3S)', engine: '13B-REW · twin-rotor 2×654 cc, twin-turbo', group: 'Japan' }, 'R2', {
    'engine.idle': 850, 'engine.redline': 8000, 'engine.limiter': 8300, 'engine.inertia': 0.6,
    'engine.basePitch': 85, 'engine.sweepStart': 2.0, 'engine.sweepTime': 10, 'engine.decay': 7, 'engine.overlap': 1.8, 'engine.click': 0.75, 'engine.clickTone': 1800,
    'engine.harmonics': 0.6, 'engine.pitchRise': 5, 'engine.jitterTime': 3, 'engine.jitterAmp': 6, 'engine.cylVariance': 0.12,
    'exhaust.length': 1.6, 'exhaust.diameter': 70, 'exhaust.feedback': 0.62, 'exhaust.damping': 0.25, 'exhaust.muffler': 0.25, 'exhaust.noise': 0.45, 'exhaust.scream': 0.2,
    'dist.drive': 3.5, 'dist.rpmDrive': 2.5, 'dist.loadDrive': 2.5, 'dist.asym': 0.25,
    'turbo.enabled': true, 'turbo.twin': true, 'turbo.spoolRPM': 3000, 'turbo.lag': 0.7, 'turbo.bov': 'bov', 'turbo.bovTone': 3000,
    'pops.backfire': 0.6, 'pops.crackle': 0.6, 'pops.limiter': 0.5,
    'trans.ratios': '3.483, 2.015, 1.391, 1.000, 0.719', 'trans.final': 4.1,
    'engine.body': 0.3,
    'acc.chain': 0,
  }),
  'subaru-impreza-sti': P({ car: 'Subaru Impreza WRX STI (GDB)', engine: 'EJ257 · 2.5 boxer-4 turbo, unequal headers', group: 'Japan' }, 'B4', {
    'engine.idle': 800, 'engine.redline': 6700, 'engine.limiter': 7000, 'engine.inertia': 1.0,
    'engine.headerDelays': '0, 1.9, 0.5, 2.7', 'engine.bankInterval': 0.5, 'engine.basePitch': 58, 'engine.decay': 18, 'engine.sweepStart': 2.4, 'engine.click': 0.35, 'engine.harmonics': 0.3,
    'engine.jitterTime': 2,
    'exhaust.length': 2.4, 'exhaust.diameter': 76, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.4, 'exhaust.width': 0.3,
    'dist.drive': 2.2,
    'turbo.enabled': true, 'turbo.spoolRPM': 3200, 'turbo.lag': 1.0, 'turbo.whistleMin': 1600, 'turbo.whistleMax': 5500, 'turbo.bov': 'bov', 'turbo.bovTone': 2200, 'turbo.bovLevel': 0.9,
    'pops.backfire': 0.35,
    'trans.ratios': '3.636, 2.375, 1.761, 1.346, 0.971, 0.756', 'trans.final': 3.9,
    'engine.bankInterval': 0.3, 'engine.body': 0.4,
    'engine.headerDelays': '0, 4.5, 1.2, 6.5', 'engine.cylLevels': '1.2, 0.8, 1.05, 0.75', 'engine.basePitch': 52, 'engine.decay': 24, 'engine.body': 0.5, 'engine.idleRough': 1.2,
    'exhaust.feedback': 0.15, 'exhaust.damping': 0.75, 'exhaust.resonatorFreq': 90, 'exhaust.resonatorGain': 4,
  }),
  'honda-s2000': P({ car: 'Honda S2000 (AP1)', engine: 'F20C · 2.0 I4 VTEC, 9000 rpm', group: 'Japan' }, 'I4', {
    'engine.idle': 900, 'engine.redline': 9000, 'engine.limiter': 9000, 'engine.inertia': 0.75, 'engine.vtecRPM': 6000,
    'engine.basePitch': 75, 'engine.decay': 12, 'engine.sweepStart': 2.2, 'engine.harmonics': 0.35,
    'exhaust.length': 2.2, 'exhaust.diameter': 60, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.35, 'exhaust.scream': 0.5, 'exhaust.screamStart': 0.7,
    'dist.drive': 1.8, 'dist.rpmDrive': 2.5,
    'intake.level': 0.7, 'intake.honk': 0.7, 'intake.tone': 1000,
    'trans.ratios': '3.133, 2.045, 1.481, 1.161, 0.971, 0.811', 'trans.final': 4.1,
    'engine.body': 0.15, 'engine.cylPitch': 0, 'engine.sweepAdapt': 0, 'engine.idleWobble': 0, 'engine.idleRough': 0,
    'engine.cycleVar': 0.25, 'engine.loadShape': 0.4,
  }),
  'honda-civic-type-r-ek9': P({ car: 'Honda Civic Type R (EK9)', engine: 'B16B · 1.6 I4 VTEC', group: 'Japan' }, 'I4', {
    'engine.idle': 900, 'engine.redline': 8400, 'engine.limiter': 8600, 'engine.inertia': 0.7, 'engine.vtecRPM': 5800,
    'engine.basePitch': 78, 'engine.decay': 11, 'engine.sweepStart': 2.2, 'engine.harmonics': 0.4,
    'exhaust.length': 2.0, 'exhaust.diameter': 57, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.4, 'exhaust.scream': 0.45, 'exhaust.screamStart': 0.7,
    'intake.level': 0.75, 'intake.honk': 0.75, 'intake.tone': 1050,
    'trans.ratios': '3.230, 2.105, 1.458, 1.107, 0.848', 'trans.final': 4.4,
    'engine.body': 0.15, 'engine.cylPitch': 0, 'engine.sweepAdapt': 0, 'engine.idleWobble': 0, 'engine.idleRough': 0,
    'engine.cycleVar': 0.25, 'engine.loadShape': 0.4,
  }),
  'mazda-787b': P({ car: 'Mazda 787B (Le Mans 1991)', engine: 'R26B · 4-rotor', group: 'Japan' }, 'R4', {
    'engine.basePitch': 95, 'engine.decay': 6, 'engine.sweepStart': 2.0, 'engine.sweepTime': 9, 'engine.click': 0.8, 'engine.harmonics': 0.65, 'engine.pitchRise': 6,
    'exhaust.length': 1.2, 'exhaust.diameter': 80, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.05, 'exhaust.straight': true, 'exhaust.noise': 0.5,
    'exhaust.scream': 0.7, 'exhaust.screamStart': 0.55, 'dist.drive': 4, 'dist.rpmDrive': 2.5,
    'pops.crackle': 0.6, 'pops.backfire': 0.6, 'trans.straightCut': true, 'trans.whine': 0.35, 'trans.ratios': '2.9, 2.0, 1.55, 1.25, 1.05', 'trans.shiftTime': 120,
    'engine.idle': 1500, 'engine.redline': 9000, 'engine.limiter': 9200, 'engine.inertia': 0.6,
    'acc.fuelPump': 0.7, 'acc.alternator': 0.1, 'acc.chain': 0, 'acc.injectors': 0.3, 'vib.panels': 0.6, 'vib.rattleTone': 1800, 'cabin.boom': 12, 'cabin.modes': '55, 90, 140, 210',
  }),
  'ferrari-458': P({ car: 'Ferrari 458 Italia', engine: 'F136 FB · 4.5 flat-plane V8, 9000 rpm', group: 'Europe' }, 'V8flat', {
    'engine.idle': 1000, 'engine.redline': 9000, 'engine.limiter': 9200, 'engine.inertia': 0.65,
    'engine.bankInterval': 2, 'engine.basePitch': 70, 'engine.decay': 10, 'engine.sweepStart': 2.2, 'engine.sweepTime': 16, 'engine.click': 0.4, 'engine.harmonics': 0.45, 'engine.pitchRise': 8,
    'exhaust.length': 1.8, 'exhaust.diameter': 70, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.2, 'exhaust.scream': 0.75, 'exhaust.screamStart': 0.65, 'exhaust.width': 0.7,
    'dist.drive': 2.5, 'dist.rpmDrive': 3.5, 'eq.freqHi': 3000, 'eq.gainHi': 8,
    'pops.crackle': 0.45, 'pops.backfire': 0.5, 'pops.onShift': 0.6,
    'trans.ratios': '3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69', 'trans.final': 4.44, 'trans.shiftTime': 60,
    'engine.bankInterval': 0.5, 'engine.body': 0.35, 'exhaust.feedback': 0.45,
    'acc.injectors': 0.35, 'acc.chain': 0.3,
    // flat-plane V8 = two inline-4s firing alternately: identical banks (no detune), hard short pulses whose
    // pitch comes from the firing rate, even-order rasp, big intake howl, short open pipes with little ring
    'engine.bankInterval': 0, 'engine.basePitch': 95, 'engine.sweepStart': 1.5, 'engine.sweepTime': 8, 'engine.decay': 7, 'engine.overlap': 1.1,
    'engine.click': 0.6, 'engine.clickTone': 3200, 'engine.harmonics': 0.7, 'engine.body': 0.55, 'engine.pitchRise': 5,
    'engine.cylLevels': '1.06, 0.95, 1.03, 0.97, 1.05, 0.96, 1.02, 0.98', 'engine.cylPitch': 0.15, 'engine.cycleVar': 0.35,
    'exhaust.length': 1.4, 'exhaust.feedback': 0.25, 'exhaust.damping': 0.45, 'exhaust.muffler': 0.15, 'exhaust.resonatorGain': 0,
    'exhaust.scream': 0.8, 'exhaust.screamStart': 0.5, 'exhaust.noise': 0.35, 'exhaust.noiseColor': 2600, 'exhaust.crossover': 0.35,
    'dist.drive': 2.2, 'dist.rpmDrive': 4, 'dist.asym': 0.3, 'eq.freqLo': 900, 'eq.freqHi': 2600, 'eq.gainHi': 9,
    'intake.level': 0.75, 'intake.tone': 1100, 'intake.honk': 0.55, 'intake.track': 0.8,
  }),
  'lamborghini-murcielago': P({ car: 'Lamborghini Murciélago LP640', engine: 'L539 · 6.5 V12', group: 'Europe' }, 'V12', {
    'engine.idle': 900, 'engine.redline': 8000, 'engine.limiter': 8250, 'engine.inertia': 1.0,
    'engine.bankInterval': 1, 'engine.basePitch': 60, 'engine.decay': 12, 'engine.sweepStart': 2.3, 'engine.sweepTime': 18, 'engine.harmonics': 0.4, 'engine.pitchRise': 7,
    'exhaust.length': 2.0, 'exhaust.diameter': 70, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.3, 'exhaust.scream': 0.6, 'exhaust.screamStart': 0.7,
    'dist.drive': 2.2, 'dist.rpmDrive': 3,
    'pops.backfire': 0.7, 'pops.bangLevel': 0.9, 'pops.crackle': 0.5,
    'trans.ratios': '3.091, 2.105, 1.565, 1.241, 1.065, 0.939', 'trans.final': 3.4, 'trans.shiftTime': 160,
    'engine.bankInterval': 0.3, 'engine.body': 0.5, 'engine.cylPitch': 0.4, 'engine.decay': 14, 'engine.basePitch': 52, 'engine.sweepStart': 2.6, 'engine.harmonics': 0.25, 'engine.cylVariance': 0.1, 'engine.jitterTime': 2, 'engine.headerSpread': 0.6, 'exhaust.feedback': 0.35, 'exhaust.damping': 0.55, 'exhaust.muffler': 0.35, 'exhaust.scream': 0.35, 'dist.drive': 2.6, 'dist.asym': 0.2,
    'engine.idle': 850, 'engine.body': 0.7, 'engine.sweepStart': 2.0, 'engine.basePitch': 48, 'engine.decay': 16, 'engine.overlap': 1.6, 'engine.harmonics': 0.15, 'engine.click': 0.25, 'engine.mechanical': 0.25, 'engine.idleWobble': 12, 'exhaust.feedback': 0.3, 'exhaust.muffler': 0.45, 'exhaust.resonatorFreq': 120, 'exhaust.resonatorGain': 3, 'intake.honk': 0.5, 'intake.tone': 600,
    'acc.injectors': 0.35, 'acc.chain': 0.3,
  }),
  'porsche-911-gt3': P({ car: 'Porsche 911 GT3 (991)', engine: '4.0 flat-6 · boxer, 9000 rpm', group: 'Europe' }, 'B6', {
    'engine.idle': 900, 'engine.redline': 9000, 'engine.limiter': 9000, 'engine.inertia': 0.7,
    'engine.bankInterval': 1, 'engine.basePitch': 68, 'engine.decay': 11, 'engine.sweepStart': 2.3, 'engine.harmonics': 0.5, 'engine.pitchRise': 8,
    'exhaust.length': 1.6, 'exhaust.diameter': 66, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.25, 'exhaust.scream': 0.6, 'exhaust.screamStart': 0.7, 'exhaust.width': 0.4,
    'dist.drive': 2.4, 'dist.rpmDrive': 3.2,
    'intake.level': 0.8, 'intake.honk': 0.6, 'intake.tone': 1100,
    'trans.ratios': '3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84', 'trans.final': 3.97, 'trans.shiftTime': 70,
    'engine.bankInterval': 0.3, 'engine.body': 0.35, 'exhaust.feedback': 0.5,
    'acc.injectors': 0.35, 'acc.chain': 0.3,
  }),
  'audi-sport-quattro-s1': P({ car: 'Audi Sport quattro S1 E2 (Group B)', engine: '2.1 I5 turbo · anti-lag', group: 'Europe' }, 'I5', {
    'engine.basePitch': 58, 'engine.decay': 16, 'engine.sweepStart': 2.5, 'engine.harmonics': 0.35, 'engine.jitterTime': 2.5, 'engine.cylVariance': 0.1,
    'exhaust.length': 1.4, 'exhaust.diameter': 76, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.1, 'exhaust.straight': true,
    'dist.drive': 3, 'dist.loadDrive': 3,
    'turbo.enabled': true, 'turbo.spoolRPM': 4000, 'turbo.lag': 0.6, 'turbo.whistleMin': 1800, 'turbo.whistleMax': 6000, 'turbo.bov': 'flutter', 'turbo.bovLevel': 0.9,
    'pops.antilag': true, 'pops.antilagRate': 9, 'pops.backfire': 0.9, 'pops.bangs': 5, 'pops.bangLevel': 1, 'pops.crackle': 0.7,
    'trans.straightCut': true, 'trans.whine': 0.5, 'trans.ratios': '2.9, 2.0, 1.5, 1.2, 0.98', 'trans.shiftTime': 110,
    'engine.idle': 1000, 'engine.redline': 8000, 'engine.limiter': 8200, 'engine.inertia': 0.8,
    'acc.fuelPump': 0.5, 'vib.panels': 0.6, 'vib.lash': 0.8, 'cabin.boom': 11,
  }),
  'harley-v-twin': P({ car: 'Harley-Davidson (V-twin)', engine: '45° V-twin · uneven 315°/405° firing', group: 'Motorcycles' }, 'VT45', {
    'engine.idle': 950, 'engine.redline': 5500, 'engine.limiter': 5600, 'engine.inertia': 1.3,
    'engine.bankInterval': 1, 'engine.basePitch': 36, 'engine.sweepStart': 2.8, 'engine.sweepTime': 40, 'engine.decay': 35, 'engine.overlap': 1.2, 'engine.click': 0.4,
    'engine.jitterTime': 3, 'engine.mechanical': 0.35, 'engine.pitchRise': 6,
    'exhaust.length': 1.6, 'exhaust.diameter': 51, 'exhaust.feedback': 0.45, 'exhaust.muffler': 0.25, 'exhaust.width': 0.1, 'exhaust.scream': 0.05,
    'dist.drive': 2.2, 'dist.loadDrive': 3,
    'pops.crackle': 0.5, 'pops.backfire': 0.5,
    'trans.whine': 0.1, 'trans.ratios': '3.34, 2.31, 1.72, 1.39, 1.19, 1.0', 'trans.final': 3.3,
    'engine.idle': 900, 'engine.bankInterval': 0.5, 'engine.basePitch': 32, 'engine.sweepStart': 3.4, 'engine.sweepTime': 55, 'engine.decay': 45, 'engine.overlap': 1.1, 'engine.body': 0.8, 'engine.click': 0.2, 'engine.harmonics': 0.3, 'engine.cylPitch': 0.6, 'engine.cylVariance': 0.15, 'engine.jitterTime': 4, 'engine.jitterAmp': 8, 'engine.mechanical': 0.4, 'engine.pitchRise': 5, 'exhaust.length': 1.8, 'exhaust.feedback': 0.3, 'exhaust.damping': 0.6, 'exhaust.muffler': 0.45, 'exhaust.resonatorFreq': 95, 'exhaust.resonatorGain': 6, 'exhaust.noise': 0.15, 'exhaust.scream': 0, 'dist.drive': 3, 'dist.asym': 0.35, 'eq.freqHi': 1500, 'eq.gainHi': 3, 'intake.honk': 0.6, 'intake.tone': 400, 'pops.crackle': 0.25, 'pops.backfire': 0.4,
    'vib.panels': 0, 'cabin.boom': 0, 'vib.lash': 0.6, 'acc.alternator': 0.1, 'acc.fuelPump': 0, 'acc.chain': 0.1, 'vib.exhaust': 0.2, 'engine.cycleVar': 0.6,
  }),
  'honda-cr250r': P({ car: 'Honda CR250R (motocross)', engine: '249 cc 2T · single-cylinder two-stroke', group: 'Motorcycles' }, 'S1T2', {
    'engine.idle': 1500, 'engine.redline': 9000, 'engine.limiter': 9500, 'engine.inertia': 0.35,
    'engine.basePitch': 95, 'engine.decay': 6, 'engine.sweepStart': 2, 'engine.sweepTime': 8, 'engine.click': 0.6, 'engine.harmonics': 0.5, 'engine.pitchRise': 5,
    'engine.jitterTime': 3.5, 'engine.jitterAmp': 8,
    'exhaust.length': 1.0, 'exhaust.diameter': 45, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.35, 'exhaust.expansion': 0.8, 'exhaust.expansionPeak': 0.7,
    'exhaust.noise': 0.5, 'exhaust.scream': 0.2, 'dist.drive': 3, 'dist.rpmDrive': 2,
    'intake.level': 0.4, 'pops.crackle': 0.4, 'trans.whine': 0.1, 'trans.ratios': '2.0, 1.6, 1.33, 1.13, 0.96', 'trans.final': 4,
    'engine.idle': 1350, 'engine.basePitch': 120, 'engine.decay': 12, 'engine.overlap': 1.6, 'engine.sweepStart': 1.8, 'engine.sweepTime': 10, 'engine.click': 0.35, 'engine.body': 0.6, 'engine.harmonics': 0.6, 'engine.misfire': 0.25, 'engine.jitterTime': 5, 'engine.jitterAmp': 10, 'exhaust.expansion': 0.6, 'exhaust.expansionPeak': 0.75, 'exhaust.feedback': 0.45, 'exhaust.noise': 0.35, 'dist.drive': 2.5, 'pops.crackle': 0.2,
    'vib.panels': 0, 'cabin.boom': 0, 'vib.lash': 0.6, 'acc.alternator': 0, 'acc.fuelPump': 0, 'acc.chain': 0, 'acc.injectors': 0, 'acc.belt': 0, 'vib.exhaust': 0.15, 'engine.cycleVar': 0.7,
  }),
  'ford-mustang-gt': P({ car: 'Ford Mustang GT (S550)', engine: '5.0 Coyote · V8 cross-plane', group: 'USA' }, 'V8cross', {
    'engine.firingOrder': '1-5-4-8-6-3-7-2', 'engine.bankA': '1,2,3,4',
    'engine.idle': 700, 'engine.redline': 7400, 'engine.limiter': 7500, 'engine.inertia': 1.0,
    'engine.bankInterval': 3, 'engine.basePitch': 44, 'engine.sweepStart': 2.7, 'engine.sweepTime': 32, 'engine.decay': 24, 'engine.click': 0.3, 'engine.harmonics': 0.2, 'engine.jitterTime': 2,
    'exhaust.length': 2.8, 'exhaust.diameter': 76, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.3, 'exhaust.resonatorFreq': 140, 'exhaust.resonatorGain': 3, 'exhaust.scream': 0.25,
    'dist.drive': 2.0, 'dist.loadDrive': 3, 'eq.loadLow': 6,
    'pops.crackle': 0.35, 'pops.backfire': 0.5,
    'trans.ratios': '3.66, 2.43, 1.69, 1.32, 1.00, 0.65', 'trans.final': 3.73,
    'engine.bankInterval': 0.7, 'engine.basePitch': 40, 'engine.decay': 28, 'engine.body': 0.55, 'engine.cylPitch': 0.5, 'engine.cylVariance': 0.14, 'engine.headerSpread': 1.2, 'engine.harmonics': 0.15, 'engine.click': 0.25, 'engine.jitterTime': 2.5, 'engine.jitterAmp': 5, 'exhaust.feedback': 0.35, 'exhaust.damping': 0.55, 'exhaust.muffler': 0.4, 'exhaust.resonatorFreq': 110, 'exhaust.resonatorGain': 4, 'dist.drive': 2.4, 'dist.asym': 0.25,
    'exhaust.bankDelay': 0.8, 'engine.cylVariance': 0.18, 'engine.idleRough': 2.5, 'engine.idleWobble': 18,
  }),
  'dodge-challenger-hellcat': P({ car: 'Dodge Challenger SRT Hellcat', engine: '6.2 HEMI V8 · twin-screw supercharger', group: 'USA' }, 'V8cross', {
    'engine.idle': 700, 'engine.redline': 6200, 'engine.limiter': 6400, 'engine.inertia': 1.2,
    'engine.bankInterval': 4, 'engine.basePitch': 40, 'engine.sweepStart': 2.8, 'engine.sweepTime': 35, 'engine.decay': 26,
    'exhaust.length': 2.6, 'exhaust.diameter': 76, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.3,
    'dist.drive': 2.2, 'dist.loadDrive': 3, 'eq.loadLow': 7,
    'sc.enabled': true, 'sc.type': 'twinscrew', 'sc.level': 0.6, 'sc.ratio': 26,
    'pops.crackle': 0.4, 'pops.backfire': 0.45,
    'trans.ratios': '4.71, 3.14, 2.11, 1.67, 1.29, 1.00, 0.84, 0.67', 'trans.final': 2.62, 'trans.shiftTime': 200,
    'engine.bankInterval': 0.8, 'engine.body': 0.55, 'engine.cylPitch': 0.5, 'engine.cylVariance': 0.12, 'engine.headerSpread': 1.0, 'exhaust.feedback': 0.35, 'exhaust.damping': 0.55, 'dist.asym': 0.25,
    'acc.belt': 0.35, 'acc.alternator': 0.3,
  }),
  'ford-f250-powerstroke': P({ car: 'Ford F-250 Super Duty', engine: '6.7 Power Stroke · V8 turbo-diesel', group: 'USA' }, 'V8cross', {
    'engine.firingOrder': '1-2-7-3-4-5-6-8', 'engine.bankA': '1,2,3,4',
    'engine.idle': 650, 'engine.redline': 3800, 'engine.limiter': 4000, 'engine.inertia': 1.8,
    'engine.bankInterval': 2, 'engine.basePitch': 38, 'engine.decay': 20, 'engine.sweepStart': 2.0, 'engine.click': 0.9, 'engine.clickTone': 1500,
    'engine.knock': 0.8, 'engine.knockFreq': 2600, 'engine.mechanical': 0.4, 'engine.harmonics': 0.15,
    'exhaust.length': 3.2, 'exhaust.diameter': 100, 'exhaust.feedback': 0.4, 'exhaust.muffler': 0.5, 'exhaust.scream': 0,
    'dist.drive': 1.2, 'dist.rpmDrive': 1, 'dist.loadDrive': 2,
    'turbo.enabled': true, 'turbo.spoolRPM': 1600, 'turbo.lag': 1.2, 'turbo.whistleMin': 1500, 'turbo.whistleMax': 5000, 'turbo.level': 0.8, 'turbo.bov': 'none', 'turbo.whoosh': 0.7,
    'pops.crackle': 0, 'pops.backfire': 0, 'pops.onShift': 0, 'pops.limiter': 0,
    'trans.ratios': '3.97, 2.32, 1.52, 1.15, 0.86, 0.67', 'trans.final': 3.55, 'trans.shiftTime': 250,
    'engine.bankInterval': 0.5, 'engine.body': 0.6,
    'acc.injectors': 1.0, 'acc.injTone': 4200, 'acc.belt': 0.3, 'acc.alternator': 0.4, 'vib.panels': 0.5, 'vib.panelFreq': 35, 'engine.cycleVar': 0.6,
  }),
  'lexus-lfa': P({ car: 'Lexus LFA', engine: '1LR-GUE · 4.8 V10, 9000 rpm', group: 'Japan' }, 'V10', {
    'engine.idle': 1000, 'engine.redline': 9000, 'engine.limiter': 9200, 'engine.inertia': 0.45,
    'engine.bankInterval': 1.5, 'engine.basePitch': 72, 'engine.decay': 9, 'engine.sweepStart': 2.1, 'engine.sweepTime': 14, 'engine.harmonics': 0.55, 'engine.pitchRise': 9,
    'exhaust.length': 1.7, 'exhaust.diameter': 70, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.2, 'exhaust.scream': 0.85, 'exhaust.screamStart': 0.6,
    'dist.drive': 2.6, 'dist.rpmDrive': 3.5, 'eq.freqHi': 3200, 'eq.gainHi': 8,
    'intake.level': 0.7, 'intake.honk': 0.5,
    'trans.ratios': '3.231, 2.188, 1.609, 1.233, 1.000, 0.794', 'trans.final': 4.3, 'trans.shiftTime': 150,
    'engine.bankInterval': 0.4, 'engine.body': 0.3, 'exhaust.feedback': 0.5,
    'acc.injectors': 0.35, 'acc.chain': 0.3,
  }),
};

export const PRESET_GROUPS = ['Japan', 'Europe', 'USA', 'Motorcycles'];

// UI schema — every control maps to one flat parameter key.
const r = (k, label, min, max, step, unit, hint) => ({ k, label, type: 'range', min, max, step, unit, hint });
const s = (k, label, options, hint) => ({ k, label, type: 'select', options, hint });
const c = (k, label, hint) => ({ k, label, type: 'check', hint });
const tx = (k, label, hint) => ({ k, label, type: 'text', hint });
export const ENVS = [['open', 'Open road'], ['street', 'City street (walls)'], ['tunnel', 'Tunnel'], ['garage', 'Parking garage'], ['track', 'Race track (grandstand)'], ['mountain', 'Mountain road (echo)'], ['dry', 'Dry (no space)']];
const CURVES = [['linear', 'linear'], ['pow', 'power (k)'], ['smooth', 'smoothstep'], ['smoother', 'smootherstep'], ['exp', 'exponential (k)'], ['table', 'table']];

export const SCHEMA = [
  { id: 'engine', title: 'Engine', groups: [
    { title: 'Configuration', controls: [
      s('engine.layout', 'Engine layout', Object.entries(LAYOUTS).map(([k, v]) => [k, v.name])),
      r('engine.cylinders', 'Cylinders / rotors', 1, 16, 1, ''),
      s('engine.strokes', 'Cycle', [[4, '4-stroke'], [2, '2-stroke']]),
      c('engine.rotary', 'Rotary (Wankel): 1 firing per rotor per shaft turn'),
      tx('engine.firingOrder', 'Firing order', 'e.g. 1-8-4-3-6-5-7-2'),
      tx('engine.bankA', 'Bank A (cylinders)', 'the rest are bank B; empty = inline'),
      tx('engine.intervals', 'Firing intervals, °', 'empty = even; e.g. 315,405'),
      r('engine.bankInterval', 'Bank interval (semitones)', -12, 12, 0.5, 'st', '1 semitone, 3 minor third, 7 fifth, 12 octave'),
      r('engine.idle', 'Idle', 400, 2500, 10, 'rpm'),
      r('engine.redline', 'Redline', 2500, 13000, 50, 'rpm'),
      r('engine.limiter', 'Rev limiter', 2500, 13500, 50, 'rpm'),
      r('engine.inertia', 'Flywheel inertia', 0.2, 3, 0.05, '×'),
      r('engine.vtecRPM', 'Cam switch (VTEC), 0 = off', 0, 10000, 50, 'rpm'),
    ] },
    { title: 'Combustion pulse', controls: [
      r('engine.basePitch', 'Pitch (end)', 20, 220, 1, 'Hz'),
      r('engine.sweepStart', 'Sweep start (× pitch)', 1, 5, 0.05, '×', '120→45 Hz ≈ 2.7×'),
      r('engine.sweepTime', 'Sweep time', 2, 100, 1, 'ms'),
      r('engine.decay', 'Decay', 2, 80, 0.5, 'ms'),
      r('engine.overlap', 'Length (× interval)', 0.3, 4, 0.05, '×'),
      r('engine.click', 'Noise click on attack', 0, 1.5, 0.01, ''),
      r('engine.clickTone', 'Click tone (HP)', 300, 9000, 50, 'Hz'),
      r('engine.harmonics', 'Harmonics', 0, 1.2, 0.01, ''),
      r('engine.body', 'Combustion body noise', 0, 1.5, 0.01, '', 'turbulent noise inside each pulse: less synthetic'),
      r('engine.pitchRise', 'Pitch rise to redline', 0, 14, 0.25, 'st'),
      r('engine.mechanical', 'Valvetrain', 0, 1, 0.01, ''),
      r('engine.knock', 'Diesel knock', 0, 1.5, 0.01, ''),
      r('engine.knockFreq', 'Knock frequency', 800, 7000, 50, 'Hz'),
    ] },
    { title: 'Jitter and irregularity', controls: [
      r('engine.jitterTime', 'Timing jitter', 0, 8, 0.1, '%'),
      r('engine.jitterPitch', 'Pitch jitter', 0, 8, 0.1, '%'),
      r('engine.jitterAmp', 'Level jitter', 0, 15, 0.1, '%'),
      r('engine.cylVariance', 'Cylinder-to-cylinder level', 0, 0.5, 0.01, ''),
      r('engine.cylPitch', 'Cylinder-to-cylinder pitch', 0, 2, 0.05, 'st'),
      r('engine.misfire', 'Misfires at idle (2T 4-stroking)', 0, 0.6, 0.01, ''),
      r('engine.idleWobble', 'Idle rpm wander', 0, 80, 1, 'rpm'),
      r('engine.idleRough', 'Idle combustion roughness', 0, 5, 0.05, '×'),
      r('engine.cycleVar', 'Cycle-to-cycle combustion variation', 0, 1.5, 0.01, '', 'each firing burns differently: shape, length, click, body'),
      r('engine.loadShape', 'Pulse shape follows load', 0, 1, 0.01, '', 'harder and longer on throttle, softer and airier off it'),
      r('engine.sweepAdapt', 'Shrink pitch sweep when pulses overlap', 0, 1, 0.01, '', 'removes the synthetic “pew” on many-cylinder engines'),
      tx('engine.headerDelays', 'Header delays per cylinder, ms', 'unequal headers, e.g. 0,4.5,1.2,6.5'),
      tx('engine.cylLevels', 'Level per cylinder (×)', 'by cylinder number, e.g. 1.2,0.8,1.05,0.75 — boxer / V8 rumble'),
      r('engine.headerSpread', 'Random header spread', 0, 4, 0.05, 'ms'),
    ] },
    { title: 'Rev limiter', controls: [
      r('lim.rate', 'Tremolo rate', 8, 40, 0.5, 'Hz'),
      r('lim.depth', 'Depth', 0, 1, 0.01, ''),
      r('lim.bounce', 'RPM bounce (saw)', 0, 400, 5, 'rpm'),
      r('lim.skip', 'Skipped firings', 0, 1, 0.01, ''),
      r('lim.duty', 'Cut share of cycle', 0.1, 0.9, 0.01, ''),
    ] },
    { title: 'RPM curves (t = 0…1)', controls: [
      s('curve.pitch', 'Pulse pitch', CURVES), r('curve.pitchK', 'pitch k', 0.2, 4, 0.05, ''),
      s('curve.eq', 'Peaking-EQ', CURVES), r('curve.eqK', 'k EQ', 0.2, 4, 0.05, ''),
      s('curve.noise', 'Exhaust noise', CURVES), r('curve.noiseK', 'noise k', 0.2, 4, 0.05, ''),
      s('curve.drive', 'Distortion', CURVES), r('curve.driveK', 'distortion k', 0.2, 4, 0.05, ''),
      tx('curve.table', 'Table (for “table”)', 'comma-separated values 0…1'),
    ] },
  ] },
  { id: 'exhaust', title: 'Exhaust', groups: [
    { title: 'Pipe and muffler', controls: [
      r('exhaust.length', 'Pipe length', 0.3, 5.5, 0.05, 'm'),
      r('exhaust.diameter', 'Diameter', 30, 120, 1, 'mm'),
      r('exhaust.feedback', 'Pipe resonance', 0, 0.95, 0.01, ''),
      r('exhaust.damping', 'Damping', 0, 1, 0.01, ''),
      r('exhaust.muffler', 'Muffler', 0, 1, 0.01, ''),
      c('exhaust.straight', 'Straight pipe (no muffler)'),
      r('exhaust.resonatorFreq', 'Resonator frequency', 40, 1200, 5, 'Hz'),
      r('exhaust.resonatorGain', 'Resonator gain', -15, 12, 0.5, 'dB'),
      r('exhaust.expansion', 'Expansion chamber (2T)', 0, 1.5, 0.01, ''),
      r('exhaust.expansionPeak', 'Expansion peak (t)', 0, 1, 0.01, ''),
    ] },
    { title: 'Banks', controls: [
      r('exhaust.bankDelay', 'Bank B exhaust delay', 0, 6, 0.05, 'ms'),
      r('exhaust.bankLength', 'Bank B pipe length difference', -40, 40, 1, '%'),
      r('exhaust.crossover', 'X-pipe (bank crossover)', 0, 1, 0.01, ''),
      r('exhaust.width', 'Bank stereo width', 0, 1, 0.01, ''),
    ] },
    { title: 'Distortion and EQ', controls: [
      r('dist.drive', 'Drive (base)', 0.1, 10, 0.05, ''),
      r('dist.rpmDrive', '+ from rpm', 0, 8, 0.05, ''),
      r('dist.loadDrive', '+ from load', 0, 8, 0.05, ''),
      r('dist.asym', 'Asymmetry (even harmonics)', 0, 0.8, 0.01, ''),
      s('dist.oversample', 'Oversampling', [[1, '1×'], [2, '2×'], [4, '4×']]),
      r('eq.freqLo', 'EQ freq at idle', 200, 3000, 10, 'Hz'),
      r('eq.freqHi', 'EQ freq at redline', 500, 6000, 10, 'Hz'),
      r('eq.gainLo', 'EQ gain at idle', -6, 12, 0.5, 'dB'),
      r('eq.gainHi', 'EQ gain at redline', -6, 14, 0.5, 'dB'),
      r('eq.q', 'EQ Q', 0.2, 4, 0.05, ''),
      r('eq.loadLow', 'Low end under load', 0, 12, 0.5, 'dB'),
    ] },
    { title: 'Noise, scream, lift-off', controls: [
      r('exhaust.noise', 'Exhaust / air noise', 0, 1.5, 0.01, ''),
      r('exhaust.noiseColor', 'Noise color', 200, 8000, 50, 'Hz'),
      r('exhaust.scream', 'High-rpm scream', 0, 1.5, 0.01, ''),
      r('exhaust.screamStart', 'Scream from t =', 0.3, 0.98, 0.01, ''),
      r('exhaust.decelGain', 'Level on lift-off', -24, 0, 0.5, 'dB'),
    ] },
    { title: 'Pops & bangs', controls: [
      r('pops.crackle', 'Decel pops', 0, 1.5, 0.01, ''),
      r('pops.backfire', 'Backfire chance on lift-off', 0, 1, 0.01, ''),
      r('pops.bangs', 'Max bangs per series', 1, 10, 1, ''),
      r('pops.bangLevel', 'Bang level', 0, 1.5, 0.01, ''),
      r('pops.tone', 'Pop tone', 400, 6000, 50, 'Hz'),
      r('pops.onShift', 'Pop chance on shift', 0, 1, 0.01, ''),
      r('pops.limiter', 'Pops on limiter', 0, 1, 0.01, ''),
      c('pops.antilag', 'Anti-lag (ALS)'),
      r('pops.antilagRate', 'Anti-lag rate', 1, 25, 0.5, 'Hz'),
    ] },
  ] },
  { id: 'boost', title: 'Intake and boost', groups: [
    { title: 'Intake', controls: [
      r('intake.level', 'Intake level', 0, 1.5, 0.01, ''),
      r('intake.tone', 'Airbox tone', 200, 4000, 10, 'Hz'),
      r('intake.q', 'Resonance', 0.3, 6, 0.05, ''),
      r('intake.track', 'Tone follows rpm', 0, 1.5, 0.01, ''),
      r('intake.honk', 'Induction roar', 0, 1.5, 0.01, ''),
    ] },
    { title: 'Turbo', controls: [
      c('turbo.enabled', 'Turbo'),
      c('turbo.twin', 'Twin turbo'),
      r('turbo.level', 'Level', 0, 1.5, 0.01, ''),
      r('turbo.spoolRPM', 'Spool rpm', 1000, 9000, 50, 'rpm'),
      r('turbo.lag', 'Turbo lag', 0.1, 3, 0.05, 's'),
      r('turbo.whistleMin', 'Whistle min freq', 400, 6000, 50, 'Hz'),
      r('turbo.whistleMax', 'Whistle max freq', 1000, 14000, 50, 'Hz'),
      r('turbo.whoosh', 'Air whoosh', 0, 1.5, 0.01, ''),
      s('turbo.bov', 'Pressure release', [['bov', 'Blow-off (pssh)'], ['flutter', 'Flutter (stu-tu-tu)'], ['none', 'None']]),
      r('turbo.bovLevel', 'Blow-off level', 0, 1.5, 0.01, ''),
      r('turbo.bovTone', 'Blow-off tone', 500, 6000, 50, 'Hz'),
    ] },
    { title: 'Supercharger', controls: [
      c('sc.enabled', 'Supercharger'),
      s('sc.type', 'Type', [['roots', 'Roots'], ['twinscrew', 'Twin-screw'], ['centrifugal', 'Centrifugal']]),
      r('sc.level', 'Whine level', 0, 1.5, 0.01, ''),
      r('sc.ratio', 'Whine freq, Hz per rev/s', 5, 120, 0.5, ''),
    ] },
  ] },
  { id: 'trans', title: 'Transmission', groups: [
    { title: 'Gearbox', controls: [
      r('trans.whine', 'Gear whine', 0, 1.5, 0.01, ''),
      r('trans.teeth', 'Teeth (whine freq)', 5, 60, 1, ''),
      c('trans.straightCut', 'Straight-cut (dog) gearbox'),
      tx('trans.ratios', 'Gear ratios', 'comma-separated, 1st … top'),
      r('trans.final', 'Final drive', 2, 5.5, 0.01, ''),
      r('trans.shiftTime', 'Shift time', 30, 600, 5, 'ms'),
      r('trans.shiftAt', 'Auto upshift at (share of redline)', 0.6, 1.05, 0.01, ''),
      r('trans.clunk', 'Shift clunk', 0, 1.5, 0.01, ''),
    ] },
  ] },
  { id: 'chassis', title: 'Accessories, vibration and rattles', groups: [
    { title: 'Accessories', controls: [
      r('acc.alternator', 'Alternator whine', 0, 1.5, 0.01, ''),
      r('acc.altRatio', 'Alternator pulley ratio', 1.5, 4, 0.05, '×'),
      r('acc.altPoles', 'Alternator ripple per rev', 6, 72, 1, '', 'whine Hz = rpm/60 × ratio × this'),
      r('acc.injectors', 'Injector ticking', 0, 2, 0.01, '', 'one tick per firing; loud on diesels / direct injection'),
      r('acc.injTone', 'Injector tick tone', 2000, 12000, 50, 'Hz'),
      r('acc.chain', 'Timing chain whir', 0, 1.5, 0.01, ''),
      r('acc.fuelPump', 'Fuel pump hum', 0, 1.5, 0.01, ''),
      r('acc.belt', 'Belt squeal on fast revs', 0, 1.5, 0.01, ''),
    ] },
    { title: 'Vibration and rattles', controls: [
      r('vib.panels', 'Panel / trim rattle', 0, 1.5, 0.01, '', 'buzzes when the firing frequency hits the panel resonance'),
      r('vib.panelFreq', 'Panel resonance', 10, 150, 1, 'Hz'),
      r('vib.rattleTone', 'Rattle tone', 300, 4000, 10, 'Hz'),
      r('vib.exhaust', 'Exhaust hanger / heat-shield ticks', 0, 1.5, 0.01, '', 'at idle and on lift-off'),
      r('vib.hangerTone', 'Heat-shield ring', 800, 6000, 10, 'Hz'),
      r('vib.lash', 'Driveline lash clunk on/off throttle', 0, 1.5, 0.01, ''),
    ] },
  ] },
  { id: 'mix', title: 'Mix', groups: [
    { title: 'Camera and space', controls: [
      s('mix.camera', 'Camera position', [['exterior', 'Outside'], ['interior', 'Cabin'], ['exhaust', 'At exhaust'], ['engine', 'Engine bay']]),
      s('env.type', 'Environment', ENVS),
      r('env.distance', 'Distance to car (outside camera)', 1, 200, 0.5, 'm'),
      r('mix.reverb', 'Space amount (reflections + reverb)', 0, 1, 0.01, ''),
      tx('cabin.modes', 'Cabin resonances, Hz', 'booms when an engine harmonic hits one; e.g. 41, 66, 104, 150'),
      r('cabin.boom', 'Cabin boom', 0, 18, 0.5, 'dB'),
      r('cabin.q', 'Cabin resonance sharpness (Q)', 1, 16, 0.5, ''),
      r('mix.master', 'Master', -24, 6, 0.5, 'dB'),
    ] },
  ] },
];

export function presetParams(id) {
  const p = PRESETS[id];
  return { ...DEFAULTS, ...(p ? p.params : {}) };
}
