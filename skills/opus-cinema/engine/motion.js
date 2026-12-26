// Pure motion maths. Everything here is a function of time: no state, no clocks, no Math.random.
// Works in the browser and in Node, so films, scores and tests share it.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const inv = (a, b, x) => (b === a ? (x >= b ? 1 : 0) : clamp((x - a) / (b - a)));
export const remap = (x, a, b, c, d, ease = (k) => k) => lerp(c, d, ease(inv(a, b, x)));
export const mix = (a, b, k) =>
  Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : typeof a === 'string' ? mixColor(a, b, k) : lerp(a, b, k);

// ---------------------------------------------------------------- easing
export function bezier(x1, y1, x2, y2) {
  const f = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0,
      hi = 1,
      s = x;
    for (let i = 0; i < 24; i++) {
      const v = f(x1, x2, s);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return f(y1, y2, s);
  };
}

// Named by what they feel like, because that is how you choose one.
const EASE = {
  linear: (x) => clamp(x),
  arrive: bezier(0.16, 1, 0.3, 1), // fast in, long settle: the default for things entering
  leave: bezier(0.7, 0, 0.84, 0), // slow start, gone quickly: the default for exits
  glide: bezier(0.65, 0, 0.35, 1), // symmetrical: moves between two resting places
  dolly: bezier(0.45, 0.05, 0.25, 1), // a heavy camera easing off its mark and settling
  snap: bezier(0.9, 0, 0.1, 1), // almost a cut: whip moves, slams
  soft: bezier(0.33, 0, 0.2, 1), // UI scale, small distances
  creep: (x) => 0.5 - Math.cos(Math.PI * clamp(x)) / 2, // barely perceptible pushes
  overshoot: bezier(0.34, 1.56, 0.64, 1),
  anticipate: bezier(0.36, -0.4, 0.4, 1),
  steps: (n) => (x) => Math.floor(clamp(x) * n) / n,
};
/** A misspelt easing would quietly become the default one, so it is an error. */
export const ease = new Proxy(EASE, {
  get(all, name) {
    if (typeof name === 'string' && !(name in all) && name !== 'then' && name !== 'toJSON')
      throw new Error(`No easing "${name}". Have: ${Object.keys(all).join(' ')}`);
    return all[name];
  },
});

/** Closed-form damped spring, 0 → 1. `t` seconds since release, `freq` Hz, `damp` 1 = no overshoot. */
export function spring(t, { freq = 2.2, damp = 0.8, velocity = 0 } = {}) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq,
    z = damp;
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w - velocity) / wd) * Math.sin(wd * t));
  }
  if (z === 1) return 1 - Math.exp(-w * t) * (1 + (w - velocity) * t);
  const r = w * Math.sqrt(z * z - 1),
    a = -z * w + r,
    b = -z * w - r;
  const A = (velocity + b) / (a - b);
  return 1 + A * Math.exp(a * t) - (1 + A) * Math.exp(b * t);
}

/** One move: value at t while going a → b between t0 and t1. Holds outside the range. */
export const tween = (t, t0, t1, a, b, e = ease.arrive) => mix(a, b, e(inv(t0, t1, t)));

/** Keyframes: track(t, [[0, 0], [1.2, 100, ease.dolly], [3, 80]]). The easing on a key shapes the move INTO it. */
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e = ease.glide] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return mix(v0, v1, e(inv(t0, t1, t)));
    }
  }
  return keys[keys.length - 1][1];
}

/** Smooth path through points (Catmull-Rom), so cameras do not kink at waypoints. k in 0..1 */
export function path(points, k) {
  const n = points.length - 1,
    x = clamp(k) * n,
    i = Math.min(n - 1, Math.floor(x)),
    u = x - i;
  const P = (j) => points[clamp(j, 0, n)];
  return points[0].map((_, d) => {
    const [a, b, c, e] = [P(i - 1)[d], P(i)[d], P(i + 1)[d], P(i + 2)[d]];
    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u ** 3);
  });
}

/** In, hold, out in one number (0..1..0). */
export const envelope = (t, start, end, inDur = 0.5, outDur = 0.35, eIn = ease.arrive, eOut = ease.leave) =>
  eIn(inv(start, start + inDur, t)) * (1 - eOut(inv(end - outDur, end, t)));

