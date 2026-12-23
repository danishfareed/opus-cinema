// The customers. One drawing with a few dials, so that no two of them look alike: back view, front view, flying.
import { hash, noise, lerp } from 'opus';

const TAU = Math.PI * 2,
  path = (d) => new Path2D(d);
const oval = (x, y, rx, ry = rx, turn = 0) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, turn, 0, TAU);
  return p;
};

/** A round thing with fur: the outline is made of little tufts that move from drawing to drawing. */
export function fur(x, y, rx, ry, { tufts = 26, long = 0.12, seed = 1, drawing = 0, from = 0, to = TAU } = {}) {
  const p = new Path2D();
  p.moveTo(x + rx * Math.cos(from), y + ry * Math.sin(from));
  for (let i = 0; i < tufts; i++) {
    const a = lerp(from, to, (i + 0.5) / tufts),
      b = lerp(from, to, (i + 1) / tufts),
      l = 1 + long * (0.6 + 0.9 * hash(i + drawing * 3, seed));
    p.quadraticCurveTo(
      x + rx * l * 1.12 * Math.cos(a),
      y + ry * l * 1.12 * Math.sin(a),
      x + rx * Math.cos(b),
      y + ry * Math.sin(b),
    );
  }
  return p;
}
/** Two feathers on a head. lean tips them sideways, droop lets them hang. */
function antennae(P, y, r, { lean = 0, droop = 0, inks, drawing, seed }) {
  for (const side of [-1, 1]) {
    const quiver = 0.05 * noise(drawing * 0.7, seed + side),
      pts = [];
    for (let k = 0; k <= 10; k++) {
      const u = k / 10;
      pts.push([
        side * r * (0.28 + 0.85 * u ** 1.3) + (lean + quiver) * r * u * 1.5,
        y - r * (1.35 * Math.sin(u * lerp(1.45, 2.7, droop))),
      ]);
    }
    const stem = new Path2D();
    pts.forEach((p, i) => (i ? stem.lineTo(...p) : stem.moveTo(...p)));
    P.line(stem, r * 0.075, inks);
    const barbs = new Path2D();
    for (let k = 3; k <= 10; k++) {
      const [x, yy] = pts[k],
        [x0, y0] = pts[k - 1],
        a = Math.atan2(yy - y0, x - x0),
        l = r * 0.27 * Math.sin(((k - 1.5) / 9.5) * Math.PI) ** 0.6;
      for (const s of [-1, 1]) {
        barbs.moveTo(x, yy);
        barbs.lineTo(x + l * Math.cos(a + s * 0.95), yy + l * Math.sin(a + s * 0.95));
      }
    }
    P.line(barbs, r * 0.055, inks);
  }
}

const CLOAK = path(`M0 -60 C52 -66 92 -38 100 6 C106 44 112 74 104 98 C84 118 62 92 44 106 C28 118 12 96 0 88
  C-12 96 -28 118 -44 106 C-62 92 -84 118 -104 98 C-112 74 -106 44 -100 6 C-92 -38 -52 -66 0 -60Z`);
/** Folded wings, seen as a coat. Pattern 0: eye spots, 1: ripples, 2: freckles and a hem. */
function cloak(P, { pattern, base, mark, seed }) {
  P.fill(CLOAK, base);
  P.clip(CLOAK, () => {
    if (pattern === 0)
      for (const s of [-1, 1]) {
        P.fill(oval(s * 56, 30, 28, 31), mark);
        P.fill(oval(s * 56, 30, 18, 20), base);
        P.fill(oval(s * 56, 30, 8, 10), mark);
        P.line(path(`M${s * 112} 78 Q${s * 50} 66 0 72`), 7, mark);
      }
    if (pattern === 1)
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++)
          P.line(path(`M${s * 116} ${k * 34 - 42} Q${s * 52} ${k * 30 + 26} 0 ${k * 34 - 36}`), 10 - k, mark);
    if (pattern === 2) {
      for (let k = 0; k < 22; k++)
        P.fill(oval((hash(k, seed) - 0.5) * 170, hash(k, seed + 1) * 130 - 45, 3 + 5 * hash(k, seed + 2)), mark);
      P.line(path('M-116 88 Q-50 78 0 72 Q50 78 116 88'), 13, mark);
    }
  });
  P.line(path('M0 -50 Q3 30 0 88'), 4, mark);
}

