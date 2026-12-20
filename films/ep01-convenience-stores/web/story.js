// EP01: 24/7 Convenience Stores (3m 21.19s, 6036 frames @ 30 fps)
// Timed to exact acoustic alignments in work/phrases.json (Taglish script).
import { M, clamp, lerp, ramp, camFromKeys, idle, blinkAt, walk, q } from './motion.js';

export const FPS = 30, TOTAL = 6036, STORE_Y = 0.12;

export const SHOTS = [
  { id: 's01_hook_mcu',           a: 0,    b: 198,  light: 'night' },
  { id: 's02_supermarket_whip',   a: 199,  b: 409,  light: 'night' },
  { id: 's03_price_items',        a: 410,  b: 695,  light: 'warmStore' },
  { id: 's04_multiplying',        a: 696,  b: 845,  light: 'night' },
  { id: 's05_5000_branches',      a: 846,  b: 995,  light: 'night' },
  { id: 's06_pivot_sting',        a: 996,  b: 1191, light: 'night' },
  { id: 's07_time_comfort',       a: 1192, b: 1462, light: 'warmStore' },
  { id: 's08_2am_tired',          a: 1463, b: 1650, light: 'night' },
  { id: 's09_long_queue',         a: 1651, b: 1879, light: 'night' },
  { id: 's10_corner_locations',   a: 1880, b: 2267, light: 'goldenStore' },
  { id: 's11_30_seconds',         a: 2268, b: 2510, light: 'warmStore' },
  { id: 's12_not_groceries',      a: 2511, b: 2867, light: 'warmStore' },
  { id: 's13_nacs_bars',          a: 2868, b: 3301, light: 'goldenStore' },
  { id: 's14_hotdog_siopao_kape', a: 3302, b: 3634, light: 'goldenStore' },
  { id: 's15_cold_drinks_40',     a: 3635, b: 3764, light: 'warmStore' },
  { id: 's16_meal_combo_cash',    a: 3765, b: 3949, light: 'goldenStore' },
  { id: 's17_traffic_magnet',     a: 3950, b: 4357, light: 'warmStore' },
  { id: 's18_planned_path',       a: 4358, b: 4650, light: 'warmStore' },
  { id: 's19_kahera_impulse',     a: 4651, b: 4990, light: 'goldenStore' },
  { id: 's20_one_becomes_three',  a: 4991, b: 5147, light: 'night' },
  { id: 's21_recap_contrast',     a: 5148, b: 5655, light: 'night' },
  { id: 's22_time_value',         a: 5656, b: 5859, light: 'goldenStore' },
  { id: 's23_cta_question',       a: 5860, b: 5974, light: 'night' },
  { id: 's24_outro_crane',        a: 5975, b: 6035, light: 'night' },
];

export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

// ---------- lighting presets (bright enough that night NEVER triggers blackdetect) ----------
export const LIGHTS = {
  night: {
    az: 118, el: 38, sky: '#6f8fd1', ground: '#4a4358', hemi: 1.25,
    sun: '#ffdca8', sunI: 2.0, fog: '#243a6b', fogNear: 26, fogFar: 130,
    skyTop: '#13244a', skyHor: '#355494', sat: 1.14, gain: '#f5f2ff', lift: '#080b14',
    vig: 0.22, shadowExt: 16, storeGlow: 2.5,
  },
  warmStore: {
    az: 125, el: 56, sky: '#dce9fa', ground: '#b5a892', hemi: 1.38,
    sun: '#fff5e6', sunI: 2.3, fog: '#d7e5f7', fogNear: 38, fogFar: 180,
    skyTop: '#4c88d6', skyHor: '#d2e4f8', sat: 1.10, gain: '#fffaf2', lift: '#040406',
    vig: 0.16, shadowExt: 14, storeGlow: 2.0,
  },
  goldenStore: {
    az: 35, el: 22, sky: '#d8c9ee', ground: '#9c7d63', hemi: 1.28,
    sun: '#ffc987', sunI: 2.6, fog: '#eac6a3', fogNear: 34, fogFar: 160,
    skyTop: '#5664a8', skyHor: '#f8be86', sunDisc: '#fff2cc', sunSize: 0.004,
    sat: 1.16, gain: '#fff4e4', lift: '#060404', vig: 0.20, shadowExt: 18, storeGlow: 2.3,
  },
};

