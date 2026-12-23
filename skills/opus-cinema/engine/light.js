// Lighting as a gaffer thinks of it: shaped sources with a direction, a size, a colour temperature and a level in stops.
// studio() paints them into an HDR sky dome. Glossy surfaces reflect the real shape of each source, and
// camera.js samples the same dome for soft, physically consistent light and shadow.
import { kelvin, hash, hex, lerp, clamp } from './motion.js';

const RAD = Math.PI / 180;
export const dir = (az, el) => [
  Math.sin(az * RAD) * Math.cos(el * RAD),
  Math.sin(el * RAD),
  Math.cos(az * RAD) * Math.cos(el * RAD),
];
const srgbLin = (c) => hex(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const tint = (l) => (l.color ? srgbLin(l.color) : kelvin(l.kelvin ?? 5600));

/**
 * studio(sources, { ambient, horizon, ground, size })
 *  source: { az, el, w, h, kelvin | color, stops, soft, round, roll }
 *   az  degrees around the subject: 0 = from camera, 90 = camera right, 180 = behind, -90 = camera left
 *   el  degrees above the subject: 0 = level, 90 = straight overhead, negative = from below
 *   w,h angular size in degrees. Bigger is softer. 6x60 is a strip, 60x60 a big softbox, 2x2 a bare bulb.
 *   stops  exposure relative to a key of 0. Fill at -2, rim at +1, and so on.
 *   soft   0 hard-edged panel .. 1 feathered falloff
 *  ambient: { top, bottom } colours, or { kelvin, stops } for an even dome
 */
export function studio(sources, { ambient = { color: '#ffffff', stops: -6 }, size = 512 } = {}) {
  const W = size,
    H = size / 2,
    data = new Float32Array(W * H * 4);
  const L = sources.map((s) => {
    const n = dir(s.az, s.el),
      up0 = Math.abs(n[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
    let r = norm(cross(up0, n)),
      u = cross(n, r);
    const c = Math.cos((s.roll ?? 0) * RAD),
      q = Math.sin((s.roll ?? 0) * RAD);
    [r, u] = [r.map((v, i) => v * c + u[i] * q), u.map((v, i) => v * c - r[i] * q)];
    const w = Math.tan((Math.min(s.w ?? 40, 170) * RAD) / 2),
      h = Math.tan((Math.min(s.h ?? s.w ?? 40, 170) * RAD) / 2);
    // Level is set by the light that reaches the subject, so resizing a source changes softness, not exposure.
    const solid = 4 * Math.atan((w * h) / Math.sqrt(1 + w * w + h * h)) * (s.round ? 0.785 : 1);
    return {
      n,
      r,
      u,
      w,
      h,
      soft: s.soft ?? 0.25,
      round: !!s.round,
      rgb: tint(s).map((v) => (v * 3.2 * 2 ** (s.stops ?? 0)) / solid),
    };
  });
  const flat = (a) => (a.color ? srgbLin(a.color) : kelvin(a.kelvin ?? 6500)).map((v) => v * 2 ** (a.stops ?? 0));
  const top = ambient.top ? srgbLin(ambient.top).map((v) => v * 2 ** (ambient.stops ?? 0)) : flat(ambient);
  const bot = ambient.bottom ? srgbLin(ambient.bottom).map((v) => v * 2 ** (ambient.stops ?? 0)) : top;
  for (let y = 0; y < H; y++) {
    const el = ((y + 0.5) / H) * Math.PI - Math.PI / 2,
      ce = Math.cos(el),
      se = Math.sin(el);
    for (let x = 0; x < W; x++) {
      const ph = ((x + 0.5) / W - 0.5) * 2 * Math.PI,
        d = [Math.cos(ph) * ce, se, Math.sin(ph) * ce]; // matches three.js equirect mapping
      const k = clamp(se * 0.5 + 0.5),
        o = (y * W + x) * 4;
      let R = lerp(bot[0], top[0], k),
        G = lerp(bot[1], top[1], k),
        B = lerp(bot[2], top[2], k);
      for (const s of L) {
        const z = d[0] * s.n[0] + d[1] * s.n[1] + d[2] * s.n[2];
        if (z <= 0.02) continue;
        const px = Math.abs((d[0] * s.r[0] + d[1] * s.r[1] + d[2] * s.r[2]) / z) / s.w,
          py = Math.abs((d[0] * s.u[0] + d[1] * s.u[1] + d[2] * s.u[2]) / z) / s.h;
        const e = s.round ? Math.hypot(px, py) : Math.max(px, py);
        if (e >= 1) continue;
        const f = s.soft <= 0 ? 1 : smooth((1 - e) / s.soft) * lerp(1, 1 - (0.5 * (px * px + py * py)) / 2, s.soft);
        R += s.rgb[0] * f;
        G += s.rgb[1] * f;
        B += s.rgb[2] * f;
      }
      data[o] = R;
      data[o + 1] = G;
      data[o + 2] = B;
      data[o + 3] = 1;
    }
  }
  return dome(data, W, H);
}
const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/** Wrap float RGBA equirect pixels (bottom row first) with an importance sampler. */
export function dome(data, W, H) {
  const rows = new Float64Array(H + 1),
    cols = new Float64Array(H * (W + 1));
  for (let y = 0; y < H; y++) {
    const s = Math.sin(((y + 0.5) / H) * Math.PI),
      c0 = y * (W + 1);
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      cols[c0 + x + 1] = cols[c0 + x] + (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) * s;
    }
    rows[y + 1] = rows[y] + cols[c0 + W];
  }
  const total = rows[H],
    find = (a, lo, hi, v) => {
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        a[m] <= v ? (lo = m) : (hi = m);
      }
      return lo;
    };
  return {
    data,
    width: W,
    height: H,
    /** direction and radiance / pdf for two numbers in 0..1 */
    sample(u, v) {
      const y = find(rows, 0, H, u * total),
        c0 = y * (W + 1),
        rt = cols[c0 + W];
      const x = find(cols, c0, c0 + W, cols[c0] + v * rt) - c0,
        o = (y * W + x) * 4;
      const fy = (u * total - rows[y]) / Math.max(rt, 1e-12),
        el = ((y + clamp(fy)) / H) * Math.PI - Math.PI / 2,
        ph = ((x + 0.5) / W - 0.5) * 2 * Math.PI,
        ce = Math.cos(el);
      const lum = 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2] || 1e-9;
      const scale = (total / lum) * ((2 * Math.PI) / W) * (Math.PI / H); // radiance / pdf over solid angle
      return {
        dir: [Math.cos(ph) * ce, Math.sin(el), Math.sin(ph) * ce],
        rgb: [data[o] * scale, data[o + 1] * scale, data[o + 2] * scale],
      };
    },
  };
}

