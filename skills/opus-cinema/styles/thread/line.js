// One line does all the acting. It is a list of points, and everything in the conversation is a bend in it:
// typing = three small loops, a message = one big loop, silence = the line running straight, an answer = handwriting.
// Units: 1 = the width of the phone. x runs -0.5..0.5, y runs down the conversation.
import { lerp } from 'opus';

export const THICK = 0.021;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cubic = (a, b, c, d, n = 14) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n,
      u = 1 - t;
    return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]);
  });

/** Straight runs joined by round corners. Each point may carry its own radius: [x, y, r]. */
export function bend(points, r = 0.08) {
  const out = [points[0].slice(0, 2)];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, p, b] = [points[i - 1], points[i], points[i + 1]],
      la = dist(a, p),
      lb = dist(p, b);
    const q = Math.min(p[2] ?? r, la * 0.5, lb * 0.5);
    if (q < 1e-5) {
      out.push(p.slice(0, 2));
      continue;
    }
    const from = p.slice(0, 2).map((v, k) => v + ((a[k] - v) / la) * q),
      to = p.slice(0, 2).map((v, k) => v + ((b[k] - v) / lb) * q);
    const h = 0.6; // a little squarer than a circle, so the corner reads as thread under tension
    out.push(
      from,
      ...cubic(
        from,
        from.map((v, k) => lerp(v, p[k], h)),
        to.map((v, k) => lerp(v, p[k], h)),
        to,
        10,
      ),
    );
  }
  out.push(points.at(-1).slice(0, 2));
  return out;
}

/**
 * A message. The line goes once round a box and carries on, so pulling both ends takes the message out again.
 * at: where the loop begins, along: direction of travel, up: side the box is on, open: 0 = flat, 1 = full size.
 */
export function coil({ at, along, up, length, depth, open = 1, r = 0.1 }) {
  const L = length * open,
    D = depth * open,
    slack = 0.04 * open;
  const P = (s, n, rad) => [...add(add(at, along, s), up, n), rad];
  const pts = bend([
    P(-0.02, 0),
    P(L, 0, r * open),
    P(L, D, r * open),
    P(0, D, r * open),
    P(0, -slack, slack),
    P(L * 0.9, -slack, 0.1),
    P(L + slack * 2.4, 0, 0.1),
    P(L + slack * 4, 0),
  ]);
  const box = bend([
    P(L / 2, 0),
    P(L, 0, r * open),
    P(L, D, r * open),
    P(0, D, r * open),
    P(0, 0, r * open),
    P(L / 2, 0),
  ]);
  return { pts, box, centre: P(L / 2, D / 2), exit: P(L + slack * 4, 0).slice(0, 2) };
}

/** Typing. Three loops that stand on the line; size[i] is 0 (pulled straight) to 1. ring = how far a tight line swings. */
export function dots(from, gap, size, ring = 0) {
  const pts = [from];
  if (Math.max(...size) < 0.01)
    return Array.from({ length: 24 }, (_, i) => [
      from[0] + (i / 23) * gap * 3.4,
      from[1] + ring * Math.sin((i / 23) * Math.PI),
    ]);
  size.forEach((k, i) => {
    const c = [from[0] + gap * (i + 0.5), from[1]],
      R = 0.052 * k;
    pts.push(c);
    if (R > 1e-4)
      for (let j = 1; j <= 40; j++) {
        const a = (j / 40) * Math.PI * 2;
        pts.push([c[0] + R * Math.sin(a), c[1] - R * (1 - Math.cos(a))]);
      }
  });
  return pts;
}

// "home" in one stroke. x to the right, y up from the baseline, x-height = 1. Each entry is a cubic: two handles and an end.
const HOME = [
  [0.45, 0.0, 0.98, 1.1, 1.02, 1.95],
  [1.04, 2.5, 0.62, 2.5, 0.6, 1.9],
  [0.58, 1.3, 0.56, 0.6, 0.55, 0.0], // h: up into the loop, down the stem
  [0.6, 0.62, 0.92, 1.04, 1.2, 1.0],
  [1.5, 0.95, 1.34, 0.42, 1.38, 0.16],
  [1.42, -0.06, 1.74, 0.0, 1.98, 0.36], // h: the arch, and out
  [2.16, 0.72, 2.42, 1.06, 2.72, 1.0],
  [2.3, 1.06, 2.04, 0.72, 2.06, 0.42],
  [2.08, -0.12, 2.98, -0.16, 3.02, 0.46], // o: over the top, round
  [3.05, 0.9, 2.82, 1.06, 2.66, 0.98],
  [2.74, 0.7, 3.2, 0.72, 3.5, 0.92],
  [3.7, 1.06, 3.78, 0.8, 3.78, 0.55], // o: closes, and leaves from the top
  [3.78, 0.35, 3.77, 0.15, 3.76, 0.0],
  [3.8, 0.6, 4.02, 1.02, 4.26, 1.0],
  [4.5, 0.97, 4.42, 0.45, 4.42, 0.0], // m: first arch
  [4.48, 0.6, 4.7, 1.02, 4.94, 1.0],
  [5.2, 0.96, 5.04, 0.44, 5.08, 0.16],
  [5.12, -0.06, 5.42, 0.0, 5.66, 0.3], // m: second arch, and out
  [6.02, 0.62, 6.42, 0.72, 6.36, 0.94],
  [6.28, 1.14, 5.74, 1.1, 5.76, 0.5],
  [5.78, -0.1, 6.4, -0.12, 7.0, 0.0], // e, and back to the line
];
/** The word standing on the line at `from`; returns the points and where the line goes on. */
export function home(from, xh) {
  const at = ([x, y]) => [from[0] + x * xh, from[1] - y * xh];
  let pen = [0, 0];
  const pts = [from];
  for (const [a, b, c, d, x, y] of HOME) {
    pts.push(...cubic(pen, [a, b], [c, d], [x, y], 16).map(at));
    pen = [x, y];
  }
  return { pts, exit: at(pen) };
}

