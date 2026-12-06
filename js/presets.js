// Default parameters, engine layouts, car presets and the UI schema.
// Presets are only synthesis parameters labelled with the car/engine they
// approximate. No recordings, logos or brand imagery are used.

export const STEMS = ['engine', 'exhaust', 'intake', 'turbo', 'supercharger', 'transmission', 'pops'];
export const STEM_LABELS = {
  engine: 'Двигатель', exhaust: 'Выхлоп', intake: 'Впуск', turbo: 'Турбо',
  supercharger: 'Нагнетатель', transmission: 'КПП', pops: 'Отстрелы',
};

export const DEFAULTS = {
  // engine configuration
  'engine.layout': 'V8cross', 'engine.cylinders': 8, 'engine.strokes': 4, 'engine.rotary': false,
  'engine.firingOrder': '1-8-4-3-6-5-7-2', 'engine.bankA': '1,3,5,7', 'engine.intervals': '',
  'engine.headerDelays': '', 'engine.headerSpread': 0, 'engine.cylVariance': 0.06,
  'engine.idle': 750, 'engine.redline': 6500, 'engine.limiter': 6700, 'engine.inertia': 1, 'engine.vtecRPM': 0,
  // combustion pulse
  'engine.basePitch': 45, 'engine.sweepStart': 2.6, 'engine.sweepTime': 30, 'engine.decay': 22, 'engine.overlap': 1.4,
  'engine.click': 0.35, 'engine.clickTone': 2500, 'engine.harmonics': 0.25, 'engine.bankInterval': 3, 'engine.pitchRise': 7,
  'engine.jitterTime': 1.5, 'engine.jitterPitch': 1.5, 'engine.jitterAmp': 2.5,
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
  // rev limiter
  'lim.rate': 22, 'lim.depth': 0.9, 'lim.bounce': 150, 'lim.skip': 0.6, 'lim.duty': 0.45,
  // mix
  'mix.engine': -2, 'mix.exhaust': 0, 'mix.intake': -3, 'mix.turbo': -2, 'mix.supercharger': -3, 'mix.transmission': -4, 'mix.pops': -2,
  'mix.master': 0, 'mix.camera': 'exterior', 'mix.reverb': 0.15,
};

