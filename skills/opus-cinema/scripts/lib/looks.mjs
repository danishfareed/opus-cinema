// The colour lab. A look is a small recipe; it becomes a 3D LUT plus halation, grain and vignette in ffmpeg,
// so stills, sheets and the master all get exactly the same treatment.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { clamp, lerp, hex, oklab, unlab } from '../../engine/motion.js';
import { Hint } from './home.mjs';

/* exposure  stops                     contrast  1 = none, 1.2 = punchy        pivot   mid grey the contrast turns on
   black     lifted blacks 0..0.1      white     rolled highlights 0..0.15     sat     1 = none
   temp      + warm / - cool           tint      + magenta / - green
   shadow, mid, high   [hex, amount]   split toning in OKLab
   hues      { red|orange|yellow|green|cyan|blue|purple: [shift°, satMul, lightAdd] }
   denoise   0..1, averages still areas over neighbouring frames before the grade: for path-traced films
   grain 0..1, grainSize 1..3, halation 0..1, bloom 0..1, vignette 0..1, bw true */
export const LOOKS = {
  none: {},
  clean: { contrast: 1.04, sat: 1.03 },
  film: {
    contrast: 1.1,
    black: 0.02,
    white: 0.04,
    sat: 0.96,
    shadow: ['#1d3a44', 0.1],
    high: ['#ffd9a8', 0.1],
    hues: { green: [-12, 0.8, -0.02], blue: [-8, 0.9, 0] },
    grain: 0.34,
    halation: 0.35,
    vignette: 0.16,
  },
  kodachrome: {
    contrast: 1.18,
    black: 0.008,
    sat: 1.14,
    temp: 0.12,
    shadow: ['#2b1626', 0.08],
    high: ['#ffe2b0', 0.1],
    hues: { red: [2, 1.15, -0.02], yellow: [-6, 1.1, 0], green: [10, 0.82, -0.04], blue: [-6, 1.1, -0.04] },
    grain: 0.3,
    halation: 0.2,
    vignette: 0.15,
  },
  tealorange: {
    contrast: 1.14,
    sat: 1.04,
    shadow: ['#0d4a55', 0.24],
    high: ['#ffb877', 0.17],
    hues: { green: [30, 0.7, -0.02], blue: [-22, 0.95, 0] },
    grain: 0.2,
    halation: 0.2,
    vignette: 0.2,
  },
  noir: {
    bw: true,
    contrast: 1.34,
    black: 0.004,
    white: 0.03,
    grain: 0.55,
    grainSize: 1.6,
    halation: 0.25,
    vignette: 0.34,
  },
  silver: {
    bw: true,
    contrast: 1.1,
    black: 0.035,
    white: 0.06,
    shadow: ['#20252c', 0.12],
    high: ['#fff4e2', 0.1],
    grain: 0.4,
    vignette: 0.12,
  },
  bleach: { contrast: 1.32, sat: 0.5, black: 0.006, shadow: ['#26323a', 0.1], grain: 0.42, vignette: 0.2 },
  golden: {
    contrast: 1.06,
    temp: 0.3,
    sat: 1.06,
    black: 0.02,
    shadow: ['#3a2140', 0.12],
    high: ['#ffce7a', 0.2],
    grain: 0.22,
    halation: 0.45,
    bloom: 0.15,
    vignette: 0.14,
  },
  moonlight: {
    exposure: -0.2,
    contrast: 1.12,
    temp: -0.26,
    sat: 0.72,
    shadow: ['#0b1e3c', 0.26],
    high: ['#cfe4ff', 0.1],
    grain: 0.28,
    vignette: 0.26,
  },
  neon: {
    contrast: 1.16,
    sat: 1.16,
    shadow: ['#1b0f45', 0.2],
    high: ['#ffc4ec', 0.06],
    grain: 0.22,
    halation: 0.4,
    bloom: 0.2,
    vignette: 0.18,
  },
  pastel: {
    contrast: 0.88,
    black: 0.05,
    white: 0.03,
    sat: 0.86,
    exposure: 0.12,
    shadow: ['#6a6f9a', 0.1],
    high: ['#fff0e4', 0.1],
    grain: 0.12,
  },
  faded: {
    contrast: 0.92,
    black: 0.075,
    white: 0.08,
    sat: 0.8,
    temp: 0.08,
    shadow: ['#33456a', 0.13],
    high: ['#ffe7bd', 0.14],
    grain: 0.42,
    grainSize: 1.5,
    halation: 0.25,
    vignette: 0.14,
  },
  documentary: {
    contrast: 1.08,
    sat: 0.88,
    black: 0.012,
    white: 0.03,
    hues: { orange: [0, 1.04, 0.01], green: [-6, 0.78, -0.02] },
    grain: 0.16,
    vignette: 0.08,
  },
  print: { contrast: 1.02, black: 0.03, sat: 0.95, high: ['#fbf3e2', 0.12], grain: 0.26, grainSize: 1.3 },
};
const HUE = { red: 29, orange: 60, yellow: 105, green: 142, cyan: 195, blue: 262, purple: 315 };