export const lightFor = (S) => ({ ...LIGHTS[S.light] });

// ---------- cameras ----------
const CAMS = {
  s01_hook_mcu: [
    { f: 0,   pos: [0.1, 1.56, 7.0],  look: [0.05, 1.48, 3.0], fov: 39 },
    { f: 110, pos: [0.18, 1.62, 7.5], look: [0.05, 1.56, 2.9], fov: 41 },
    { f: 198, pos: [-0.1, 1.75, 8.2], look: [0.05, 1.58, 2.8], fov: 44 },
  ],
  s02_supermarket_whip: [
    { f: 199, pos: [3.2, 2.2, 6.2],   look: [12.0, 3.6, 14.5], fov: 48, ease: 'easeOut' },
    { f: 280, pos: [4.2, 2.3, 6.6],   look: [12.0, 3.7, 14.5], fov: 46 },
    { f: 315, pos: [-0.1, 1.62, 7.2], look: [0.0, 1.42, 3.0],  fov: 41, ease: 'smooth' },
    { f: 409, pos: [-0.05, 1.58, 6.8], look: [0.0, 1.40, 3.0], fov: 39 },
  ],
  s03_price_items: [
    { f: 410, pos: [0.0, 1.68, 2.6],  look: [-0.6, 1.38, -3.0], fov: 46 },
    { f: 525, pos: [-0.6, 1.78, 0.2], look: [-3.1, 1.50, -2.3], fov: 46 },
    { f: 620, pos: [0.4, 1.78, -1.2], look: [2.6, 1.34, -3.8],  fov: 45 },
    { f: 695, pos: [0.1, 1.72, -0.8], look: [-0.8, 1.38, -3.4], fov: 44 },
  ],
  s04_multiplying: [
    { f: 696, pos: [0.0, 3.0, 12.2],  look: [0.0, 2.3, 1.8],  fov: 50 },
    { f: 845, pos: [-0.6, 7.2, 16.0], look: [0.0, 2.2, 1.2],  fov: 60, ease: 'easeOut' },
  ],
  s05_5000_branches: [
    { f: 846, pos: [0.1, 1.88, 9.2],  look: [0.08, 1.98, 2.6], fov: 45 },
    { f: 995, pos: [0.08, 1.92, 8.5], look: [0.08, 2.02, 2.6], fov: 43 },
  ],
  s06_pivot_sting: [
    { f: 996,  pos: [0.0, 1.60, 7.2],  look: [0.0, 1.44, 2.9], fov: 39, roll: 0 },
    { f: 1030, pos: [0.12, 1.58, 6.2], look: [0.0, 1.42, 2.9], fov: 36, roll: -3.0, ease: 'easeOut' },
    { f: 1191, pos: [0.08, 1.56, 5.7], look: [0.0, 1.42, 2.9], fov: 34, roll: -1.8 },
  ],
  s07_time_comfort: [
    { f: 1192, pos: [0.0, 1.72, 5.8],  look: [0.0, 1.70, 0.9], fov: 45 },
    { f: 1462, pos: [-0.1, 1.75, 5.2], look: [0.0, 1.76, 0.8], fov: 43 },
  ],
  s08_2am_tired: [
    { f: 1463, pos: [-4.4, 1.62, 7.4], look: [-3.2, 1.38, 3.2], fov: 43 },
    { f: 1650, pos: [-1.4, 1.60, 7.2], look: [-0.8, 1.38, 3.2], fov: 41 },
  ],
  s09_long_queue: [
    { f: 1651, pos: [8.2, 2.0, 6.8],   look: [11.6, 1.88, 13.6], fov: 48 },
    { f: 1785, pos: [9.0, 2.05, 7.2],  look: [11.6, 1.95, 13.6], fov: 46 },
    { f: 1879, pos: [8.4, 1.88, 7.0],  look: [10.8, 1.62, 12.8], fov: 46 },
  ],
  s10_corner_locations: [
    { f: 1880, pos: [-2.8, 5.4, 3.2],  look: [-8.5, 3.2, 14.5], fov: 54 },
    { f: 2050, pos: [-1.2, 5.0, 4.6],  look: [-8.2, 3.0, 14.2], fov: 54 },
    { f: 2145, pos: [1.0, 4.8, 8.6],   look: [-6.2, 2.5, 6.2],  fov: 52, ease: 'smooth' },
    { f: 2267, pos: [2.6, 4.6, 11.4],  look: [-0.2, 2.1, 2.4],  fov: 50 },
  ],
  s11_30_seconds: [
    { f: 2268, pos: [0.0, 1.72, -1.6], look: [-0.3, 1.66, -7.4], fov: 46 },
    { f: 2420, pos: [-0.1, 1.76, -2.5], look: [-0.35, 1.74, -7.2], fov: 44 },
    { f: 2510, pos: [-0.15, 1.78, -2.9], look: [-0.35, 1.76, -7.0], fov: 42 },
  ],
  s12_not_groceries: [
    { f: 2511, pos: [0.3, 1.68, 0.2],  look: [1.4, 1.40, -3.8],  fov: 46 },
    { f: 2710, pos: [0.2, 1.66, 0.1],  look: [0.6, 1.42, -3.6],  fov: 44 },
    { f: 2867, pos: [-0.2, 1.68, -0.2], look: [-1.8, 1.44, -3.0], fov: 43 },
  ],
  s13_nacs_bars: [
    { f: 2868, pos: [-0.6, 2.0, 1.6],  look: [-1.35, 1.68, -4.6], fov: 46 },
    { f: 3120, pos: [-0.6, 2.08, 1.4], look: [-1.35, 1.78, -4.6], fov: 44 },
    { f: 3301, pos: [-0.6, 2.15, 1.2], look: [-1.35, 1.88, -4.6], fov: 43, roll: 1.0 },
  ],
  s14_hotdog_siopao_kape: [
    { f: 3302, pos: [-0.2, 1.98, -4.0], look: [-3.55, 1.55, -3.1], fov: 46 },
    { f: 3425, pos: [-0.1, 2.02, -2.1], look: [-3.55, 1.75, -2.1], fov: 48 },
    { f: 3530, pos: [-0.1, 1.98, -0.8], look: [-3.50, 1.66, -1.5], fov: 48 },
    { f: 3634, pos: [0.0, 2.08, 0.2],   look: [-3.2, 1.88, -2.3],  fov: 48 },
  ],
  s15_cold_drinks_40: [
    { f: 3635, pos: [0.2, 1.82, -2.6], look: [-0.35, 1.78, -7.8], fov: 46 },
    { f: 3764, pos: [0.1, 1.85, -3.1], look: [-0.35, 1.84, -7.6], fov: 44 },
  ],
  s16_meal_combo_cash: [
    { f: 3765, pos: [0.0, 1.76, -3.8], look: [1.85, 1.38, -0.1], fov: 46 },
    { f: 3949, pos: [0.15, 1.74, -3.3], look: [1.9, 1.40, 0.0], fov: 43 },
  ],
  s17_traffic_magnet: [
    { f: 3950, pos: [-0.2, 1.68, 6.2], look: [-1.2, 1.38, 1.2], fov: 48 },
    { f: 4160, pos: [-0.25, 1.66, 5.2], look: [-1.2, 1.38, 1.0], fov: 46 },
    { f: 4357, pos: [-0.2, 1.66, 4.6], look: [-1.2, 1.38, 0.9], fov: 44 },
  ],
  s18_planned_path: [
    { f: 4358, pos: [0.0, 8.8, 3.4],  look: [-0.2, 0.3, -3.4], fov: 50 },
    { f: 4510, pos: [-0.6, 8.6, 2.2], look: [-0.8, 0.3, -4.0], fov: 48 },
    { f: 4650, pos: [0.8, 8.4, 2.6],  look: [0.2, 0.3, -3.2],  fov: 48 },
  ],
  s19_kahera_impulse: [
    { f: 4651, pos: [0.3, 1.82, -3.9], look: [1.95, 1.25, -0.45], fov: 45 },
    { f: 4820, pos: [0.45, 1.78, -3.5], look: [1.95, 1.35, -0.42], fov: 44 },
    { f: 4990, pos: [0.55, 1.82, -3.4], look: [1.95, 1.52, -0.40], fov: 44 },
  ],
  s20_one_becomes_three: [
    { f: 4991, pos: [0.08, 1.56, 6.8], look: [0.0, 1.38, 2.9], fov: 39 },
    { f: 5147, pos: [-0.08, 1.58, 7.2], look: [0.0, 1.38, 3.0], fov: 41 },
  ],
  s21_recap_contrast: [
    { f: 5148, pos: [-1.0, 2.6, 7.6],  look: [4.2, 2.6, 7.5],   fov: 52 },
    { f: 5400, pos: [2.8, 2.6, 6.2],   look: [11.6, 3.4, 14.5], fov: 50 },
    { f: 5655, pos: [-0.2, 2.0, 8.6],  look: [0.0, 1.8, 2.5],   fov: 46 },
  ],
  s22_time_value: [
    { f: 5656, pos: [0.05, 1.68, 6.6], look: [0.08, 1.66, 2.2], fov: 42 },
    { f: 5859, pos: [0.0, 1.66, 6.0],  look: [0.08, 1.68, 2.1], fov: 40 },
  ],
  s23_cta_question: [
    { f: 5860, pos: [0.0, 1.58, 7.2],  look: [0.0, 1.40, 3.0], fov: 42 },
    { f: 5974, pos: [0.08, 1.58, 6.7], look: [0.0, 1.40, 3.0], fov: 40 },
  ],
  s24_outro_crane: [
    { f: 5975, pos: [0.08, 1.58, 6.7], look: [0.0, 1.40, 3.0], fov: 40 },
    { f: 6035, pos: [-0.4, 5.2, 16.5], look: [0.0, 2.4, 2.0],  fov: 52, ease: 'smooth' },
  ],
};

