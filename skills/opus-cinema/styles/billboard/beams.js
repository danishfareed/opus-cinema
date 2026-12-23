// An elastic poster alphabet. Ordinary fonts go thin or fat when you stretch them; these letters are built like
// girders: any width, any height, and the beams keep their thickness. That is what lets a word fill any room.
//
// glyph(ch, w, h, s, b) → SVG path data that fills the box 0..w × 0..h exactly
//   s: thickness of upright beams   b: thickness of level beams
// setWord(text, W, H) → letters laid out so that the word touches all four walls of its box.
const K = 0.6; // roundness of corners: 0.55 is a circle, more is squarer

// A tiny pen. `turn` rounds a corner: towards (cx, cy), arriving at (x, y).
const pen = () => {
  let d = '',
    px = 0,
    py = 0;
  const n = (v) => Math.round(v * 100) / 100;
  const to = (x, y) => {
    px = x;
    py = y;
  };
  const p = {
    move(x, y) {
      d += `M${n(x)} ${n(y)}`;
      to(x, y);
      return p;
    },
    line(...xy) {
      for (let i = 0; i < xy.length; i += 2) {
        d += `L${n(xy[i])} ${n(xy[i + 1])}`;
        to(xy[i], xy[i + 1]);
      }
      return p;
    },
    turn(cx, cy, x, y) {
      d += `C${n(px + (cx - px) * K)} ${n(py + (cy - py) * K)} ${n(x + (cx - x) * K)} ${n(y + (cy - y) * K)} ${n(x)} ${n(y)}`;
      to(x, y);
      return p;
    },
    /** S-bend from the current upright line to another one: the spine of S, 2, 5. */
    bend(x, y) {
      const m = (y - py) * 0.62;
      d += `C${n(px)} ${n(py + m)} ${n(x)} ${n(y - m)} ${n(x)} ${n(y)}`;
      to(x, y);
      return p;
    },
    close() {
      d += 'Z';
      return p;
    },
    toString: () => d,
  };
  return p;
};
const poly = (...xy) =>
  pen()
    .move(xy[0], xy[1])
    .line(...xy.slice(2))
    .close()
    .toString();
const box = (x, y, w, h) => poly(x, y, x + w, y, x + w, y + h, x, y + h);

// Outer and inner corner radii for a round letter in this box.
const round = (w, h, s, b, tall = 0.5) => {
  const X = Math.min(w / 2, h * 0.62),
    Y = Math.min(h * tall, w * 0.56),
    x = Math.max(1, X - s),
    y = Math.max(1, Math.min(h * tall - b, Math.max(Y - b, x * 1.25)));
  return { X, Y, x: Math.min(x, w / 2 - s), y };
};
// A ring: outside clockwise, inside the other way, so the middle stays open. Corners marked 0 are square.
const ring = (w, h, s, b, [tl, tr, br, bl] = [1, 1, 1, 1]) => {
  const { X, Y, x, y } = round(w, h, s, b),
    o = pen(),
    c = (on, v) => (on ? v : 0);
  o.move(c(tl, X), 0)
    .line(w - c(tr, X), 0)
    .turn(w, 0, w, c(tr, Y))
    .line(w, h - c(br, Y))
    .turn(w, h, w - c(br, X), h);
  o.line(c(bl, X), h)
    .turn(0, h, 0, h - c(bl, Y))
    .line(0, c(tl, Y))
    .turn(0, 0, c(tl, X), 0)
    .close();
  const l = s,
    r = w - s,
    t = b,
    u = h - b;
  o.move(l + c(tl, x), t)
    .turn(l, t, l, t + c(tl, y))
    .line(l, u - c(bl, y))
    .turn(l, u, l + c(bl, x), u);
  o.line(r - c(br, x), u)
    .turn(r, u, r, u - c(br, y))
    .line(r, t + c(tr, y))
    .turn(r, t, r - c(tr, x), t)
    .close();
  return o.toString();
};
/** Move a finished path: for letters made of two parts. Flips turn 6 into 9 and M into W. */
const place = (d, fx, fy) =>
  d.replace(
    /([MLC])([^MLCZ]*)/g,
    (_, c, nums) =>
      c +
      nums
        .trim()
        .split(' ')
        .map((v, i) => (i % 2 ? fy(+v) : fx(+v)).toFixed(2))
        .join(' '),
  );