// Engine layouts: firing order, banks (cylinders of bank A) and crank intervals.
export const LAYOUTS = {
  I3: { name: 'Рядная 3 (I3)', 'engine.cylinders': 3, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2-3', 'engine.bankA': '', 'engine.intervals': '' },
  I4: { name: 'Рядная 4 (I4)', 'engine.cylinders': 4, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-3-4-2', 'engine.bankA': '', 'engine.intervals': '' },
  I5: { name: 'Рядная 5 (I5)', 'engine.cylinders': 5, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2-4-5-3', 'engine.bankA': '', 'engine.intervals': '' },
  I6: { name: 'Рядная 6 (I6)', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-5-3-6-2-4', 'engine.bankA': '', 'engine.intervals': '' },
  V6: { name: 'V6 (60°, равные интервалы)', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2-3-4-5-6', 'engine.bankA': '1,3,5', 'engine.intervals': '' },
  V6odd: { name: 'V6 90° odd-fire', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-6-5-4-3-2', 'engine.bankA': '1,3,5', 'engine.intervals': '150,90,150,90,150,90' },
  V8cross: { name: 'V8 cross-plane', 'engine.cylinders': 8, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-8-4-3-6-5-7-2', 'engine.bankA': '1,3,5,7', 'engine.intervals': '' },
  V8flat: { name: 'V8 flat-plane', 'engine.cylinders': 8, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-5-3-7-4-8-2-6', 'engine.bankA': '1,2,3,4', 'engine.intervals': '' },
  V10: { name: 'V10 (72°)', 'engine.cylinders': 10, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-6-5-10-2-7-3-8-4-9', 'engine.bankA': '1,2,3,4,5', 'engine.intervals': '' },
  V12: { name: 'V12 (60°)', 'engine.cylinders': 12, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-7-5-11-3-9-6-12-2-8-4-10', 'engine.bankA': '1,2,3,4,5,6', 'engine.intervals': '' },
  B4: { name: 'Оппозит 4 (boxer)', 'engine.cylinders': 4, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-3-2-4', 'engine.bankA': '1,3', 'engine.intervals': '' },
  B6: { name: 'Оппозит 6 (flat-6)', 'engine.cylinders': 6, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-6-2-4-3-5', 'engine.bankA': '1,2,3', 'engine.intervals': '' },
  R2: { name: 'Роторный 2 секции (Ванкель)', 'engine.cylinders': 2, 'engine.strokes': 4, 'engine.rotary': true, 'engine.firingOrder': '1-2', 'engine.bankA': '', 'engine.intervals': '' },
  R4: { name: 'Роторный 4 секции', 'engine.cylinders': 4, 'engine.strokes': 4, 'engine.rotary': true, 'engine.firingOrder': '1-3-2-4', 'engine.bankA': '', 'engine.intervals': '' },
  VT45: { name: 'V-twin 45° (неравномерный)', 'engine.cylinders': 2, 'engine.strokes': 4, 'engine.rotary': false, 'engine.firingOrder': '1-2', 'engine.bankA': '1', 'engine.intervals': '315,405' },
  S1T2: { name: '1 цилиндр, 2-тактный', 'engine.cylinders': 1, 'engine.strokes': 2, 'engine.rotary': false, 'engine.firingOrder': '1', 'engine.bankA': '', 'engine.intervals': '' },
  custom: { name: 'Своя конфигурация' },
};

export function layoutParams(id) { const { name, ...rest } = LAYOUTS[id] || {}; return rest; }
const P = (meta, layout, over) => ({ ...meta, params: { ...layoutParams(layout), 'engine.layout': layout, ...over } });

export const PRESETS = {
  'nissan-skyline-r34': P({ car: 'Nissan Skyline GT-R (R34)', engine: 'RB26DETT · 2.6 I6 твин-турбо', group: 'Япония' }, 'I6', {
    'engine.idle': 950, 'engine.redline': 8000, 'engine.limiter': 8200, 'engine.inertia': 0.9,
    'engine.basePitch': 62, 'engine.sweepStart': 2.3, 'engine.sweepTime': 22, 'engine.decay': 14, 'engine.click': 0.45, 'engine.harmonics': 0.35, 'engine.pitchRise': 6,
    'exhaust.length': 2.6, 'exhaust.diameter': 76, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.4, 'exhaust.scream': 0.35, 'exhaust.screamStart': 0.75,
    'dist.drive': 1.8, 'dist.rpmDrive': 2.5, 'dist.loadDrive': 2,
    'turbo.enabled': true, 'turbo.twin': true, 'turbo.spoolRPM': 3800, 'turbo.lag': 0.9, 'turbo.whistleMin': 2200, 'turbo.whistleMax': 7500, 'turbo.bov': 'bov', 'turbo.bovTone': 2800, 'turbo.level': 0.7,
    'pops.backfire': 0.25, 'pops.crackle': 0.2,
    'trans.ratios': '3.827, 2.360, 1.685, 1.312, 1.000, 0.793', 'trans.final': 3.545,
  }),
  'mazda-rx7-fd': P({ car: 'Mazda RX-7 (FD3S)', engine: '13B-REW · роторный 2×654 см³, твин-турбо', group: 'Япония' }, 'R2', {
    'engine.idle': 850, 'engine.redline': 8000, 'engine.limiter': 8300, 'engine.inertia': 0.6,
    'engine.basePitch': 85, 'engine.sweepStart': 2.0, 'engine.sweepTime': 10, 'engine.decay': 7, 'engine.overlap': 1.8, 'engine.click': 0.75, 'engine.clickTone': 1800,
    'engine.harmonics': 0.6, 'engine.pitchRise': 5, 'engine.jitterTime': 3, 'engine.jitterAmp': 6, 'engine.cylVariance': 0.12,
    'exhaust.length': 1.6, 'exhaust.diameter': 70, 'exhaust.feedback': 0.62, 'exhaust.damping': 0.25, 'exhaust.muffler': 0.25, 'exhaust.noise': 0.45, 'exhaust.scream': 0.2,
    'dist.drive': 3.5, 'dist.rpmDrive': 2.5, 'dist.loadDrive': 2.5, 'dist.asym': 0.25,
    'turbo.enabled': true, 'turbo.twin': true, 'turbo.spoolRPM': 3000, 'turbo.lag': 0.7, 'turbo.bov': 'bov', 'turbo.bovTone': 3000,
    'pops.backfire': 0.6, 'pops.crackle': 0.6, 'pops.limiter': 0.5,
    'trans.ratios': '3.483, 2.015, 1.391, 1.000, 0.719', 'trans.final': 4.1,
  }),
  'subaru-impreza-sti': P({ car: 'Subaru Impreza WRX STI (GDB)', engine: 'EJ257 · 2.5 boxer-4 турбо, неравные коллекторы', group: 'Япония' }, 'B4', {
    'engine.idle': 800, 'engine.redline': 6700, 'engine.limiter': 7000, 'engine.inertia': 1.0,
    'engine.headerDelays': '0, 1.9, 0.5, 2.7', 'engine.bankInterval': 0.5, 'engine.basePitch': 58, 'engine.decay': 18, 'engine.sweepStart': 2.4, 'engine.click': 0.35, 'engine.harmonics': 0.3,
    'engine.jitterTime': 2,
    'exhaust.length': 2.4, 'exhaust.diameter': 76, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.4, 'exhaust.width': 0.3,
    'dist.drive': 2.2,
    'turbo.enabled': true, 'turbo.spoolRPM': 3200, 'turbo.lag': 1.0, 'turbo.whistleMin': 1600, 'turbo.whistleMax': 5500, 'turbo.bov': 'bov', 'turbo.bovTone': 2200, 'turbo.bovLevel': 0.9,
    'pops.backfire': 0.35,
    'trans.ratios': '3.636, 2.375, 1.761, 1.346, 0.971, 0.756', 'trans.final': 3.9,
  }),
  'honda-s2000': P({ car: 'Honda S2000 (AP1)', engine: 'F20C · 2.0 I4 VTEC, 9000 об/мин', group: 'Япония' }, 'I4', {
    'engine.idle': 900, 'engine.redline': 9000, 'engine.limiter': 9000, 'engine.inertia': 0.75, 'engine.vtecRPM': 6000,
    'engine.basePitch': 75, 'engine.decay': 12, 'engine.sweepStart': 2.2, 'engine.harmonics': 0.35,
    'exhaust.length': 2.2, 'exhaust.diameter': 60, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.35, 'exhaust.scream': 0.5, 'exhaust.screamStart': 0.7,
    'dist.drive': 1.8, 'dist.rpmDrive': 2.5,
    'intake.level': 0.7, 'intake.honk': 0.7, 'intake.tone': 1000,
    'trans.ratios': '3.133, 2.045, 1.481, 1.161, 0.971, 0.811', 'trans.final': 4.1,
  }),
  'honda-civic-type-r-ek9': P({ car: 'Honda Civic Type R (EK9)', engine: 'B16B · 1.6 I4 VTEC', group: 'Япония' }, 'I4', {
    'engine.idle': 900, 'engine.redline': 8400, 'engine.limiter': 8600, 'engine.inertia': 0.7, 'engine.vtecRPM': 5800,
    'engine.basePitch': 78, 'engine.decay': 11, 'engine.sweepStart': 2.2, 'engine.harmonics': 0.4,
    'exhaust.length': 2.0, 'exhaust.diameter': 57, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.4, 'exhaust.scream': 0.45, 'exhaust.screamStart': 0.7,
    'intake.level': 0.75, 'intake.honk': 0.75, 'intake.tone': 1050,
    'trans.ratios': '3.230, 2.105, 1.458, 1.107, 0.848', 'trans.final': 4.4,
  }),
  'mazda-787b': P({ car: 'Mazda 787B (Ле-Ман 1991)', engine: 'R26B · 4-секционный роторный', group: 'Япония' }, 'R4', {
    'engine.idle': 1500, 'engine.redline': 9000, 'engine.limiter': 9200, 'engine.inertia': 0.6,
    'engine.basePitch': 95, 'engine.decay': 6, 'engine.sweepStart': 2.0, 'engine.sweepTime': 9, 'engine.click': 0.8, 'engine.harmonics': 0.65, 'engine.pitchRise': 6,
    'exhaust.length': 1.2, 'exhaust.diameter': 80, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.05, 'exhaust.straight': true, 'exhaust.noise': 0.5,
    'exhaust.scream': 0.7, 'exhaust.screamStart': 0.55, 'dist.drive': 4, 'dist.rpmDrive': 2.5,
    'pops.crackle': 0.6, 'pops.backfire': 0.6, 'trans.straightCut': true, 'trans.whine': 0.35, 'trans.ratios': '2.9, 2.0, 1.55, 1.25, 1.05', 'trans.shiftTime': 120,
  }),
  'ferrari-458': P({ car: 'Ferrari 458 Italia', engine: 'F136 FB · 4.5 V8 flat-plane, 9000 об/мин', group: 'Европа' }, 'V8flat', {
    'engine.idle': 1000, 'engine.redline': 9000, 'engine.limiter': 9200, 'engine.inertia': 0.65,
    'engine.bankInterval': 2, 'engine.basePitch': 70, 'engine.decay': 10, 'engine.sweepStart': 2.2, 'engine.sweepTime': 16, 'engine.click': 0.4, 'engine.harmonics': 0.45, 'engine.pitchRise': 8,
    'exhaust.length': 1.8, 'exhaust.diameter': 70, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.2, 'exhaust.scream': 0.75, 'exhaust.screamStart': 0.65, 'exhaust.width': 0.7,
    'dist.drive': 2.5, 'dist.rpmDrive': 3.5, 'eq.freqHi': 3000, 'eq.gainHi': 8,
    'pops.crackle': 0.45, 'pops.backfire': 0.5, 'pops.onShift': 0.6,
    'trans.ratios': '3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69', 'trans.final': 4.44, 'trans.shiftTime': 60,
  }),
  'lamborghini-murcielago': P({ car: 'Lamborghini Murciélago LP640', engine: 'L539 · 6.5 V12', group: 'Европа' }, 'V12', {
    'engine.idle': 900, 'engine.redline': 8000, 'engine.limiter': 8250, 'engine.inertia': 1.0,
    'engine.bankInterval': 1, 'engine.basePitch': 60, 'engine.decay': 12, 'engine.sweepStart': 2.3, 'engine.sweepTime': 18, 'engine.harmonics': 0.4, 'engine.pitchRise': 7,
    'exhaust.length': 2.0, 'exhaust.diameter': 70, 'exhaust.feedback': 0.5, 'exhaust.muffler': 0.3, 'exhaust.scream': 0.6, 'exhaust.screamStart': 0.7,
    'dist.drive': 2.2, 'dist.rpmDrive': 3,
    'pops.backfire': 0.7, 'pops.bangLevel': 0.9, 'pops.crackle': 0.5,
    'trans.ratios': '3.091, 2.105, 1.565, 1.241, 1.065, 0.939', 'trans.final': 3.4, 'trans.shiftTime': 160,
  }),
  'porsche-911-gt3': P({ car: 'Porsche 911 GT3 (991)', engine: '4.0 flat-6 · оппозитная 6, 9000 об/мин', group: 'Европа' }, 'B6', {
    'engine.idle': 900, 'engine.redline': 9000, 'engine.limiter': 9000, 'engine.inertia': 0.7,
    'engine.bankInterval': 1, 'engine.basePitch': 68, 'engine.decay': 11, 'engine.sweepStart': 2.3, 'engine.harmonics': 0.5, 'engine.pitchRise': 8,
    'exhaust.length': 1.6, 'exhaust.diameter': 66, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.25, 'exhaust.scream': 0.6, 'exhaust.screamStart': 0.7, 'exhaust.width': 0.4,
    'dist.drive': 2.4, 'dist.rpmDrive': 3.2,
    'intake.level': 0.8, 'intake.honk': 0.6, 'intake.tone': 1100,
    'trans.ratios': '3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84', 'trans.final': 3.97, 'trans.shiftTime': 70,
  }),
  'audi-sport-quattro-s1': P({ car: 'Audi Sport quattro S1 E2 (Group B)', engine: '2.1 I5 турбо · антилаг', group: 'Европа' }, 'I5', {
    'engine.idle': 1000, 'engine.redline': 8000, 'engine.limiter': 8200, 'engine.inertia': 0.8,
    'engine.basePitch': 58, 'engine.decay': 16, 'engine.sweepStart': 2.5, 'engine.harmonics': 0.35, 'engine.jitterTime': 2.5, 'engine.cylVariance': 0.1,
    'exhaust.length': 1.4, 'exhaust.diameter': 76, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.1, 'exhaust.straight': true,
    'dist.drive': 3, 'dist.loadDrive': 3,
    'turbo.enabled': true, 'turbo.spoolRPM': 4000, 'turbo.lag': 0.6, 'turbo.whistleMin': 1800, 'turbo.whistleMax': 6000, 'turbo.bov': 'flutter', 'turbo.bovLevel': 0.9,
    'pops.antilag': true, 'pops.antilagRate': 9, 'pops.backfire': 0.9, 'pops.bangs': 5, 'pops.bangLevel': 1, 'pops.crackle': 0.7,
    'trans.straightCut': true, 'trans.whine': 0.5, 'trans.ratios': '2.9, 2.0, 1.5, 1.2, 0.98', 'trans.shiftTime': 110,
  }),
  'harley-v-twin': P({ car: 'Harley-Davidson (V-twin)', engine: '45° V-twin · неравные интервалы 315°/405°', group: 'Мото' }, 'VT45', {
    'engine.idle': 950, 'engine.redline': 5500, 'engine.limiter': 5600, 'engine.inertia': 1.3,
    'engine.bankInterval': 1, 'engine.basePitch': 36, 'engine.sweepStart': 2.8, 'engine.sweepTime': 40, 'engine.decay': 35, 'engine.overlap': 1.2, 'engine.click': 0.4,
    'engine.jitterTime': 3, 'engine.mechanical': 0.35, 'engine.pitchRise': 6,
    'exhaust.length': 1.6, 'exhaust.diameter': 51, 'exhaust.feedback': 0.45, 'exhaust.muffler': 0.25, 'exhaust.width': 0.1, 'exhaust.scream': 0.05,
    'dist.drive': 2.2, 'dist.loadDrive': 3,
    'pops.crackle': 0.5, 'pops.backfire': 0.5,
    'trans.whine': 0.1, 'trans.ratios': '3.34, 2.31, 1.72, 1.39, 1.19, 1.0', 'trans.final': 3.3,
  }),
  'honda-cr250r': P({ car: 'Honda CR250R (кросс)', engine: '249 см³ 2T · 1 цилиндр, 2-тактный', group: 'Мото' }, 'S1T2', {
    'engine.idle': 1500, 'engine.redline': 9000, 'engine.limiter': 9500, 'engine.inertia': 0.35,
    'engine.basePitch': 95, 'engine.decay': 6, 'engine.sweepStart': 2, 'engine.sweepTime': 8, 'engine.click': 0.6, 'engine.harmonics': 0.5, 'engine.pitchRise': 5,
    'engine.jitterTime': 3.5, 'engine.jitterAmp': 8,
    'exhaust.length': 1.0, 'exhaust.diameter': 45, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.35, 'exhaust.expansion': 0.8, 'exhaust.expansionPeak': 0.7,
    'exhaust.noise': 0.5, 'exhaust.scream': 0.2, 'dist.drive': 3, 'dist.rpmDrive': 2,
    'intake.level': 0.4, 'pops.crackle': 0.4, 'trans.whine': 0.1, 'trans.ratios': '2.0, 1.6, 1.33, 1.13, 0.96', 'trans.final': 4,
  }),
  'ford-mustang-gt': P({ car: 'Ford Mustang GT (S550)', engine: '5.0 Coyote · V8 cross-plane', group: 'США' }, 'V8cross', {
    'engine.firingOrder': '1-5-4-8-6-3-7-2', 'engine.bankA': '1,2,3,4',
    'engine.idle': 700, 'engine.redline': 7400, 'engine.limiter': 7500, 'engine.inertia': 1.0,
    'engine.bankInterval': 3, 'engine.basePitch': 44, 'engine.sweepStart': 2.7, 'engine.sweepTime': 32, 'engine.decay': 24, 'engine.click': 0.3, 'engine.harmonics': 0.2, 'engine.jitterTime': 2,
    'exhaust.length': 2.8, 'exhaust.diameter': 76, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.3, 'exhaust.resonatorFreq': 140, 'exhaust.resonatorGain': 3, 'exhaust.scream': 0.25,
    'dist.drive': 2.0, 'dist.loadDrive': 3, 'eq.loadLow': 6,
    'pops.crackle': 0.35, 'pops.backfire': 0.5,
    'trans.ratios': '3.66, 2.43, 1.69, 1.32, 1.00, 0.65', 'trans.final': 3.73,
  }),
  'dodge-challenger-hellcat': P({ car: 'Dodge Challenger SRT Hellcat', engine: '6.2 HEMI V8 · нагнетатель twin-screw', group: 'США' }, 'V8cross', {
    'engine.idle': 700, 'engine.redline': 6200, 'engine.limiter': 6400, 'engine.inertia': 1.2,
    'engine.bankInterval': 4, 'engine.basePitch': 40, 'engine.sweepStart': 2.8, 'engine.sweepTime': 35, 'engine.decay': 26,
    'exhaust.length': 2.6, 'exhaust.diameter': 76, 'exhaust.feedback': 0.55, 'exhaust.muffler': 0.3,
    'dist.drive': 2.2, 'dist.loadDrive': 3, 'eq.loadLow': 7,
    'sc.enabled': true, 'sc.type': 'twinscrew', 'sc.level': 0.6, 'sc.ratio': 26,
    'pops.crackle': 0.4, 'pops.backfire': 0.45,
    'trans.ratios': '4.71, 3.14, 2.11, 1.67, 1.29, 1.00, 0.84, 0.67', 'trans.final': 2.62, 'trans.shiftTime': 200,
  }),
  'ford-f250-powerstroke': P({ car: 'Ford F-250 Super Duty', engine: '6.7 Power Stroke · V8 турбодизель', group: 'США' }, 'V8cross', {
    'engine.firingOrder': '1-2-7-3-4-5-6-8', 'engine.bankA': '1,2,3,4',
    'engine.idle': 650, 'engine.redline': 3800, 'engine.limiter': 4000, 'engine.inertia': 1.8,
    'engine.bankInterval': 2, 'engine.basePitch': 38, 'engine.decay': 20, 'engine.sweepStart': 2.0, 'engine.click': 0.9, 'engine.clickTone': 1500,
    'engine.knock': 0.8, 'engine.knockFreq': 2600, 'engine.mechanical': 0.4, 'engine.harmonics': 0.15,
    'exhaust.length': 3.2, 'exhaust.diameter': 100, 'exhaust.feedback': 0.4, 'exhaust.muffler': 0.5, 'exhaust.scream': 0,
    'dist.drive': 1.2, 'dist.rpmDrive': 1, 'dist.loadDrive': 2,
    'turbo.enabled': true, 'turbo.spoolRPM': 1600, 'turbo.lag': 1.2, 'turbo.whistleMin': 1500, 'turbo.whistleMax': 5000, 'turbo.level': 0.8, 'turbo.bov': 'none', 'turbo.whoosh': 0.7,
    'pops.crackle': 0, 'pops.backfire': 0, 'pops.onShift': 0, 'pops.limiter': 0,
    'trans.ratios': '3.97, 2.32, 1.52, 1.15, 0.86, 0.67', 'trans.final': 3.55, 'trans.shiftTime': 250,
  }),
  'lexus-lfa': P({ car: 'Lexus LFA', engine: '1LR-GUE · 4.8 V10, 9000 об/мин', group: 'Япония' }, 'V10', {
    'engine.idle': 1000, 'engine.redline': 9000, 'engine.limiter': 9200, 'engine.inertia': 0.45,
    'engine.bankInterval': 1.5, 'engine.basePitch': 72, 'engine.decay': 9, 'engine.sweepStart': 2.1, 'engine.sweepTime': 14, 'engine.harmonics': 0.55, 'engine.pitchRise': 9,
    'exhaust.length': 1.7, 'exhaust.diameter': 70, 'exhaust.feedback': 0.6, 'exhaust.muffler': 0.2, 'exhaust.scream': 0.85, 'exhaust.screamStart': 0.6,
    'dist.drive': 2.6, 'dist.rpmDrive': 3.5, 'eq.freqHi': 3200, 'eq.gainHi': 8,
    'intake.level': 0.7, 'intake.honk': 0.5,
    'trans.ratios': '3.231, 2.188, 1.609, 1.233, 1.000, 0.794', 'trans.final': 4.3, 'trans.shiftTime': 150,
  }),
};

export const PRESET_GROUPS = ['Япония', 'Европа', 'США', 'Мото'];

// UI schema — every control maps to one flat parameter key.
const r = (k, label, min, max, step, unit, hint) => ({ k, label, type: 'range', min, max, step, unit, hint });
const s = (k, label, options, hint) => ({ k, label, type: 'select', options, hint });
const c = (k, label, hint) => ({ k, label, type: 'check', hint });
const tx = (k, label, hint) => ({ k, label, type: 'text', hint });
const CURVES = [['linear', 'линейная'], ['pow', 'степень (k)'], ['smooth', 'smoothstep'], ['smoother', 'smootherstep'], ['exp', 'экспонента (k)'], ['table', 'таблица']];

export const SCHEMA = [
  { id: 'engine', title: 'Двигатель', groups: [
    { title: 'Конфигурация', controls: [
      s('engine.layout', 'Тип двигателя', Object.entries(LAYOUTS).map(([k, v]) => [k, v.name])),
      r('engine.cylinders', 'Цилиндров / секций', 1, 16, 1, ''),
      s('engine.strokes', 'Тактность', [[4, '4-тактный'], [2, '2-тактный']]),
      c('engine.rotary', 'Роторный (Ванкель): 1 вспышка на секцию за оборот вала'),
      tx('engine.firingOrder', 'Порядок работы', 'например 1-8-4-3-6-5-7-2'),
      tx('engine.bankA', 'Ряд A (цилиндры)', 'остальные — ряд B; пусто = рядный'),
      tx('engine.intervals', 'Интервалы вспышек, °', 'пусто = равные; напр. 315,405'),
      r('engine.bankInterval', 'Интервал рядов (полутоны)', -12, 12, 0.5, 'пт', '1 — полутон, 3 — м.терция, 7 — квинта, 12 — октава'),
      r('engine.idle', 'Холостые', 400, 2500, 10, 'об/мин'),
      r('engine.redline', 'Красная зона', 2500, 13000, 50, 'об/мин'),
      r('engine.limiter', 'Отсечка', 2500, 13500, 50, 'об/мин'),
      r('engine.inertia', 'Инерция маховика', 0.2, 3, 0.05, '×'),
      r('engine.vtecRPM', 'Смена фаз (VTEC), 0 = выкл', 0, 10000, 50, 'об/мин'),
    ] },
    { title: 'Импульс вспышки', controls: [
      r('engine.basePitch', 'Высота (конечная)', 20, 220, 1, 'Гц'),
      r('engine.sweepStart', 'Старт свипа (× высоты)', 1, 5, 0.05, '×', '120→45 Гц ≈ 2.7×'),
      r('engine.sweepTime', 'Время свипа', 2, 100, 1, 'мс'),
      r('engine.decay', 'Затухание', 2, 80, 0.5, 'мс'),
      r('engine.overlap', 'Длина (× интервала)', 0.3, 4, 0.05, '×'),
      r('engine.click', 'Щелчок шума в атаке', 0, 1.5, 0.01, ''),
      r('engine.clickTone', 'Тон щелчка (HP)', 300, 9000, 50, 'Гц'),
      r('engine.harmonics', 'Гармоники', 0, 1.2, 0.01, ''),
      r('engine.pitchRise', 'Рост высоты к красной зоне', 0, 14, 0.25, 'пт'),
      r('engine.mechanical', 'Механика (ГРМ)', 0, 1, 0.01, ''),
      r('engine.knock', 'Дизельный стук', 0, 1.5, 0.01, ''),
      r('engine.knockFreq', 'Частота стука', 800, 7000, 50, 'Гц'),
    ] },
    { title: 'Разброс и неравномерность', controls: [
      r('engine.jitterTime', 'Разброс по времени', 0, 8, 0.1, '%'),
      r('engine.jitterPitch', 'Разброс по высоте', 0, 8, 0.1, '%'),
      r('engine.jitterAmp', 'Разброс по громкости', 0, 15, 0.1, '%'),
      r('engine.cylVariance', 'Разница цилиндров', 0, 0.5, 0.01, ''),
      tx('engine.headerDelays', 'Задержки коллектора по цилиндрам, мс', 'неравные коллекторы, напр. 0,1.9,0.5,2.7'),
      r('engine.headerSpread', 'Случайный разброс коллектора', 0, 4, 0.05, 'мс'),
    ] },
    { title: 'Отсечка', controls: [
      r('lim.rate', 'Частота тремоло', 8, 40, 0.5, 'Гц'),
      r('lim.depth', 'Глубина', 0, 1, 0.01, ''),
      r('lim.bounce', 'Прыжок оборотов (пила)', 0, 400, 5, 'об/мин'),
      r('lim.skip', 'Пропуск вспышек', 0, 1, 0.01, ''),
      r('lim.duty', 'Доля отсечки в цикле', 0.1, 0.9, 0.01, ''),
    ] },
    { title: 'Кривые от оборотов (t = 0…1)', controls: [
      s('curve.pitch', 'Высота импульса', CURVES), r('curve.pitchK', 'k высоты', 0.2, 4, 0.05, ''),
      s('curve.eq', 'Peaking-EQ', CURVES), r('curve.eqK', 'k EQ', 0.2, 4, 0.05, ''),
      s('curve.noise', 'Шум выхлопа', CURVES), r('curve.noiseK', 'k шума', 0.2, 4, 0.05, ''),
      s('curve.drive', 'Дисторшн', CURVES), r('curve.driveK', 'k дисторшна', 0.2, 4, 0.05, ''),
      tx('curve.table', 'Таблица (для «таблица»)', 'значения 0…1 через запятую'),
    ] },
  ] },
  { id: 'exhaust', title: 'Выхлоп', groups: [
    { title: 'Труба и глушитель', controls: [
      r('exhaust.length', 'Длина трубы', 0.3, 5.5, 0.05, 'м'),
      r('exhaust.diameter', 'Диаметр', 30, 120, 1, 'мм'),
      r('exhaust.feedback', 'Резонанс трубы', 0, 0.95, 0.01, ''),
      r('exhaust.damping', 'Демпфирование', 0, 1, 0.01, ''),
      r('exhaust.muffler', 'Глушитель', 0, 1, 0.01, ''),
      c('exhaust.straight', 'Прямоток (без глушителя)'),
      r('exhaust.resonatorFreq', 'Резонатор, частота', 40, 1200, 5, 'Гц'),
      r('exhaust.resonatorGain', 'Резонатор, усиление', -15, 12, 0.5, 'дБ'),
      r('exhaust.expansion', 'Резонатор-«банка» (2T)', 0, 1.5, 0.01, ''),
      r('exhaust.expansionPeak', 'Пик «банки» (t)', 0, 1, 0.01, ''),
    ] },
    { title: 'Ряды', controls: [
      r('exhaust.bankDelay', 'Задержка выхлопа ряда B', 0, 6, 0.05, 'мс'),
      r('exhaust.bankLength', 'Разница длины трубы ряда B', -40, 40, 1, '%'),
      r('exhaust.crossover', 'X-pipe (смешивание рядов)', 0, 1, 0.01, ''),
      r('exhaust.width', 'Стерео-ширина рядов', 0, 1, 0.01, ''),
    ] },
    { title: 'Дисторшн и EQ', controls: [
      r('dist.drive', 'Дисторшн (база)', 0.1, 10, 0.05, ''),
      r('dist.rpmDrive', '+ от оборотов', 0, 8, 0.05, ''),
      r('dist.loadDrive', '+ от нагрузки', 0, 8, 0.05, ''),
      r('dist.asym', 'Асимметрия (чётные гармоники)', 0, 0.8, 0.01, ''),
      s('dist.oversample', 'Оверсэмплинг', [[1, '1×'], [2, '2×'], [4, '4×']]),
      r('eq.freqLo', 'EQ частота на холостых', 200, 3000, 10, 'Гц'),
      r('eq.freqHi', 'EQ частота на красной', 500, 6000, 10, 'Гц'),
      r('eq.gainLo', 'EQ усиление на холостых', -6, 12, 0.5, 'дБ'),
      r('eq.gainHi', 'EQ усиление на красной', -6, 14, 0.5, 'дБ'),
      r('eq.q', 'EQ добротность', 0.2, 4, 0.05, ''),
      r('eq.loadLow', 'Низы под нагрузкой', 0, 12, 0.5, 'дБ'),
    ] },
    { title: 'Шум, визг, сброс', controls: [
      r('exhaust.noise', 'Шум выхлопа/воздуха', 0, 1.5, 0.01, ''),
      r('exhaust.noiseColor', 'Цвет шума', 200, 8000, 50, 'Гц'),
      r('exhaust.scream', 'Высокий визг', 0, 1.5, 0.01, ''),
      r('exhaust.screamStart', 'Визг с t =', 0.3, 0.98, 0.01, ''),
      r('exhaust.decelGain', 'Громкость на сбросе', -24, 0, 0.5, 'дБ'),
    ] },
    { title: 'Отстрелы (pops & bangs)', controls: [
      r('pops.crackle', 'Потрескивание на сбросе', 0, 1.5, 0.01, ''),
      r('pops.backfire', 'Шанс отстрелов при сбросе газа', 0, 1, 0.01, ''),
      r('pops.bangs', 'Макс. хлопков в серии', 1, 10, 1, ''),
      r('pops.bangLevel', 'Громкость хлопков', 0, 1.5, 0.01, ''),
      r('pops.tone', 'Тон треска', 400, 6000, 50, 'Гц'),
      r('pops.onShift', 'Шанс хлопка на переключении', 0, 1, 0.01, ''),
      r('pops.limiter', 'Хлопки на отсечке', 0, 1, 0.01, ''),
      c('pops.antilag', 'Антилаг (ALS)'),
      r('pops.antilagRate', 'Частота антилага', 1, 25, 0.5, 'Гц'),
    ] },
  ] },
  { id: 'boost', title: 'Впуск и наддув', groups: [
    { title: 'Впуск', controls: [
      r('intake.level', 'Громкость впуска', 0, 1.5, 0.01, ''),
      r('intake.tone', 'Тон воздухозаборника', 200, 4000, 10, 'Гц'),
      r('intake.q', 'Резонанс', 0.3, 6, 0.05, ''),
      r('intake.track', 'Тон следует за оборотами', 0, 1.5, 0.01, ''),
      r('intake.honk', 'Индукционный гул', 0, 1.5, 0.01, ''),
    ] },
    { title: 'Турбина', controls: [
      c('turbo.enabled', 'Турбина'),
      c('turbo.twin', 'Твин-турбо'),
      r('turbo.level', 'Громкость', 0, 1.5, 0.01, ''),
      r('turbo.spoolRPM', 'Обороты раскрутки', 1000, 9000, 50, 'об/мин'),
      r('turbo.lag', 'Турбояма (инерция)', 0.1, 3, 0.05, 'с'),
      r('turbo.whistleMin', 'Свист: мин. частота', 400, 6000, 50, 'Гц'),
      r('turbo.whistleMax', 'Свист: макс. частота', 1000, 14000, 50, 'Гц'),
      r('turbo.whoosh', 'Шум воздуха', 0, 1.5, 0.01, ''),
      s('turbo.bov', 'Сброс давления', [['bov', 'Blow-off (пшш)'], ['flutter', 'Флаттер (стутуту)'], ['none', 'Нет']]),
      r('turbo.bovLevel', 'Громкость blow-off', 0, 1.5, 0.01, ''),
      r('turbo.bovTone', 'Тон blow-off', 500, 6000, 50, 'Гц'),
    ] },
    { title: 'Нагнетатель', controls: [
      c('sc.enabled', 'Нагнетатель'),
      s('sc.type', 'Тип', [['roots', 'Roots'], ['twinscrew', 'Twin-screw'], ['centrifugal', 'Центробежный']]),
      r('sc.level', 'Громкость визга', 0, 1.5, 0.01, ''),
      r('sc.ratio', 'Частота визга, Гц на об/с', 5, 120, 0.5, ''),
    ] },
  ] },
  { id: 'trans', title: 'Трансмиссия', groups: [
    { title: 'КПП', controls: [
      r('trans.whine', 'Вой шестерён', 0, 1.5, 0.01, ''),
      r('trans.teeth', 'Зубьев (частота воя)', 5, 60, 1, ''),
      c('trans.straightCut', 'Прямозубая (кулачковая) КПП'),
      tx('trans.ratios', 'Передаточные числа', 'через запятую, 1-я … последняя'),
      r('trans.final', 'Главная пара', 2, 5.5, 0.01, ''),
      r('trans.shiftTime', 'Время переключения', 30, 600, 5, 'мс'),
      r('trans.shiftAt', 'Авто-переключение на (доля красной)', 0.6, 1.05, 0.01, ''),
      r('trans.clunk', 'Стук переключения', 0, 1.5, 0.01, ''),
    ] },
  ] },
  { id: 'mix', title: 'Микс', groups: [
    { title: 'Камера и пространство', controls: [
      s('mix.camera', 'Позиция камеры', [['exterior', 'Снаружи'], ['interior', 'Салон'], ['exhaust', 'У выхлопа'], ['engine', 'Подкапотное']]),
      r('mix.reverb', 'Реверберация', 0, 1, 0.01, ''),
      r('mix.master', 'Мастер', -24, 6, 0.5, 'дБ'),
    ] },
  ] },
];

export function presetParams(id) {
  const p = PRESETS[id];
  return { ...DEFAULTS, ...(p ? p.params : {}) };
}