const KICKS = [
  { f: 125, a: 0.015 },
  { f: 996, a: 0.032 },
  { f: 3150, a: 0.022 },
  { f: 3435, a: 0.016 },
  { f: 3885, a: 0.018 },
  { f: 4850, a: 0.018 },
];

export const camAt = (f) => {
  const S = shotAt(f);
  const c = camFromKeys(CAMS[S.id], f, { creep: 0.0005, kicks: KICKS });
  // Crisp white flash transitions on major Act / interior-exterior jumps
  const flashes = [410, 1192, 2511, 3950];
  let fl = 0;
  for (const tf of flashes) {
    if (f >= tf && f < tf + 6) fl = Math.max(fl, (1 - (f - tf) / 6) * 0.72);
  }
  c.flash = fl;
  c.shadowAt = c.look.map((v, i) => (i === 1 ? 0.5 : clamp(v, -6, 6)));
  return c;
};

// ---------- lens (DOF: soft blur on close-ups/mediums, sharp on wides) ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 's01_hook_mcu':
    case 's06_pivot_sting':
    case 's20_one_becomes_three':
    case 's22_time_value':
    case 's23_cta_question':
      return { focus: dist(C.pos, C.look), cinf: 6.5, near: 0.8 };
    case 's14_hotdog_siopao_kape':
    case 's19_kahera_impulse':
      return { focus: dist(C.pos, C.look), cinf: 5.5, near: 0.8 };
    case 's04_multiplying':
    case 's10_corner_locations':
    case 's18_planned_path':
    case 's21_recap_contrast':
    case 's24_outro_crane':
      return { focus: dist(C.pos, C.look), cinf: 0, near: 1 };
    default:
      return { focus: dist(C.pos, C.look), cinf: 3.5, near: 0.9 };
  }
};