const spin = (d, w, h) =>
  place(
    d,
    (x) => w - x,
    (y) => h - y,
  );

const G = {
  A(w, h, s, b) {
    const t = s * 1.02,
      a = w / 2 - t * 0.56,
      k = (w / 2 - t) / a,
      y1 = h * 0.63,
      y2 = y1 + b,
      l = (y) => t + (a * (h - y)) / h;
    const outer = poly(a, 0, w - a, 0, w, h, w - t, h, w - l(y2), y2, l(y2), y2, t, h, 0, h);
    return outer + poly(w / 2, h * (1 - k), l(y1), y1, w - l(y1), y1);
  },
  B(w, h, s, b) {
    return G.P(w, h, s, b, true);
  },
  C(w, h, s, b) {
    const { X, Y, x, y } = round(w, h, s, b, 0.36),
      t = h * 0.37,
      r = w - s;
    return pen()
      .move(w, t)
      .line(w, Y)
      .turn(w, 0, w - X, 0)
      .line(X, 0)
      .turn(0, 0, 0, Y)
      .line(0, h - Y)
      .turn(0, h, X, h)
      .line(w - X, h)
      .turn(w, h, w, h - Y)
      .line(w, h - t, r, h - t, r, h - b - y)
      .turn(r, h - b, r - x, h - b)
      .line(s + x, h - b)
      .turn(s, h - b, s, h - b - y)
      .line(s, b + y)
      .turn(s, b, s + x, b)
      .line(r - x, b)
      .turn(r, b, r, b + y)
      .line(r, t)
      .close()
      .toString();
  },
  D: (w, h, s, b) => ring(w, h, s, b, [0, 1, 1, 0]),
  E: (w, h, s, b) =>
    poly(
      0,
      0,
      w,
      0,
      w,
      b,
      s,
      b,
      s,
      (h - b) / 2,
      w * 0.92,
      (h - b) / 2,
      w * 0.92,
      (h + b) / 2,
      s,
      (h + b) / 2,
      s,
      h - b,
      w,
      h - b,
      w,
      h,
      0,
      h,
    ),
  F: (w, h, s, b) =>
    poly(0, 0, w, 0, w, b, s, b, s, h * 0.46, w * 0.92, h * 0.46, w * 0.92, h * 0.46 + b, s, h * 0.46 + b, s, h, 0, h),
  G(w, h, s, b) {
    const { X, Y, x, y } = round(w, h, s, b, 0.33),
      t = h * 0.35,
      r = w - s,
      g = h * 0.49;
    return pen()
      .move(w, t)
      .line(w, Y)
      .turn(w, 0, w - X, 0)
      .line(X, 0)
      .turn(0, 0, 0, Y)
      .line(0, h - Y)
      .turn(0, h, X, h)
      .line(w - X, h)
      .turn(w, h, w, h - Y)
      .line(w, g, w * 0.5, g, w * 0.5, g + b, r, g + b, r, h - b - y)
      .turn(r, h - b, r - x, h - b)
      .line(s + x, h - b)
      .turn(s, h - b, s, h - b - y)
      .line(s, b + y)
      .turn(s, b, s + x, b)
      .line(r - x, b)
      .turn(r, b, r, b + y)
      .line(r, t)
      .close()
      .toString();
  },
  H: (w, h, s, b) =>
    poly(
      0,
      0,
      s,
      0,
      s,
      (h - b) / 2,
      w - s,
      (h - b) / 2,
      w - s,
      0,
      w,
      0,
      w,
      h,
      w - s,
      h,
      w - s,
      (h + b) / 2,
      s,
      (h + b) / 2,
      s,
      h,
      0,
      h,
    ),
  I: (w, h) => box(0, 0, w, h),
  J(w, h, s, b) {
    const { X, Y, x, y } = round(w, h, s, b, 0.33),
      r = w - s,
      t = h * 0.35;
    return pen()
      .move(r, 0)
      .line(w, 0, w, h - Y)
      .turn(w, h, w - X, h)
      .line(X, h)
      .turn(0, h, 0, h - Y)
      .line(0, h - t, s, h - t, s, h - b - y)
      .turn(s, h - b, s + x, h - b)
      .line(r - x, h - b)
      .turn(r, h - b, r, h - b - y)
      .close()
      .toString();
  },
  K(w, h, s) {
    const t = s * 1.04,
      y2 = h * 0.66,
      m = y2 / (w - s),
      y1 = m * (w - t - s),
      ya = h * 0.32,
      xr = w - ya / m;
    return (
      box(0, 0, s, h) + poly(w - t, 0, w, 0, s * 0.98, y2, s * 0.98, y1) + poly(xr - t, ya, xr, ya, w, h, w - t, h)
    );
  },
  L: (w, h, s, b) => poly(0, 0, s, 0, s, h - b, w, h - b, w, h, 0, h),
  M(w, h, s) {
    const a = s * 1.02,
      T = s * 0.86,
      n = s * 0.3,
      m = (w / 2 - n - a + T) / h,
      y0 = (s - a + T) / m;
    return poly(
      0,
      0,
      a,
      0,
      w / 2,
      (w / 2 - a) / m,
      w - a,
      0,
      w,
      0,
      w,
      h,
      w - s,
      h,
      w - s,
      y0,
      w / 2 + n,
      h,
      w / 2 - n,
      h,
      s,
      y0,
      s,
      h,
      0,
      h,
    );
  },
  N(w, h, s) {
    const a = s * 1.02,
      y = h / (1 + (s * 0.92) / Math.max(1, w - 2 * s));
    return poly(0, 0, a, 0, w - s, y, w - s, 0, w, 0, w, h, w - a, h, s, h - y, s, h, 0, h);
  },
  O: (w, h, s, b) => ring(w, h, s, b),
  // P, B and R share a stem and a top bowl; `foot` closes the lower bowl for B
  P(w, h, s, b, foot = false) {
    const j = h * (foot ? 0.485 : 0.56),
      bowl = place(
        ring(w, j + b / 2, s, b, [0, 1, 1, 0]),
        (x) => x,
        (y) => y,
      );
    if (!foot) return bowl + box(0, j, s, h - j);
    return (
      bowl +
      place(
        ring(w, h - j + b / 2, s, b, [0, 1, 1, 0]),
        (x) => x,
        (y) => y + j - b / 2,
      )
    );
  },
  Q: (w, h, s, b) => ring(w, h, s, b) + poly(w * 0.5, h * 0.72, w * 0.5 + s, h * 0.72, w, h * 1.04, w - s, h * 1.04),
  R(w, h, s, b) {
    const j = h * 0.52,
      top = ring(w, j + b / 2, s, b, [0, 1, 1, 0]),
      q = Math.min((w - s) * 0.42, h * 0.12),
      r = w - s,
      i = Math.min(q, r - s);
    const leg = pen()
      .move(s * 0.9, j - b / 2)
      .line(w - q, j - b / 2)
      .turn(w, j, w, j + q)
      .line(w, h, r, h, r, j + b / 2 + i * 0.8)
      .turn(r, j + b / 2, r - i, j + b / 2)
      .line(s * 0.9, j + b / 2)
      .close()
      .toString();
    return top + leg + box(0, 0, s, h);
  },
  S(w, h, s, b) {
    const { X, Y, x, y } = round(w, h, s, b, 0.3),
      t = h * 0.31,
      r = w - s;
    const e = Math.min(b * 0.62, h * 0.12),
      q = Math.max(0, Math.min(h * 0.14, w * 0.62)),
      up = Math.max(b + y, h / 2 - q - e),
      lo = Math.max(Y, h / 2 - q + e * 0.6);
    const half = (o, f) => {
      // the letter is the same upside down, so draw one half twice
      const [px, py] = f ? [(v) => v, (v) => v] : [(v) => w - v, (v) => h - v],
        L = (a, c) => o.line(px(a), py(c)),
        Tn = (a, c, d, g) => o.turn(px(a), py(c), px(d), py(g));
      L(w, t);
      L(w, Y);
      Tn(w, 0, w - X, 0);
      L(X, 0);
      Tn(0, 0, 0, Y);
      L(0, lo);
      o.bend(px(r), py(h - up));
      L(r, h - b - y);
      Tn(r, h - b, r - x, h - b);
      L(s + x, h - b);
      Tn(s, h - b, s, h - b - y);
      L(s, h - t);
    };
    const o = pen().move(r, t);
    half(o, true);
    half(o, false);
    return o.close().toString();
  },
  T: (w, h, s, b) => poly(0, 0, w, 0, w, b, (w + s) / 2, b, (w + s) / 2, h, (w - s) / 2, h, (w - s) / 2, b, 0, b),
  U(w, h, s, b) {
    const { X, Y, x, y } = round(w, h, s, b),
      r = w - s;
    return pen()
      .move(0, 0)
      .line(s, 0, s, h - b - y)
      .turn(s, h - b, s + x, h - b)
      .line(r - x, h - b)
      .turn(r, h - b, r, h - b - y)
      .line(r, 0, w, 0, w, h - Y)
      .turn(w, h, w - X, h)
      .line(X, h)
      .turn(0, h, 0, h - Y)
      .close()
      .toString();
  },
  V(w, h, s) {
    const t = s * 1.04,
      n = t * 0.52;
    return poly(0, 0, t, 0, w / 2, ((w / 2 - t) * h) / (w / 2 - n), w - t, 0, w, 0, w / 2 + n, h, w / 2 - n, h);
  },
  W(w, h, s) {
    const v = (w + s * 1.04) / 2,
      one = G.V(v, h, s);
    return (
      one +
      place(
        one,
        (x) => x + w - v,
        (y) => y,
      )
    );
  },
  X(w, h, s) {
    const t = s * 1.12;
    return poly(0, 0, t, 0, w, h, w - t, h) + poly(w - t, 0, w, 0, t, h, 0, h);
  },
  Y(w, h, s) {
    const t = s * 1.02,
      j = h * 0.6,
      m = (w - s) / 2 / j;
    return poly(
      0,
      0,
      t,
      0,
      w / 2,
      (w / 2 - t) / m,
      w - t,
      0,
      w,
      0,
      (w + s) / 2,
      j,
      (w + s) / 2,
      h,
      (w - s) / 2,
      h,
      (w - s) / 2,
      j,
    );
  },
  Z(w, h, s, b) {
    const t = s * 1.16;
    return poly(0, 0, w, 0, w, b, t, h - b, w, h - b, w, h, 0, h, 0, h - b, w - t, b, 0, b);
  },
  0: (w, h, s, b) => ring(w, h, s, b),
  1: (w, h, s, b) => poly(w - s, 0, w, 0, w, h, w - s, h, w - s, b * 1.6, 0, b * 1.9, 0, b * 0.9),
  2(w, h, s, b) {
    const { X, Y, x, y } = round(w, h, s, b),
      r = w - s,
      t = Math.max(Y, h * 0.3),
      m = Math.max(Y, h * 0.36);
    return pen()
      .move(0, t)
      .line(0, Y)
      .turn(0, 0, X, 0)
      .line(w - X, 0)
      .turn(w, 0, w, Y)
      .line(w, m)
      .bend(s * 1.1, h - b)
      .line(w, h - b, w, h, 0, h, 0, h - b)
      .line(0, h - b * 1.1)
      .bend(r, Math.max(b + y, m - b * 0.4))
      .line(r, b + y)
      .turn(r, b, r - x, b)
      .line(s + x, b)
      .turn(s, b, s, b + y)
      .line(s, t)
      .close()
      .toString();
  },
  3(w, h, s, b) {
    // a B whose stem has been cut away
    const { X, Y, x, y } = round(w, h / 2 + b / 2, s, b, 0.5),
      t = h * 0.27,
      r = w - s,
      m = h / 2,
      q = Math.min(Y, m - Y),
      n = Math.min(X * 0.4, q);
    return pen()
      .move(0, t)
      .line(0, Y)
      .turn(0, 0, X, 0)
      .line(w - X, 0)
      .turn(w, 0, w, Y)
      .line(w, m - q)
      .turn(w, m, w - n, m)
      .turn(w, m, w, m + q)
      .line(w, h - Y)
      .turn(w, h, w - X, h)
      .line(X, h)
      .turn(0, h, 0, h - Y)
      .line(0, h - t, s, h - t, s, h - b - y)
      .turn(s, h - b, s + x, h - b)
      .line(r - x, h - b)
      .turn(r, h - b, r, h - b - y)
      .line(r, m + b / 2 + y)
      .turn(r, m + b / 2, r - x, m + b / 2)
      .line(w * 0.3, m + b / 2, w * 0.3, m - b / 2)
      .line(r - x, m - b / 2)
      .turn(r, m - b / 2, r, m - b / 2 - y)
      .line(r, b + y)
      .turn(r, b, r - x, b)
      .line(s + x, b)
      .turn(s, b, s, b + y)
      .line(s, t)
      .close()
      .toString();
  },
  4: (w, h, s, b) =>
    poly(
      w * 0.86 - s,
      0,
      w * 0.86,
      0,
      w * 0.86,
      h * 0.62,
      w,
      h * 0.62,
      w,
      h * 0.62 + b,
      w * 0.86,
      h * 0.62 + b,
      w * 0.86,
      h,
      w * 0.86 - s,
      h,
      w * 0.86 - s,
      h * 0.62 + b,
      0,
      h * 0.62 + b,
      0,
      h * 0.62,
      w * 0.86 - s * 1.5,
      0,
    ) + poly(w * 0.86 - s, h * 0.62, w * 0.86 - s, h * 0.2, s * 0.85, h * 0.62),
  5(w, h, s, b) {
    const m = h * 0.38,
      { X, Y, x, y } = round(w, h - m, s, b),
      r = w - s,
      u = h - b;
    return pen()
      .move(0, 0)
      .line(w * 0.95, 0, w * 0.95, b, s, b, s, m, w - X, m)
      .turn(w, m, w, m + Y)
      .line(w, h - Y)
      .turn(w, h, w - X, h)
      .line(X, h)
      .turn(0, h, 0, h - Y)
      .line(0, h * 0.74, s, h * 0.74, s, u - y)
      .turn(s, u, s + x, u)
      .line(r - x, u)
      .turn(r, u, r, u - y)
      .line(r, m + b + y)
      .turn(r, m + b, r - x, m + b)
      .line(0, m + b)
      .close()
      .toString();
  },
  6(w, h, s, b) {
    const m = h * 0.4;
    return (
      place(
        ring(w, h - m, s, b),
        (x) => x,
        (y) => y + m,
      ) +
      pen()
        .move(0, h - (h - m) / 2)
        .line(0, Math.min(h / 2, w * 0.56))
        .turn(0, 0, w / 2, 0)
        .line(w * 0.92, 0, w * 0.92, b, s + (w / 2 - s), b)
        .turn(s, b, s, b + (w / 2 - s))
        .line(s, h - (h - m) / 2)
        .close()
        .toString()
    );
  },
  7: (w, h, s, b) => poly(0, 0, w, 0, w, b, w * 0.3 + s, h, w * 0.3 - s * 0.1, h, w - s * 1.15, b, 0, b),
  8(w, h, s, b) {
    const j = h * 0.485;
    return (
      ring(w, j + b / 2, s, b) +
      place(
        ring(w, h - j + b / 2, s, b),
        (x) => x,
        (y) => y + j - b / 2,
      )
    );
  },
  9: (w, h, s, b) => spin(G[6](w, h, s, b), w, h),
  '.': (w, h) => box(0, h - w, w, w),
  ',': (w, h) => poly(0, h - w, w, h - w, w, h, w * 0.45, h + w * 0.55, 0, h + w * 0.55, w * 0.4, h, 0, h),
  '!': (w, h) => poly(0, 0, w, 0, w * 0.88, h - w * 1.5, w * 0.12, h - w * 1.5) + box(0, h - w, w, w),
  '’': (w) => poly(0, 0, w, 0, w, w, w * 0.45, w * 1.55, 0, w * 1.55, w * 0.4, w, 0, w),
  '-': (w, h, s, b) => box(0, (h - b) / 2, w, b),
};
export const glyph = (ch, w, h, s, b) => {
  if (!G[ch]) throw new Error(`beams.js has no "${ch}"`);
  return G[ch](w, h, s, b);
};

