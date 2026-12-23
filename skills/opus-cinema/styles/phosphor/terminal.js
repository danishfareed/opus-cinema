// The terminal, one character cell at a time. No picture is drawn here: only how much energy each dot of the raster holds.
// Fresh text burns blue-white and cools to gold; cleared text keeps glowing for a moment. Both are functions of age alone.
import { cues, keys, questioned, COMMAND } from './timeline.js';
export const COLS = 24,
  ROWS = 16,
  CW = 7,
  CH = 14,
  W = COLS * CW,
  H = ROWS * CH;

/** Each glyph as a 7 × 14 grid of bits, read once from the font at the size it was drawn for (11 px). */
export function glyphs(family) {
  const x = Object.assign(document.createElement('canvas'), { width: CW, height: CH }).getContext('2d', {
      willReadFrequently: true,
    }),
    set = {};
  x.font = `11px "${family}"`;
  x.fillStyle = '#fff';
  for (let code = 33; code < 127; code++) {
    const c = String.fromCharCode(code);
    x.clearRect(0, 0, CW, CH);
    x.fillText(c, 0, 10);
    const px = x.getImageData(0, 0, CW, CH).data;
    set[c] = Array.from({ length: CW * CH }, (_, i) => px[i * 4 + 3] > 128);
  }
  set['\u2588'] = Array(CW * CH).fill(true);
  return set;
}

// Everything the program prints: [time, row, column, text, seconds per character, seconds of afterglow]
const LOG = [
  [-0.9, 1, 0, '$', 0],
  ...[...COMMAND].map((c, i) => [keys[i], 1, 2 + i, c, 0]),
  [cues.count, 3, 5, ' commits questioned', 0.016],
  [cues.broke, 5, 0, 'broke in', 0.012],
  [cues.broke + 0.12, 5, 9, '9f3c2e1', 0.03],
  [cues.fix, 6, 9, '"quick fix"', 0.028],
  [cues.when, 8, 0, 'when', 0.012],
  [cues.when + 0.08, 8, 9, 'Friday 17:58', 0.024],
  [cues.who, 10, 0, 'who', 0.03],
  [cues.you, 10, 9, 'you', 0.05, 0.9],
  [cues.excuse, 12, 0, 'alibi', 0.012],
  [cues.excuse + 0.12, 12, 9, 'cosmic rays', 0.04],
];
// The closing card, in letters four and two times the size. It prints while the last thing on trial is still fading behind it.
const CARD = [
  [cues.name, 3.2, 2, 'alibi', 0.045, 4],
  [cues.tag, 11, 3, "It wasn't", 0.03, 2],
  [cues.tag + 0.3, 13, 3, 'you.', 0.03, 2],
];

const CURSOR = 0.5; // a solid block at full beam would outshine the letters

/** Fill out[] (RGBA bytes) for film time T. R = fresh blue heat, G = steady gold, B = afterglow of what was cleared. */
export function paint(out, font, T) {
  out.fill(0);
  const dot = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = ((H - 1 - y) * W + x) * 4;
    out[i] = Math.max(out[i], r * 255);
    out[i + 1] = Math.max(out[i + 1], g * 255);
    out[i + 2] = Math.max(out[i + 2], b * 255);
  };
  const put = (c, row, col, age, gone, k = 1, linger = 0.2, level = 1) => {
    const bits = font[c];
    if (!bits || age < 0) return;
    const left = gone < 0 ? 0 : 1,
      heat = left ? 0 : level * Math.exp(-age / 0.2),
      gold = left ? 0 : level * (1 - 0.6 * Math.exp(-age / 0.09)),
      glow = left ? Math.exp(-gone / linger) : 0;
    const x0 = Math.round(col * CW),
      y0 = Math.round(row * CH);
    for (let i = 0; i < bits.length; i++)
      if (bits[i])
        for (let a = 0; a < k; a++)
          for (let b = 0; b < k; b++) dot(x0 + (i % CW) * k + a, y0 + Math.floor(i / CW) * k + b, heat, gold, glow);
  };
  const gone = T - cues.clear;
  if (gone < 2) {
    let end = [1, 2]; // where the cursor is: after the last character printed
    for (const [t, row, col, text, each, linger] of LOG)
      [...text].forEach((c, i) => {
        const age = T - t - i * each;
        put(c, row, col + i, age, gone, 1, linger);
        if (age >= 0) end = [row, col + i + 1];
      });
    if (T > cues.count) {
      // the count runs up, and every new digit is fresh
      const busy = T < cues.counted,
        s = questioned(T).toLocaleString('en-US').padStart(5);
      [...s].forEach((c, i) => put(c, 3, i, busy ? 0.02 + 0.05 * (4 - i) : T - cues.counted, gone));
    }
    if (T > cues.enter && end[0] === 1) end = [3, 0];
    if (T > cues.who + 0.2 && T < cues.you) end = [10, 9];
    if (T > cues.you + 0.15 && T < cues.excuse) end = [12, 0]; // nothing stands next to the word
    // solid while the program is busy, blinking while it waits
    const printed = LOG.filter(([t]) => t <= T).map(([t, , , text, each]) => Math.min(T, t + text.length * each));
    const waiting = T - Math.max(...printed);
    const held = T > cues.who && T < cues.you; // before the verdict it does not even blink
    if (end[1] < COLS && (held || waiting < 0.12 || (waiting * 2.6) % 1 < 0.55))
      put('\u2588', end[0], end[1], 9, gone, 1, 0.2, CURSOR);
  }
  for (const [t, row, col, text, each, k = 1] of CARD)
    [...text].forEach((c, i) => put(c, row, col + i * k, T - t - i * each, -1, k));
  if (T > cues.tag + 0.5 && ((T - cues.tag) * 2.6) % 1 < 0.55) put('\u2588', 13, 11.4, 9, -1, 2, 0.2, CURSOR);
}

/** Light that scatters inside the thick glass: a wide, soft copy of the picture. */
export function scatter(out, src, tmp) {
  const R = 7,
    blur = (from, to, step, count, other, stride) => {
      for (let j = 0; j < other; j++)
        for (let c = 0; c < 3; c++) {
          let s = 0;
          const o = j * stride + c;
          for (let i = -R; i < count; i++) {
            if (i + R < count) s += from[o + (i + R) * step];
            if (i - R - 1 >= 0) s -= from[o + (i - R - 1) * step];
            if (i >= 0) to[o + i * step] = s / (2 * R + 1);
          }
        }
    };
  blur(src, tmp, 4, W, H, W * 4);
  blur(tmp, out, W * 4, H, W, 4);
  blur(out, tmp, 4, W, H, W * 4);
  blur(tmp, out, W * 4, H, W, 4);
}