// ---------- world state (all animated 3D props driven deterministically by frame f) ----------
export const worldAt = (f) => {
  const S = shotAt(f);
  const pop = (a, b, end) => {
    if (f < a || f > end) return 0;
    const enter = M.back(ramp(f, a, b), 1.6);
    const exit = f > end - 10 ? 1 - M.smooth(ramp(f, end - 10, end)) : 1;
    return clamp(enter * exit, 0, 1.25);
  };
  const beacons = [0, 1, 2, 3, 4, 5].map((i) =>
    S.id === 's04_multiplying' ? M.back(ramp(f, 712 + i * 16, 738 + i * 16), 1.4) :
    (S.id === 's05_5000_branches' || S.id === 's24_outro_crane') ? 1 : 0
  );
  const bars = S.id === 's13_nacs_bars' ? 1 : 0;
  return {
    beacons,
    b10: pop(115, 134, 198) || pop(455, 474, 550),
    b10Pos: S.id === 's03_price_items' ? [-2.7, 2.38, -2.5] : [0.1, 2.48, 3.0],
    b5000: pop(872, 898, 995),
    b5000Pos: [0.05, 2.55, 2.9],
    clock: pop(1310, 1335, 1462) || pop(1465, 1488, 1560) || pop(5680, 5708, 5859),
    clockPos: S.id === 's08_2am_tired' ? [-2.4, 2.48, 3.1] : (S.id === 's22_time_value' ? [0.22, 2.45, 2.2] : [0.25, 2.45, 0.9]),
    b30: pop(2415, 2436, 2510),
    b30Pos: [-0.32, 2.48, -6.9],
    bars,
    bar285: bars ? M.easeOut(ramp(f, 2985, 3045)) : 0,
    bar390: bars ? M.easeOut(ramp(f, 3148, 3210)) : 0,
    b55: pop(3430, 3454, 3634),
    b55Pos: [-3.45, 2.58, camAt(f).look[2]],
    b40: pop(3655, 3678, 3764),
    b40Pos: [-0.35, 2.52, -7.2],
    bImp: pop(4845, 4870, 4990),
    bImpPos: [1.95, 2.18, -0.42],
    showPath: S.id === 's18_planned_path',
    pathLit: S.id === 's18_planned_path' ? Math.floor(ramp(f, 4390, 4630) * 6.5) : 0,
  };
};

