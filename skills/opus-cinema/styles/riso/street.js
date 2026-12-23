// The poster: a street, a stall, strings of lamps. The same drawing serves the night and the morning; only the inks change.
import { hash, noise, clamp, lerp } from 'opus';
import { moth } from './moth.js';

const path = (d) => new Path2D(d);
export const oval = (x, y, rx, ry = rx, turn = 0) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return p;
};
export const box = (x, y, w, h, r = 0) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};

/** Everybody's clothes. At night a customer is a dark shape with a pink pattern; the seller is all pink. */
export const DRESS = {
  night: [
    {
      base: { blue: 1, pink: 0.85 },
      mark: { blue: 0, pink: 1 },
      skin: { blue: 0.75, pink: 1 },
      dark: { blue: 0, pink: 1 },
    },
    {
      base: { blue: 0.12, pink: 0.5 },
      mark: { blue: 1, pink: 1 },
      skin: { blue: 0.12, pink: 0.62 },
      dark: { blue: 0, pink: 0.1 },
    },
    {
      base: { blue: 0.55, pink: 1 },
      mark: { blue: 0, pink: 0.12 },
      skin: { blue: 0.25, pink: 0.9 },
      dark: { blue: 0, pink: 0.1 },
    },
  ],
  seller: {
    base: { blue: 0, pink: 1 },
    mark: { blue: 0, pink: 0.1 },
    skin: { blue: 0, pink: 0.3 },
    dark: { blue: 1, pink: 1 },
  },
  child: {
    base: { blue: 1, pink: 0, yellow: 0 },
    mark: { blue: 0, pink: 0, yellow: 0 },
    skin: { blue: 0.62, pink: 0, yellow: 0 },
    dark: { blue: 1, pink: 0, yellow: 0 },
  },
  morning: {
    base: { blue: 0, pink: 1, yellow: 0.2 },
    mark: { blue: 0, pink: 0, yellow: 0.5 },
    skin: { blue: 0, pink: 0.22, yellow: 0.2 },
    dark: { blue: 1, pink: 1, yellow: 0 },
  },
};

/** A light bulb hanging from its socket. lit 0..1. */
export function bulb(P, x, y, s, { lit = 1, turn = 0, day = false } = {}) {
  P.at(x, y, s, turn, () => {
    const glass = path('M-9 -4 C-10 8 -25 14 -25 32 C-25 47 -14 57 0 57 C14 57 25 47 25 32 C25 14 10 8 9 -4Z');
    if (lit > 0) P.fill(glass, { blue: 0, pink: lerp(0.5, 0, lit), yellow: 0 });
    else P.fill(glass, day ? { blue: 0.3, pink: 0.1, yellow: 0 } : { blue: 0.5, pink: 0.35 });
    P.line(path('M-7 2 L-5 26 L0 18 L5 26 L7 2'), 2.6, lit > 0 ? { blue: 0, pink: 1 } : { blue: 1, pink: 0.6 });
    P.line(glass, 3, day ? { blue: 1, yellow: 0 } : { blue: lit > 0 ? 0 : 1, pink: 1 });
    P.fill(box(-11, -25, 22, 23, 4), { blue: 1, pink: 1 });
    P.line(path('M-9 -15H9M-9 -9H9'), 2.4, { blue: 0.2, pink: 0.6 });
  });
}

/** A wire across the street with lamps on it. on(i) says how brightly lamp i burns. */
function wire(P, [x0, y0, x1, y1], sag, n, { on, sway, day, s = 1 }) {
  const at = (u) => [lerp(x0, x1, u), lerp(y0, y1, u) + sag * 4 * u * (1 - u)],
    line = new Path2D();
  line.moveTo(x0, y0);
  for (let k = 1; k <= 30; k++) line.lineTo(...at(k / 30));
  const lamps = [...Array(n)].map((_, i) => [...at((i + 0.5) / n), on(i), 0.1 * noise(sway * 0.4 + i, 4)]);
  for (const [x, y, lit] of lamps) if (lit > 0) P.glow(x, y + 40 * s, 165 * s, { power: 0.8 * lit });
  P.line(line, 4, { blue: day ? 1 : 0.15 });
  for (const [x, y, lit, turn] of lamps) bulb(P, x, y + 24 * s, s, { lit, turn, day });
}

export const ROOFS = path(
  `M0 1500 V930 L70 880 L150 930 V820 H172 V800 H206 V820 H226 V905 L330 830 L436 905 V960
  H640 V850 L742 772 L846 850 V800 H872 V778 H900 V800 H930 V905 L1010 850 L1080 900 V1500Z`,
);