/**
 * A moth standing up, 200 units tall. face: 0 its back, 1 looking at us. look: where the pupils point, -1..1 each way.
 * lid: how far the eyes are shut. inks: { base, mark, skin, dark } densities per ink.
 */
export function moth(
  P,
  x,
  y,
  s,
  { face = 0, look = [0, 0], lid = 0, lean = 0, droop = 0, pattern = 0, seed = 1, drawing = 0, inks, breathe = 0 } = {},
) {
  P.at(x, y, [s, s * (1 + 0.012 * breathe)], lean * 0.12, () => {
    antennae(P, -112, 54, { lean: lean + look[0] * 0.35 * face, droop, inks: inks.dark, drawing, seed });
    P.fill(oval(0, -92, 44, 41), inks.skin);
    cloak(P, { pattern, ...inks, seed });
    P.fill(fur(0, -58, 52, 21, { tufts: 20, long: 0.3, seed, drawing }), inks.skin); // the collar
    if (!face) return;
    P.fill(fur(0, -96, 45, 42, { seed: seed + 4, drawing, tufts: 30, long: 0.08 }), inks.skin);
    eyes(P, 0, -96, 21, { look, lid, inks });
  });
}
/** Two eyes and a very small mouth. */
export function eyes(P, x, y, r, { look = [0, 0], lid = 0, inks, mouth = 0.3 }) {
  for (const s of [-1, 1]) {
    const ex = x + s * r * 1.02,
      white = oval(ex, y, r, r * 1.06);
    P.fill(white, { blue: 0, pink: 0, yellow: 0 });
    P.clip(white, () => {
      const px = ex + look[0] * r * 0.42,
        py = y + look[1] * r * 0.42;
      P.fill(oval(px, py, r * 0.56), { blue: 1, pink: 1, yellow: 0 });
      P.fill(oval(px - r * 0.2, py - r * 0.22, r * 0.16), { blue: 0, pink: 0, yellow: 0 });
      const l = ex - r * 2,
        edge = y - r * 1.1 + lid * r * 2.2;
      if (lid)
        P.fill(path(`M${l} ${y - r * 2}H${l + r * 4}V${edge}Q${ex} ${edge + r * 0.25} ${l} ${edge}Z`), inks.skin);
    });
    P.line(white, r * 0.12, inks.dark);
  }
  P.line(path(`M${x - r * 0.28} ${y + r * 1.45} q${r * 0.28} ${r * mouth} ${r * 0.56} 0`), r * 0.13, inks.dark);
}

const WING = path('M4 -8 C30 -70 96 -96 128 -78 C140 -50 116 -8 74 4 C100 16 98 54 66 70 C40 76 14 44 4 12Z');
/** Flying, seen from behind. flap 0..1 goes from wings flat to wings up. */
export function flying(P, x, y, s, { flap = 0, turn = 0, inks, drawing = 0, seed = 1 } = {}) {
  P.at(x, y, s, turn, () => {
    for (const side of [-1, 1])
      P.at(0, 0, [side * lerp(1, 0.32, flap), 1], 0, () => {
        P.fill(WING, inks.base);
        P.line(path('M8 -10 C50 -40 84 -66 120 -74'), 5, inks.mark);
        P.fill(oval(84, -46, 15), inks.mark);
        P.fill(oval(84, -46, 7), inks.base);
        P.fill(oval(58, 38, 11), inks.mark);
      });
    antennae(P, -46, 17, { inks: inks.dark, drawing, seed });
    P.fill(fur(0, 0, 14, 44, { tufts: 18, long: 0.3, seed, drawing }), inks.skin);
    P.fill(oval(0, -48, 14), inks.skin);
  });
}