/** Two domes with a slider: set mix.h from 0 (first) to 1 (second) inside shoot, and the light changes while the shutter is open. Reflections stay those of the first. */
export function blend(a, b, h = 0) {
  const mix = {
    ...a,
    h,
    sample(u, v) {
      const k = clamp(mix.h);
      return v < 1 - k ? a.sample(u, v / Math.max(1e-6, 1 - k)) : b.sample(u, (v - 1 + k) / Math.max(1e-6, k));
    },
  };
  return mix;
}

// Named setups. Each is a starting plot: change sizes, levels and colour to suit the subject.
export const setups = {
  // Soft key 45° up and to the side, big weak fill, thin rim. Neutral, flattering, slightly boring.
  beauty: () =>
    studio(
      [
        { az: -40, el: 40, w: 70, h: 70, stops: 0, soft: 0.6 },
        { az: 60, el: 10, w: 90, h: 80, stops: -2.2, soft: 1 },
        { az: 160, el: 35, w: 12, h: 60, stops: 0.3 },
      ],
      { ambient: { color: '#ffffff', stops: -5 } },
    ),
  // Two strips from behind, almost no front light: edges carry the shape. For glass, black objects, reveals.
  edge: () =>
    studio(
      [
        { az: 128, el: 12, w: 10, h: 110, stops: 1.2, soft: 0.35 },
        { az: -132, el: 12, w: 10, h: 110, stops: 0.8, soft: 0.35 },
        { az: 0, el: 80, w: 60, h: 30, stops: -2.5, soft: 0.8 },
      ],
      { ambient: { color: '#8fa3c8', stops: -8 } },
    ),
  // One overhead bank, slightly behind the subject. Food, cars, watches, table-top.
  tabletop: () =>
    studio(
      [
        { az: 180, el: 68, w: 110, h: 60, stops: 0.6, soft: 0.7 },
        { az: -35, el: 25, w: 40, h: 60, stops: -1.6, soft: 0.8 },
      ],
      { ambient: { color: '#ffffff', stops: -5 } },
    ),
  // Low warm sun with a cool sky opposite. The contrast is colour, not only level.
  golden: () =>
    studio(
      [
        { az: 118, el: 14, w: 5, h: 5, round: true, kelvin: 3000, stops: 1.4, soft: 0.5 },
        { az: 118, el: 14, w: 60, h: 40, kelvin: 3400, stops: -1.6, soft: 1 },
      ],
      { ambient: { top: '#5f86c8', bottom: '#5a4636', stops: -2.4 } },
    ),
  // Hard single source from high side. Drama, texture, long shadows.
  noir: () =>
    studio(
      [
        { az: -72, el: 42, w: 5, h: 5, round: true, kelvin: 4800, stops: 0.8, soft: 0.2 },
        { az: 150, el: 20, w: 8, h: 70, kelvin: 7500, stops: -1.2 },
      ],
      { ambient: { color: '#5d6f96', stops: -8 } },
    ),
  // Two saturated sources fighting. Keep one of them two stops down or it turns to mud.
  neon: () =>
    studio(
      [
        { az: -95, el: 8, w: 20, h: 110, color: '#ff2d78', stops: 0.6, soft: 0.5 },
        { az: 105, el: 18, w: 26, h: 90, color: '#2f6bff', stops: 0.2, soft: 0.5 },
        { az: 180, el: 60, w: 60, h: 20, color: '#8a5cff', stops: -1.5, soft: 0.8 },
      ],
      { ambient: { color: '#1a1430', stops: -4 } },
    ),
  // Even overcast dome with a gentle top bias. Honest, catalogue, explainers.
  overcast: () =>
    studio([{ az: 0, el: 88, w: 150, h: 150, stops: -0.4, soft: 1 }], {
      ambient: { top: '#dfe8f5', bottom: '#8f8a82', stops: -1.2 },
    }),
};

/** Low-discrepancy numbers for sampling: same set on every frame, so there is no flicker. */
export const halton = (i, b) => {
  let f = 1,
    r = 0;
  for (let n = i + 1; n > 0; n = Math.floor(n / b)) {
    f /= b;
    r += f * (n % b);
  }
  return r;
};
export const shuffled = (n, seed) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(hash(i, seed) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