// ---------- actors (2D cartoon cards) ----------
const R = (T, who, o, pos, extra = {}) => ({
  key: who + JSON.stringify(o),
  draw: (p) => T.romanFront(p, who, o),
  x: pos[0], y: pos[1], z: pos[2], ...extra,
});

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'night' ? '#eef1ff' : (S.light === 'goldenStore' ? '#fff4e4' : '#ffffff');
  const life = (seed) => {
    const id = idle(f, seed);
    return { bob: q(id.bob, 3), tilt: q(id.tilt, 1), headTilt: q(id.headTilt, 1), blink: blinkAt(f, seed) };
  };
  const host = (o, pos, extra = {}) => out.push(R(T, 'host', { seed: 5, ...life(5), ...o }, pos, { tint, ...extra }));
  const cust = (o, pos, extra = {}) => out.push(R(T, 'customer', { seed: 9, ...life(9), ...o }, pos, { tint, ...extra }));
  const clerk = (o, pos, extra = {}) => out.push(R(T, 'clerk', { seed: 13, ...life(13), ...o }, pos, { tint, ...extra }));

  switch (S.id) {
    case 's01_hook_mcu':
      cust({ R: 'hold', L: f > 80 ? 'hip' : 'hang', prop: 'water', expr: f > 120 ? 'shock' : 'squint', look: 0.2 }, [-0.28, 0, 3.1], { ground: 0 });
      if (f > 105) host({ L: 'point', expr: 'grin', look: -0.3 }, [0.55, 0, 3.35], { ground: 0 });
      break;
    case 's02_supermarket_whip':
      cust({ R: 'hold', prop: 'water', expr: 'neutral', look: 0.4 }, [-0.32, 0, 3.15], { ground: 0 });
      host({ L: 'point', expr: 'grin', facing: 1 }, [0.48, 0, 3.2], { ground: 0 });
      break;
    case 's03_price_items':
      cust({ L: 'cheek', expr: f > 540 ? 'shock' : 'squint', look: -0.4 }, [-1.6, STORE_Y, -2.5]);
      host({ R: 'point', expr: 'neutral', look: -0.3 }, [0.2, STORE_Y, -2.8]);
      break;
    case 's04_multiplying':
    case 's05_5000_branches':
      host({ R: S.id === 's05_5000_branches' ? 'up' : 'wave', expr: 'grin' }, [-0.35, 0, 3.2], { ground: 0 });
      cust({ expr: 'shock', L: 'cheek', R: 'cheek' }, [0.48, 0, 3.45], { ground: 0 });
      break;
    case 's06_pivot_sting':
      host({ L: f < 1090 ? 'temple' : 'hip', R: f >= 1090 ? 'point' : 'hang', expr: f < 1090 ? 'stern' : 'grin', swirl: q((f * 0.25) % 6.28, 1) }, [0.0, 0, 3.05], { ground: 0 });
      break;
    case 's07_time_comfort':
      host({ R: 'point', L: 'hip', expr: 'smile', look: 0.3 }, [-0.35, STORE_Y, 0.9]);
      break;
    case 's08_2am_tired': {
      const w = walk(f, 1463, 0.95, 0.72);
      const x = -3.8 + w.dist;
      cust({ step: q(w.phase, 2), expr: 'stubborn', tilt: 4, L: 'belly', R: 'hang', facing: 1 }, [x, 0, 3.25], { ground: 0 });
      break;
    }
    case 's09_long_queue': {
      // 5 bored shoppers in line outside Mega Supermarket
      const queue = [['shopperA', 10.6, 12.8], ['shopperB', 11.4, 13.0], ['shopperC', 12.2, 13.2], ['shopperA', 13.0, 13.4], ['shopperB', 13.8, 13.5]];
      queue.forEach(([who, qx, qz], i) => {
        out.push(R(T, who, { seed: 21 + i, ...life(21 + i), expr: i % 2 ? 'snore' : 'stubborn', L: 'cross', R: 'cross' }, [qx, 0, qz], { tint, ground: 0 }));
      });
      const shake = f > 1800 ? q(9 * Math.sin((f - 1800) * 0.55), 1) : 0;
      cust({ expr: 'nervous', headTilt: shake, L: 'cheek', R: 'cheek' }, [9.1, 0, 11.6], { ground: 0 });
      break;
    }
    case 's10_corner_locations':
      cust({ R: 'hold', prop: 'coffee', expr: 'smile' }, [-1.2, 0, 3.1], { ground: 0 });
      host({ L: 'wave', wv: q(f * 0.25, 1), expr: 'grin' }, [0.6, 0, 3.1], { ground: 0 });
      break;
    case 's11_30_seconds':
      cust({ R: 'reach', lift: q(clamp(ramp(f, 2340, 2390)), 2), prop: f > 2385 ? 'water' : undefined, expr: f > 2400 ? 'grin' : 'smile' }, [-0.45, STORE_Y, -6.95]);
      break;
    case 's12_not_groceries':
      host({ L: 'hip', R: 'point', headTilt: q(6 * Math.sin(f * 0.28), 1), expr: f > 2700 ? 'grin' : 'stubborn' }, [0.25, STORE_Y, -3.5]);
      break;
    case 's13_nacs_bars':
      host({ L: 'point', R: 'up', expr: f > 3150 ? 'shock' : 'grin' }, [0.35, STORE_Y, -4.1]);
      break;
    case 's14_hotdog_siopao_kape':
      clerk({ R: 'wave', wv: q(f * 0.2, 1), expr: 'smile' }, [-2.85, STORE_Y, -2.5]);
      break;
    case 's15_cold_drinks_40':
      host({ R: 'point', expr: 'smile', look: -0.3 }, [0.65, STORE_Y, -6.8]);
      break;
    case 's16_meal_combo_cash':
      cust({ R: 'hold', prop: 'coffee', expr: 'grin', facing: 1 }, [0.75, STORE_Y, -0.55]);
      clerk({ L: 'wave', expr: 'grin', facing: -1 }, [2.3, STORE_Y, 0.95]);
      break;
    case 's17_traffic_magnet': {
      const w = walk(f, 3960, 0.55, 0.72);
      const z = clamp(3.3 - w.dist * 0.65, 1.05, 3.3);
      cust({ step: z > 1.1 ? q(w.phase, 2) : 0, R: 'hold', prop: 'phone', expr: 'neutral', look: -0.3 }, [-0.75, z < 2.0 ? STORE_Y : 0, z]);
      break;
    }
    case 's18_planned_path': {
      // Customer walks the planned store path: entrance -> back chiller -> hot food -> kahera
      const t = ramp(f, 4370, 4640);
      const pts = [[0.0, 1.2], [-0.2, -3.2], [-0.6, -6.4], [-2.1, -5.0], [-2.0, -2.4], [0.85, -1.2]];
      const seg = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
      const lt = t * (pts.length - 1) - seg;
      const cx = lerp(pts[seg][0], pts[seg + 1][0], lt);
      const cz = lerp(pts[seg][1], pts[seg + 1][1], lt);
      cust({ step: q((f * 0.08) % 1, 2), R: t > 0.45 ? 'hold' : 'hang', prop: t > 0.45 ? 'coffee' : undefined, expr: 'smile' }, [cx, STORE_Y, cz]);
      break;
    }
    case 's19_kahera_impulse':
      cust({ R: 'reach', lift: q(clamp(ramp(f, 4740, 4820)) * 0.6, 2), expr: f > 4800 ? 'grin' : 'smile', facing: 1 }, [0.85, STORE_Y, -1.1]);
      clerk({ expr: 'grin', R: 'wave', wv: q(f * 0.18, 1) }, [2.35, STORE_Y, 0.95]);
      break;
    case 's20_one_becomes_three':
      cust({ R: 'hold', L: f > 5070 ? 'cheek' : 'hang', prop: 'bag3', expr: f > 5070 ? 'shock' : 'grin' }, [0.0, 0, 3.05], { ground: 0 });
      break;
    case 's21_recap_contrast':
      host({ L: 'up', R: 'point', expr: 'smile' }, [-0.55, 0, 3.2], { ground: 0 });
      break;
    case 's22_time_value':
      host({ L: 'hip', R: 'point', expr: 'smile' }, [-0.32, 0, 2.35], { ground: 0 });
      break;
    case 's23_cta_question':
    case 's24_outro_crane':
      host({ L: 'point', R: 'wave', wv: q(f * 0.22, 1), expr: 'grin' }, [-0.46, 0, 3.1], { ground: 0 });
      cust({ R: 'hold', prop: 'bag3', expr: 'grin', L: 'hip' }, [0.46, 0, 3.15], { ground: 0 });
      break;
  }
  return out;
};