export function street(P, { drawing = 0, lamps = () => 0, stall = 0, day = false } = {}) {
  const night = !day;
  // sky and houses
  if (night) {
    P.fill(box(0, 0, 1080, 1920), {
      blue: {
        from: [0, 0],
        to: [0, 1100],
        stops: [
          [0, 0.94],
          [0.4, 0.9],
          [1, 0.62],
        ],
      },
    });
    for (let i = 0; i < 46; i++) P.fill(oval(hash(i, 1) * 1080, hash(i, 2) * 820, 1.6 + 2.6 * hash(i, 3)), { blue: 0 });
    P.fill(ROOFS, { blue: 1 });
    for (let i = 0; i < 26; i++)
      P.fill(box(30 + (i % 13) * 82, 960 + Math.floor(i / 13) * 74, 24, 36, 2), { blue: 0.72 });
    P.fill(box(0, 1110, 1080, 810), {
      blue: {
        from: [0, 1110],
        to: [0, 1920],
        stops: [
          [0, 0.98],
          [1, 0.8],
        ],
      },
    });
  } else {
    P.fill(ROOFS, { blue: 0.32, pink: 0.5, yellow: 0 });
    for (let i = 0; i < 26; i++)
      P.fill(box(30 + (i % 13) * 82, 960 + Math.floor(i / 13) * 74, 24, 36, 2), { blue: 0.1, pink: 0.2 });
    P.fill(box(0, 1110, 1080, 810), {
      blue: 0,
      pink: {
        from: [0, 1110],
        to: [0, 1920],
        stops: [
          [0, 0.34],
          [1, 0.08],
        ],
      },
      yellow: 0.5,
    });
  }
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 9; i++) {
      // cobbles, larger towards us
      const y = 1590 + j * j * 7 + j * 26,
        w = 100 + j * 14;
      P.line(
        path(`M${540 + (i - 4.4 + (j % 2) / 2) * w} ${y} q${w * 0.4} -13 ${w * 0.8} 0`),
        4,
        night ? { blue: 0.5 } : { blue: 0.5, pink: 0.6 },
      );
    }
  if (stall > 0) {
    P.glow(540, 1230, 760, { power: 0.95 * stall });
    P.glow(540, 1230, 330, { power: 0.8 * stall });
  }
  wire(P, [-30, 640, 1110, 700], 105, 7, { on: (i) => lamps(i), sway: drawing, day });
  wire(P, [-30, 830, 1110, 740], 70, 9, { on: (i) => lamps(7 + i), sway: drawing + 40, day, s: 0.7 });

  // the stall
  P.fill(box(196, 1000, 18, 560), { blue: 1, pink: 0.4 }).fill(box(866, 1000, 18, 560), { blue: 1, pink: 0.4 });
  for (const i of [0, 1, 3, 4]) {
    const x = 256 + i * 142;
    P.line(path(`M${x} 1020V1086`), 4, { blue: 1 });
    bulb(P, x, 1106, 0.92, { lit: stall, turn: 0.12 * noise(drawing * 0.35 + i * 3, 8), day });
  }
}
/** In front of the seller: the counter with the goods, and the awning over it. */
export function counter(P, { drawing = 0, stall = 0, day = false, sign = 'WE SELL LIGHT' } = {}) {
  P.fill(box(160, 1392, 760, 34, 6), { blue: day ? 0.2 : 0.35, pink: 1, yellow: 0 });
  P.fill(box(184, 1426, 712, 178), day ? { blue: 0.18, pink: 0.75, yellow: 0 } : { blue: 0.92, pink: 0.7 });
  P.fill(box(252, 1452, 576, 96, 10), { blue: 0, pink: stall || day ? 0 : 0.3, yellow: 0 });
  P.text(sign, 540, 1521, P.fit(sign, 520), { blue: 1, pink: 1 });
  for (let i = 0; i < 9; i++) {
    // striped awning with a scalloped edge
    const w = 760 / 9,
      x = 160 + i * w,
      x0 = 230 + i * (620 / 9),
      w0 = 620 / 9,
      blow = 6 * noise(drawing * 0.3 + i * 0.6, 12);
    const strip = path(
      `M${x0} 880 H${x0 + w0} L${x + w} 1010 V${1036 + blow} A${w / 2} ${w / 2} 0 0 1 ${x} ${1036 + blow} V1010Z`,
    );
    P.fill(
      strip,
      i % 2
        ? { blue: day ? 0 : 0.12, pink: day ? 0.06 : 0.16, yellow: 0 }
        : { blue: stall || day ? 0 : 0.8, pink: 1, yellow: 0 },
    );
    P.fill(path(`M${x} 1002 H${x + w} V1014 H${x}Z`), { blue: day ? 0.4 : 0.8 });
  }
}
/** The queue, seen from behind. arrive(i) 0..1 brings customer i in from the side of the page. */
export function queue(P, { drawing = 0, arrive = () => 1, look = 0 } = {}) {
  const spots = [
    [62, 1640, 1.4],
    [1012, 1650, 1.45],
    [236, 1770, 1.75],
    [846, 1780, 1.7],
    [548, 1810, 1.05],
  ]; // the last one is a child
  spots.forEach(([x, y, s], i) => {
    const k = clamp(arrive(i));
    if (k <= 0) return;
    const hop = Math.abs(Math.sin(drawing * 0.9 + i * 2)) * (k < 1 ? 46 : 5),
      side = x < 540 ? -1 : 1;
    moth(P, lerp(x + side * 620, x, k), y - hop, s, {
      pattern: i % 3,
      seed: 10 + i,
      drawing,
      inks: DRESS.night[i % 3],
      lean: look + 0.35 * noise(drawing * 0.13 + i * 5, 3),
      breathe: Math.sin(drawing * 0.6 + i),
    });
  });
}