export const measure = (pts) => {
  let s = 0;
  return pts.map((p, i) => (s += i ? dist(p, pts[i - 1]) : 0));
};
/** The first `len` units of a line. */
export function upTo(pts, len) {
  const S = measure(pts),
    i = S.findIndex((s) => s > len);
  if (i < 0) return pts;
  if (i === 0) return pts.slice(0, 1);
  const k = (len - S[i - 1]) / (S[i] - S[i - 1]);
  return [...pts.slice(0, i), pts[i].map((v, j) => lerp(pts[i - 1][j], v, k))];
}

/** Paint a line as a two-ply thread. Green = where it is, blue = how high it stands, so the shader can light it.
 *  The first `until` units can be faded: old silence, once somebody has answered. */
export function thread(x, pts, faded = 1, until = 0) {
  if (pts.length < 2) return;
  const S = measure(pts),
    end = pts.length - 1;
  const stroke = (from, to, w, colour) => {
    x.strokeStyle = colour;
    x.lineWidth = w;
    x.beginPath();
    x.moveTo(...pts[from]);
    for (let i = from + 1; i <= to; i++) x.lineTo(...pts[i]);
    x.stroke();
  };
  const cord = (a, b) => {
    x.lineCap = a === 0 && b === end ? 'round' : 'butt';
    for (const [w, h] of [
      [1, 90],
      [0.78, 150],
      [0.52, 205],
      [0.24, 245],
    ])
      stroke(a, b, THICK * w, `rgb(0,255,${h})`);
    twist(x, pts, S, S[a], S[b]);
  };
  x.lineJoin = 'round';
  cord(0, end);
  if (faded < 1) {
    const last = S.findIndex((s) => s >= until);
    x.lineCap = 'butt';
    stroke(0, last, THICK * 1.1, `rgba(0,0,0,${1 - faded})`);
  }
  for (const j of crossings(pts, S)) {
    // where the line crosses itself, the later strand passes over the earlier one
    let a = j,
      b = j + 1;
    while (a > 0 && S[j] - S[a] < THICK * 1.3) a--;
    while (b < end && S[b] - S[j] < THICK * 1.3) b++;
    x.lineCap = 'butt';
    stroke(a, b, THICK * 1.6, '#000');
    cord(a, b);
  }
}
/** The twist of the two plies: short slanted marks at even steps along the thread. */
function twist(x, pts, S, from, to) {
  const step = THICK * 0.62,
    h = THICK * 0.4;
  let i = 1;
  x.lineCap = 'butt';
  x.lineWidth = THICK * 0.16;
  x.strokeStyle = 'rgba(0,255,60,.5)';
  x.beginPath();
  for (let s = Math.ceil(from / step + 0.01) * step; s < to; s += step) {
    while (S[i] < s) i++;
    const p = pts[i - 1],
      q = pts[i],
      d = S[i] - S[i - 1],
      k = (s - S[i - 1]) / d;
    const [ux, uy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d],
      [cx, cy] = [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
    x.moveTo(cx - ux * h * 0.7 - uy * h, cy - uy * h * 0.7 + ux * h);
    x.lineTo(cx + ux * h * 0.7 + uy * h, cy + uy * h * 0.7 - ux * h);
  }
  x.stroke();
}
/** Indices where a later part of the line runs across an earlier one. Near-parallel touches do not count. */
function crossings(P, S) {
  const out = [];
  for (let j = 2; j < P.length - 1; j++)
    for (let i = 0; i < j - 1; i++) {
      if (S[j] - S[i] < THICK * 3) break;
      const [a, b, c, d] = [P[i], P[i + 1], P[j], P[j + 1]],
        [rx, ry, sx, sy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
      const den = rx * sy - ry * sx;
      if (Math.abs(den) < 0.45 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) continue;
      const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den,
        u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push(j);
    }
  return out;
}

/** Words inside a message: they exist only where the loop is open. Red = letters. */
export function words(x, { box, centre }, lines, size, font) {
  if (box.length < 4) return;
  x.save();
  x.beginPath();
  x.moveTo(...box[0]);
  for (const p of box) x.lineTo(...p);
  x.clip();
  x.fillStyle = '#f00';
  x.globalCompositeOperation = 'lighter';
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  x.translate(...centre);
  x.scale(size / 100, size / 100);
  x.font = `${font}`;
  x.letterSpacing = '-3px'; // canvas type wants whole pixels: set at 100, then scale
  const w = Math.max(...lines.map((l) => x.measureText(l).width)),
    lead = 100;
  lines.forEach((l, i) => x.fillText(l, -w / 2, 34 + (i - (lines.length - 1) / 2) * lead));
  x.restore();
}