/** Start offset of item i of n. `from`: 'start' | 'end' | 'center' | 'edges' | 'random' */
export function stagger(i, n, each = 0.05, from = 'start', seed = 1) {
  const mid = (n - 1) / 2;
  if (from === 'end') return (n - 1 - i) * each;
  if (from === 'center') return Math.abs(i - mid) * each;
  if (from === 'edges') return (mid - Math.abs(i - mid)) * each;
  if (from === 'random') return hash(i + 1, seed) * n * each;
  return i * each;
}

/** Hold drawings on twos (or threes) for a hand-made feel while the camera stays smooth. */
export const onTwos = (t, fps = 24, n = 2) => (Math.floor((t * fps) / n + 1e-6) * n) / fps;

// ---------------------------------------------------------------- deterministic randomness
export function hash(n, seed = 0) {
  let h = Math.imul((n * 374761393) ^ (seed * 668265263) ^ 0x5bf03635, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return next;
}
/** Smooth 1D noise in -1..1 */
export function noise(x, seed = 0) {
  const i = Math.floor(x),
    f = x - i,
    u = f * f * f * (f * (f * 6 - 15) + 10);
  return lerp(hash(i, seed), hash(i + 1, seed), u) * 2 - 1;
}
export const fbm = (x, seed = 0, oct = 4) => {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x * 2 ** i, seed + i * 17);
    n += a;
    a *= 0.5;
  }
  return s / n;
};
/** Operator breathing: slow sway, a little tremor, no jitter. Metres/degrees scale is up to the caller. */
export const handheld = (t, amount = 1, seed = 7) => ({
  x: amount * (0.8 * fbm(t * 0.45, seed) + 0.1 * noise(t * 3.1, seed + 1)),
  y: amount * (0.7 * fbm(t * 0.5, seed + 2) + 0.12 * noise(t * 3.4, seed + 3)),
  roll: amount * 0.5 * fbm(t * 0.3, seed + 4),
});
/** Impact shake that dies away. */
export const shake = (t, at, amount = 1, decay = 7, seed = 3) => {
  const d = t - at;
  if (d < 0) return { x: 0, y: 0, roll: 0 };
  const k = amount * Math.exp(-decay * d);
  return { x: k * noise(d * 28, seed), y: k * noise(d * 31, seed + 1), roll: k * 0.4 * noise(d * 22, seed + 2) };
};

// ---------------------------------------------------------------- colour (OKLab mixing: no muddy midpoints)
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
export function hex(c) {
  let h = c.replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}
export const toHex = (rgb) =>
  '#' +
  rgb
    .map((v) =>
      Math.round(clamp(v) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export function oklab(rgb) {
  const [r, g, b] = rgb.map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function unlab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => clamp(toGam(Math.max(0, v))));
}
export const mixColor = (a, b, k) => toHex(unlab(mix(oklab(hex(a)), oklab(hex(b)), k)));
export const luminance = (rgb) => {
  const [r, g, b] = rgb.map(toLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** Blackbody colour as linear RGB, normalised so the brightest channel is 1. */
export function kelvin(K) {
  const t = K / 100;
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = [r, g, b].map((v) => toLin(clamp(v / 255)));
  const m = Math.max(...c);
  return c.map((v) => v / m);
}

// ---------------------------------------------------------------- time
export const SIZES = {
  '9:16': [1080, 1920],
  '16:9': [1920, 1080],
  '1:1': [1080, 1080],
  '4:5': [1080, 1350],
  '2.39:1': [1920, 804],
};

/** Lay shots end to end. `overlap` starts a shot that many seconds before the previous one ends; `at` pins it. */
export function layout(shots) {
  let clock = 0;
  return shots.map((s, i) => {
    const start = +(s.at ?? clock - (s.overlap ?? 0)).toFixed(6);
    if (!(s.dur > 0)) throw new Error(`Shot "${s.id ?? i}" needs a positive dur (seconds)`);
    clock = +(start + s.dur).toFixed(6);
    return { ...s, id: s.id ?? `shot${i + 1}`, start, end: clock };
  });
}