// How wide each letter wants to be next to an O. Letters in THIN are one beam wide whatever the word does.
const WIDE = {
  M: 1.42,
  W: 1.42,
  N: 1.05,
  A: 1.08,
  V: 1.04,
  X: 1.06,
  K: 1.06,
  Y: 1.04,
  E: 0.88,
  F: 0.84,
  L: 0.82,
  T: 0.92,
  J: 0.86,
  Z: 0.94,
  1: 0.62,
  '-': 0.6,
};
const THIN = new Set(['I', '.', ',', '!', '’']);
// Letters with an open side may step into each other: fractions of a beam.
const KERN = {
  LL: 0,
  LT: -0.5,
  LY: -0.5,
  AY: -0.4,
  YA: -0.4,
  AV: -0.4,
  VA: -0.4,
  AT: -0.3,
  TA: -0.3,
  'L.': 0,
  'Y.': -0.7,
  'T.': -0.6,
  'P.': -0.5,
};

/** Set a word so its ink touches every side of a W × H room. Returns { letters: [{ ch, x, w, d }], s, b }. */
export function setWord(text, W, H, { weight = 0.36, gap = 12, thin = {}, swell = null } = {}) {
  const chars = [...text],
    wide = chars.map((c, i) => (THIN.has(c) ? 0 : (WIDE[c] ?? 1)) * (swell ? swell(i) : 1)),
    sum = wide.reduce((a, b) => a + b, 0);
  const beams = chars.map((c, i) => (THIN.has(c) ? (thin[i] ?? 1) : 0)).reduce((a, b) => a + b, 0),
    kern = chars.map((c, i) => KERN[c + chars[i + 1]] ?? 0),
    kerned = kern.reduce((a, b) => a + b, 0);
  const free = W - gap * (chars.length - 1);
  let s = (weight * free) / (sum + (beams + kerned) * weight);
  s = Math.min(s, H * 0.3);
  if (!sum) s = free / beams; // a lone I is all beam
  const u = sum ? (free - (beams + kerned) * s) / sum : 0,
    b = Math.min(s * 0.8, H * 0.19);
  let x = 0;
  const letters = chars.map((ch, i) => {
    const w = THIN.has(ch) ? s * (thin[i] ?? 1) : u * wide[i],
      o = { ch, x, w, d: glyph(ch, Math.max(0.5, w), H, s, b) };
    x += w + gap + kern[i] * s;
    return o;
  });
  return { letters, s, b };
}