export function resolve(look) {
  if (!look) return {};
  if (typeof look === 'string') {
    if (!LOOKS[look]) throw new Hint(`Unknown look "${look}". Have: ${Object.keys(LOOKS).join(', ')}`);
    return LOOKS[look];
  }
  return look.base ? { ...resolve(look.base), ...look } : look;
}
/** One colour through the recipe. Display-referred sRGB 0..1 in and out. */
export function grade([r, g, b], k) {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
    gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
    t = k.temp ?? 0,
    ti = k.tint ?? 0,
    e = 2 ** (k.exposure ?? 0);
  let c = [
    lin(r) * (1 + 0.28 * t + 0.08 * ti) * e,
    lin(g) * (1 + 0.02 * t - 0.12 * ti) * e,
    lin(b) * (1 - 0.32 * t + 0.08 * ti) * e,
  ];
  if (e > 1) c = c.map((v) => (v > 0.8 ? 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)) : v));
  const pv = k.pivot ?? 0.42,
    ct = k.contrast ?? 1,
    curve = (v) => {
      v = clamp(gam(Math.max(0, v)));
      return v < pv ? pv * (v / pv) ** ct : 1 - (1 - pv) * ((1 - v) / (1 - pv)) ** ct;
    };
  let [L, A, B] = oklab(c.map(curve));
  if (k.bw) {
    const mono = 0.36 * c[0] + 0.52 * c[1] + 0.12 * c[2];
    [L] = oklab([curve(mono), curve(mono), curve(mono)]);
    A = B = 0;
  }
  const s = k.sat ?? 1,
    chroma = Math.hypot(A, B);
  A *= s;
  B *= s;
  if (k.hues && chroma > 0.004) {
    const h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
    let dh = 0,
      ds = 1,
      dl = 0;
    for (const [n, [sh, sm, la]] of Object.entries(k.hues)) {
      const d = Math.abs(((h - HUE[n] + 540) % 360) - 180),
        w = clamp(1 - d / 44) ** 0.8 * clamp(chroma / 0.05);
      dh += sh * w;
      ds *= lerp(1, sm, w);
      dl += la * w;
    }
    const a = ((h + dh) * Math.PI) / 180,
      m = Math.hypot(A, B) * ds;
    A = Math.cos(a) * m;
    B = Math.sin(a) * m;
    L += dl;
  }
  const tone = (spec, w) => {
    if (!spec) return;
    const [, a, q] = oklab(hex(spec[0]));
    A += a * spec[1] * w;
    B += q * spec[1] * w;
  }; // colour only: tone never lifts exposure
  tone(k.shadow, 4 * clamp(1 - L) ** 2 * clamp(L * 5));
  tone(k.mid, 4 * clamp(4 * L * (1 - L)));
  tone(k.high, 4 * clamp(L) ** 2 * clamp((1.02 - L) * 6));
  return unlab([clamp(L), A, B]).map((v) => clamp((k.black ?? 0) + v * (1 - (k.black ?? 0) - (k.white ?? 0))));
}
export function cube(look, size = 33) {
  const k = resolve(look),
    key = crypto
      .createHash('sha1')
      .update(JSON.stringify([k, size, 2]))
      .digest('hex')
      .slice(0, 12),
    f = path.join(os.tmpdir(), `oc-look-${key}.cube`);
  if (fs.existsSync(f)) return f;
  const out = [`LUT_3D_SIZE ${size}`];
  for (let b = 0; b < size; b++)
    for (let g = 0; g < size; g++)
      for (let r = 0; r < size; r++)
        out.push(
          grade([r / (size - 1), g / (size - 1), b / (size - 1)], k)
            .map((v) => v.toFixed(6))
            .join(' '),
        );
  const tmp = `${f}.${process.pid}`;
  fs.writeFileSync(tmp, out.join('\n') + '\n');
  fs.renameSync(tmp, f);
  return f;
}
/** A file name inside an ffmpeg filter is unwrapped twice, so it is wrapped twice. Use it without quotes around it. */
export const inFilter = (p) =>
  p
    .replace(/\\/g, '/')
    .replace(/[:']/g, '\\$&')
    .replace(/[\\'\[\],;]/g, '\\$&');
/** ffmpeg filter graph from [in] to [out]. */
export function graph(look, { w, h, fps, input = '[0:v]', output = '[out]', frame = 0 }) {
  const k = resolve(look),
    f = [],
    S = Math.min(w, h) / 1080;
  let cur = input,
    n = 0;
  const step = (body) => {
    const o = `[g${n++}]`;
    f.push(`${cur}${body}${o}`);
    cur = o;
  };
  if (k.denoise)
    step(
      `hqdn3d=${(1.5 * k.denoise).toFixed(2)}:${(1.5 * k.denoise).toFixed(2)}:${(9 * k.denoise).toFixed(2)}:${(9 * k.denoise).toFixed(2)}`,
    );
  step('format=gbrp');
  if (
    ['exposure', 'contrast', 'black', 'white', 'sat', 'temp', 'tint', 'shadow', 'mid', 'high', 'hues', 'bw'].some(
      (x) => x in k,
    )
  )
    step(`lut3d=file=${inFilter(cube(k))}:interp=tetrahedral`);
  if (k.halation || k.bloom) {
    // blur at quarter size: same look, a fraction of the time
    const a = `[a${n}]`,
      b = `[b${n}]`,
      c = `[c${n}]`;
    f.push(`${cur}split${a}${b}`);
    f.push(
      `${b}scale=${w >> 2 || 1}:${h >> 2 || 1}:flags=area,curves=all='0/0 0.62/0 1/1',gblur=sigma=${(5.5 * S).toFixed(2)},colorchannelmixer=rr=${(0.5 * (k.halation ?? 0) + 0.4 * (k.bloom ?? 0)).toFixed(3)}:gg=${(0.13 * (k.halation ?? 0) + 0.38 * (k.bloom ?? 0)).toFixed(3)}:bb=${(0.03 * (k.halation ?? 0) + 0.38 * (k.bloom ?? 0)).toFixed(3)},scale=${w}:${h}:flags=bicubic,format=gbrp${c}`,
    );
    const o = `[g${n++}]`;
    f.push(`${a}${c}blend=all_mode=screen${o}`);
    cur = o;
  }
  if (k.vignette) step(`vignette=angle=${(0.2 + 0.55 * k.vignette).toFixed(3)}`);
  if (k.grain) {
    const gs = Math.max(1, (k.grainSize ?? 1.15) * S),
      o = `[g${n++}]`,
      gw = Math.max(2, Math.round(w / gs / 2) * 2),
      gh = Math.max(2, Math.round(h / gs / 2) * 2);
    f.push(
      `color=c=0x808080:s=${gw}x${gh}:r=${fps},format=gray,noise=alls=${Math.round(26 + 44 * k.grain)}:allf=t:all_seed=${4001 + frame},gblur=sigma=0.55,scale=${w}:${h}:flags=bicubic,format=gbrp[n]`,
    );
    f.push(`${cur}[n]blend=all_mode=softlight:all_opacity=${(0.25 + 0.75 * k.grain).toFixed(2)}:shortest=1${o}`);
    cur = o;
  }
  f.push(`${cur}null${output}`);
  return f.join(';');
}