// ---------- 2D FX cards ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });

export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  const cyc = (per) => q(((f % per) / per), 2);
  if (S.id === 's01_hook_mcu' && f >= 120 && f <= 190) {
    out.push(FX('sp1_' + cyc(24), (p) => T.fxSparkle(p, cyc(24)), [0.55, 2.4, 3.0], 0.9));
  }
  if (S.id === 's05_5000_branches') {
    out.push(FX('peso5_' + cyc(36), (p) => T.fxPeso(p, cyc(36)), [0.55, 2.1, 2.8], 0.9));
  }
  if (S.id === 's08_2am_tired' && f > 1545 && f < 1605) {
    out.push(FX('growl_' + cyc(18), (p) => T.fxGrowl(p, cyc(18)), [-2.2, 0.95, 3.3], 0.7));
  }
  if (S.id === 's09_long_queue') {
    out.push(FX('zzz_' + cyc(50), (p) => T.fxZ(p, cyc(50)), [11.4, 1.55, 13.0], 0.75));
  }
  if (S.id === 's11_30_seconds' && f >= 2410) {
    out.push(FX('sp30_' + cyc(24), (p) => T.fxSparkle(p, cyc(24), '#7dd3fc'), [-0.35, 2.5, -6.8], 0.95));
  }
  if (S.id === 's13_nacs_bars' && f >= 3150) {
    out.push(FX('sp39_' + cyc(26), (p) => T.fxSparkle(p, cyc(26)), [-0.75, 2.65, -4.4], 1.1));
  }
  if (S.id === 's14_hotdog_siopao_kape') {
    const t = cyc(42);
    out.push(FX('st1_' + t, (p) => T.fxSteam(p, t), [-3.6, 1.75, -2.05], 0.75));
    out.push(FX('st2_' + t, (p) => T.fxSteam(p, (t + 0.4) % 1), [-3.6, 1.55, -1.25], 0.55));
  }
  if (S.id === 's16_meal_combo_cash') {
    out.push(FX('peso16_' + cyc(32), (p) => T.fxPeso(p, cyc(32)), [2.15, 1.55, 0.0], 0.85));
  }
  if (S.id === 's19_kahera_impulse' && f >= 4845) {
    out.push(FX('peso19_' + cyc(32), (p) => T.fxPeso(p, cyc(32)), [2.68, 0.55, -0.35], 0.68));
  }
  if (S.id === 's23_cta_question') {
    out.push(FX('sp23_' + cyc(28), (p) => T.fxSparkle(p, cyc(28)), [0.46, 2.0, 3.2], 0.7));
  }
  return out;
};
