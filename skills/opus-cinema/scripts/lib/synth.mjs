// Offline sound studio. Every voice is synthesised from maths, so a film's audio is original and licence-free.
// Convention that keeps picture and sound together: `at` is always the moment you want to HEAR it.
// A whoosh peaks at `at`, a riser ends at `at`, a reverse swell lands at `at`. Pre-roll is worked out for you.
import { rng, clamp, lerp } from '../../engine/motion.js';

export const SR = 48000;
const TAU = Math.PI * 2;
const db = (x) => 10 ** (x / 20);

// ------------------------------------------------------------------ pitch
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midi(n) {
  if (typeof n === 'number') return n;
  const m = /^([A-Ga-g])([#b]*)(-?\d+)$/.exec(n);
  if (!m) throw new Error(`Bad note "${n}" (use A4, C#3, Eb2)`);
  return PC[m[1].toLowerCase()] + [...m[2]].reduce((s, c) => s + (c === '#' ? 1 : -1), 0) + (+m[3] + 1) * 12;
}
export const hz = (n) => 440 * 2 ** ((midi(n) - 69) / 12);
const QUAL = {
  '': [0, 4, 7],
  maj: [0, 4, 7],
  m: [0, 3, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  5: [0, 7],
  6: [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  9: [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  m11: [0, 3, 7, 10, 14, 17],
  '7sus4': [0, 5, 7, 10],
  '6/9': [0, 4, 7, 9, 14],
};
/** "Dm9", "F#maj7", "C/E" → midi notes around an octave, spread so the low end stays clear. */
export function chord(name, octave = 3, { spread = true } = {}) {
  const [main, bass] = /\/[A-G]/.test(name) ? name.split(/\/(?=[A-G])/) : [name],
    m = /^([A-G][#b]?)(.*)$/.exec(main);
  if (!m || !(m[2] in QUAL))
    throw new Error(`Unknown chord "${name}". Qualities: ${Object.keys(QUAL).filter(Boolean).join(' ')}`);
  const root = midi(m[1] + octave),
    n = QUAL[m[2]].map((i) => root + i);
  if (spread && n.length >= 3) n[1] += 12; // open the third up an octave: fuller, less muddy
  if (bass) n.unshift(midi(bass + (octave - 1)));
  return n.sort((a, b) => a - b);
}

// ------------------------------------------------------------------ building blocks
const buf = (sec) => new Float32Array(Math.max(1, Math.ceil(sec * SR)));
const blep = (p, d) => (p < d ? ((p /= d), p + p - p * p - 1) : p > 1 - d ? ((p = (p - 1) / d), p * p + p + p + 1) : 0);
const saw = (p, d) => 2 * p - 1 - blep(p, d);
const adsr = (t, dur, a, d, s, r) =>
  (t < a ? t / a : t < a + d ? lerp(1, s, (t - a) / d) : s) *
  (t > dur ? Math.exp((-(t - dur) / Math.max(r, 1e-4)) * 4.6) : 1);
function svf() {
  let a = 0,
    b = 0;
  const o = { lp: 0, bp: 0, hp: 0 };
  return (x, fc, q = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(fc, SR * 0.45)) / SR),
      k = 1 / q,
      h = (x - (k + g) * a - b) / (1 + g * (g + k)),
      bp = g * h + a,
      lp = g * bp + b;
    a = g * h + bp;
    b = g * bp + lp;
    o.lp = lp;
    o.bp = bp;
    o.hp = h;
    return o;
  };
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const sh = Math.tanh;
const TBL = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((TAU * i) / 4096));
const fsin = (p) => {
  const x = (p - Math.floor(p)) * 4096,
    i = x | 0;
  return TBL[i] + (TBL[i + 1] - TBL[i]) * (x - i);
}; // p in turns

// ------------------------------------------------------------------ pitched voices: (freq, dur, o, r) → Float32Array or [L, R]
export const voices = {
  sub(f, dur) {
    const b = buf(dur + 0.25);
    let p = 0;
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      p += f / SR;
      b[i] = sh(1.3 * Math.sin(TAU * p)) * adsr(t, dur, 0.012, 0.1, 0.9, 0.18) * 0.8;
    }
    return b;
  },
  bass(f, dur, { bright = 0.5 } = {}) {
    const b = buf(dur + 0.3),
      fl = svf();
    let p = 0,
      q = 0.3;
    for (let i = 0; i < b.length; i++) {
      const t = i / SR,
        d = f / SR;
      p = (p + d) % 1;
      q = (q + d * 1.006) % 1;
      const x = 0.5 * saw(p, d) + 0.4 * saw(q, d) + 0.5 * Math.sin(TAU * p);
      b[i] =
        sh(1.6 * fl(x, 120 + f * 2 + (300 + 2600 * bright) * Math.exp(-t * 7), 1.1).lp) *
        adsr(t, dur, 0.006, 0.15, 0.75, 0.12) *
        0.55;
    }
    return b;
  },
  /** Slow, wide, breathing. The bed under almost anything. */
  pad(f, dur, { bright = 0.35, attack = 0.9, release = 1.4 } = {}, r) {
    const n = Math.ceil((dur + release * 1.3) * SR),
      L = new Float32Array(n),
      R = new Float32Array(n),
      a = svf(),
      b = svf(),
      m0 = r() * 6,
      e = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      e[i] = Math.min(1, t / attack) ** 1.6 * (t > dur ? Math.exp((-(t - dur) / release) * 3.2) : 1);
    }
    for (let k = 0; k < 6; k++) {
      let p = r();
      const dt = 2 ** (((k - 2.5) * 0.09) / 12),
        pr = k / 5,
        pl = 1 - pr,
        m = r() * 6;
      for (let i = 0, d = 0; i < n; i++) {
        if ((i & 63) === 0) d = (f * dt * (1 + 0.0015 * Math.sin((i / SR) * 2.2 + m))) / SR;
        p += d;
        if (p >= 1) p -= 1;
        const x = saw(p, d) * 0.5 + fsin(p) * 0.5;
        L[i] += x * pl;
        R[i] += x * pr;
      }
    }
    for (let i = 0, lfo = 0; i < n; i++) {
      if ((i & 63) === 0) lfo = 0.65 + 0.35 * Math.sin((i / SR) * 1.32 + m0);
      const fc = 260 + (500 + 3200 * bright) * lfo * e[i];
      L[i] = a(L[i], fc, 0.6).lp * e[i] * 0.42;
      R[i] = b(R[i], fc * 1.04, 0.6).lp * e[i] * 0.42;
    }
    return [L, R];
  },
  strings(f, dur, { attack = 0.5, release = 0.7, bright = 0.5 } = {}, r) {
    const n = Math.ceil((dur + release * 1.4) * SR),
      L = new Float32Array(n),
      R = new Float32Array(n),
      v = [...Array(5)].map((_, i) => ({
        p: r(),
        dt: 1 + (r() - 0.5) * 0.006,
        pan: 0.15 + i * 0.175,
        m: r() * 6,
        s: 4.8 + r() * 0.9,
      })),
      a = svf(),
      b = svf(),
      h1 = svf(),
      h2 = svf();
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let l = 0,
        q = 0;
      for (const o of v) {
        const d = (f * o.dt * (1 + 0.004 * Math.min(1, t / 0.6) * Math.sin(TAU * o.s * t + o.m))) / SR;
        o.p = (o.p + d) % 1;
        const x = saw(o.p, d);
        l += x * (1 - o.pan);
        q += x * o.pan;
      }
      const e = Math.min(1, t / attack) ** 1.3 * (t > dur ? Math.exp((-(t - dur) / release) * 4) : 1),
        fc = 700 + 4200 * bright * e;
      L[i] = h1(a(l, fc, 0.7).lp, 140, 0.7).hp * e * 0.17;
      R[i] = h2(b(q, fc, 0.7).lp, 140, 0.7).hp * e * 0.17;
    }
    return [L, R];
  },
  /** Karplus-Strong string: harp, nylon guitar, kalimba-ish when bright is low */
  pluck(f, dur, { bright = 0.55, decay = 1 } = {}, r) {
    const b = buf(Math.max(dur, 0.3) + 1.6 * decay),
      N = SR / f,
      n = Math.floor(N),
      fr = N - n,
      d = new Float32Array(n + 2);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const w = r() * 2 - 1;
      lp += (0.12 + 0.75 * bright) * (w - lp);
      d[i] = lp;
    }
    let i0 = 0,
      last = 0;
    const g = 0.5 ** (1 / (f * 0.55 * decay));
    for (let i = 0; i < b.length; i++) {
      const a = d[i0],
        c = d[(i0 + 1) % (n + 1)],
        y = lerp(a, c, fr),
        k = 0.5 + 0.48 * bright;
      const z = g * (k * y + (1 - k) * last);
      last = y;
      d[i0] = z;
      i0 = (i0 + 1) % (n + 1);
      b[i] = y * 0.75 * Math.min(1, i / 40) * (i > b.length - 2400 ? (b.length - i) / 2400 : 1);
    }
    return b;
  },
  /** Felt piano: soft hammer, inharmonic partials, a little key noise */
  piano(f, dur, { bright = 0.4, vel = 0.7 } = {}, r) {
    const b = buf(Math.max(dur, 0.2) + 1.1),
      n = b.length;
    for (let k = 1; k <= 12; k++) {
      const w = (TAU * f * k * Math.sqrt(1 + 0.00038 * k * k * (f / 220))) / SR;
      if (w > 2.6) break;
      const A = (0.26 / k ** (1.35 + 1.1 * (1 - bright) + 0.5 * (1 - vel))) * (k % 7 === 0 ? 0.3 : 1),
        d = 3.6 / (1 + 0.42 * k) / Math.sqrt(f / 220),
        g1 = Math.exp(-1 / (d * 0.35 * SR)),
        g2 = Math.exp(-1 / (d * SR));
      let e1 = 0.72,
        e2 = 0.28;
      for (const [w1, amp, ph] of [
        [w, A, r() * 6],
        [w * (1 + (r() - 0.5) * 0.0007), A * 0.6, 0],
      ]) {
        // two strings per note, rotated as phasors
        let s = Math.sin(ph),
          c = Math.cos(ph);
        const cw = Math.cos(w1),
          sw = Math.sin(w1);
        e1 = 0.72;
        e2 = 0.28;
        for (let i = 0; i < n; i++) {
          b[i] += amp * s * (e1 + e2);
          const q = s * cw + c * sw;
          c = c * cw - s * sw;
          s = q;
          e1 *= g1;
          e2 *= g2;
        }
      }
    }
    let nz = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if (t < 0.12) {
        nz += 0.08 * (r() * 2 - 1 - nz);
        b[i] += nz * 0.9 * Math.exp(-t * 60);
      }
      b[i] *= Math.min(1, t / 0.004) * (t > dur ? Math.exp(-(t - dur) * 5) : 1);
    }
    return b;
  },
  keys(f, dur, { bright = 0.4 } = {}) {
    const b = buf(dur + 0.9);
    for (let i = 0; i < b.length; i++) {
      const t = i / SR,
        m =
          Math.sin(TAU * f * 14 * t) * 0.25 * bright * Math.exp(-t * 14) +
          Math.sin(TAU * f * t) * (0.3 + 1.1 * bright) * Math.exp(-t * 2.6);
      b[i] =
        Math.sin(TAU * f * t + m) *
        Math.min(1, t / 0.003) *
        Math.exp(-t * 0.9) *
        (t > dur ? Math.exp(-(t - dur) * 7) : 1) *
        0.42 *
        (1 + 0.12 * Math.sin(TAU * 4.6 * t));
    }
    return b;
  },
  bell(f, dur, { release = 2.6 } = {}) {
    const b = buf(dur + release),
      P = [
        [1, 1, 2.4],
        [2.0, 0.6, 1.7],
        [2.76, 0.45, 1.2],
        [5.4, 0.25, 0.6],
        [8.93, 0.12, 0.3],
      ];
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      let s = 0;
      for (const [m, a, d] of P) if (f * m < 18000) s += a * Math.sin(TAU * f * m * t) * Math.exp(-t / d);
      b[i] = s * 0.2 * Math.min(1, t / 0.002) * Math.min(1, (b.length - i) / 4800);
    }
    return b;
  },
  marimba(f, dur) {
    const b = buf(0.9);
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      b[i] =
        0.6 *
        (Math.sin(TAU * f * t) * Math.exp(-t * 6) +
          0.3 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 18) +
          0.12 * Math.sin(TAU * f * 9.2 * t) * Math.exp(-t * 40)) *
        Math.min(1, t / 0.0015);
    }
    return b;
  },
  /** Dark evolving tone for tension and openings */
  drone(f, dur, { bright = 0.3 } = {}, r) {
    const n = Math.ceil((dur + 1.5) * SR),
      L = new Float32Array(n),
      R = new Float32Array(n),
      a = svf(),
      b = svf();
    let p = 0,
      q = 0,
      s = 0,
      nz = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR,
        d = f / SR;
      p = (p + d) % 1;
      q = (q + d * 1.0037) % 1;
      s = (s + d * 0.5) % 1;
      nz += 0.02 * (r() * 2 - 1 - nz);
      const x = 0.4 * saw(p, d) + 0.5 * Math.sin(TAU * s),
        y = 0.4 * saw(q, d) + 0.5 * Math.sin(TAU * s),
        e = Math.min(1, t / 1.6) * (t > dur ? Math.exp(-(t - dur) * 2.5) : 1),
        fc = 90 + 900 * bright * (0.5 + 0.5 * Math.sin(TAU * 0.07 * t + 1)) + 60;
      L[i] = a(x + nz * 1.5, fc, 1.4).lp * e * 0.42;
      R[i] = b(y - nz * 1.5, fc * 1.1, 1.4).lp * e * 0.42;
    }
    return [L, R];
  },
  lead(f, dur, { bright = 0.5 } = {}) {
    const b = buf(dur + 0.3),
      fl = svf();
    let p = 0;
    for (let i = 0; i < b.length; i++) {
      const t = i / SR,
        d = (f * (1 + 0.004 * Math.sin(TAU * 5.4 * t) * Math.min(1, t * 2))) / SR;
      p = (p + d) % 1;
      b[i] =
        fl(0.6 * saw(p, d) + 0.4 * (p < 0.5 ? 1 : -1), 600 + 5200 * bright, 0.9).lp *
        adsr(t, dur, 0.012, 0.2, 0.7, 0.18) *
        0.7;
    }
    return b;
  },
};

// ------------------------------------------------------------------ drums: (o, r)
const noiseHit = (dur, fc, q, mode, d, r, a = 0.001) => {
  const b = buf(dur),
    f = svf();
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] =
      f(r() * 2 - 1, typeof fc === 'function' ? fc(t) : fc, q)[mode] * env(t, a, d) * Math.min(1, (b.length - i) / 200);
  }
  return b;
};
const sumOf = (...bs) => {
  const o = new Float32Array(Math.max(...bs.map((b) => b.length)));
  for (const b of bs) for (let i = 0; i < b.length; i++) o[i] += b[i];
  return o;
};
const scale = (b, g) => b.map((v) => v * g);
export const drums = {
  kick({ punch = 0.6, tail = 0.28, tune = 48 } = {}, r) {
    const b = buf(tail * 3 + 0.1);
    let p = 0;
    for (let i = 0; i < b.length; i++) {
      const t = i / SR,
        f = tune + 130 * Math.exp(-t * 38) + 420 * punch * Math.exp(-t * 190);
      p += f / SR;
      b[i] = sh(1.8 * Math.sin(TAU * p) * env(t, 0.0008, tail)) * 0.9;
    }
    return sumOf(b, scale(noiseHit(0.012, 3800, 0.8, 'lp', 0.003, r), 0.35 * punch));
  },
  snare(_, r) {
    const b = buf(0.32);
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      b[i] = 0.45 * (Math.sin(TAU * 188 * t) + 0.6 * Math.sin(TAU * 331 * t)) * Math.exp(-t * 26);
    }
    return sumOf(b, scale(noiseHit(0.32, 2100, 0.6, 'hp', 0.065, r), 0.42));
  },
  clap(_, r) {
    const o = buf(0.4);
    [0, 0.011, 0.022, 0.03].forEach((d, k) => {
      const h = noiseHit(k === 3 ? 0.3 : 0.02, 1350, 1.3, 'bp', k === 3 ? 0.07 : 0.006, r),
        s = Math.floor(d * SR);
      for (let i = 0; i < h.length && i + s < o.length; i++) o[i + s] += h[i] * 0.9;
    });
    return o;
  },
  hat({ open = 0 } = {}, r) {
    return scale(noiseHit(open ? 0.5 : 0.09, 8200, 0.7, 'hp', open ? 0.14 : 0.022, r), 0.3);
  },
  shaker(_, r) {
    return scale(noiseHit(0.13, 5600, 1.1, 'bp', 0.035, r, 0.022), 0.4);
  },
  rim(_, r) {
    const b = buf(0.08);
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      b[i] = 0.5 * (Math.sin(TAU * 1720 * t) + Math.sin(TAU * 455 * t)) * Math.exp(-t * 95);
    }
    return sumOf(b, scale(noiseHit(0.01, 4000, 1, 'bp', 0.002, r), 0.4));
  },
  tom({ tune = 90 } = {}, r) {
    const b = buf(0.7);
    let p = 0;
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      p += (tune + tune * 0.7 * Math.exp(-t * 26)) / SR;
      b[i] = sh(1.4 * Math.sin(TAU * p) * Math.exp(-t * 7.5)) * 0.75;
    }
    return sumOf(b, scale(noiseHit(0.05, 900, 0.8, 'lp', 0.014, r), 0.5));
  },
  /** Big cinematic drum: several players hitting almost together */
  boom({ tune = 46 } = {}, r) {
    const o = buf(2.4);
    for (let k = 0; k < 4; k++) {
      const s = Math.floor(r() * 0.014 * SR),
        tn = tune * (1 + (r() - 0.5) * 0.06);
      let p = 0;
      const f = svf();
      for (let i = 0; i + s < o.length; i++) {
        const t = i / SR;
        p += (tn + tn * 1.5 * Math.exp(-t * 24)) / SR;
        o[i + s] +=
          (sh(1.7 * Math.sin(TAU * p) * Math.exp(-t * 2.6)) +
            0.5 * f(r() * 2 - 1, 260 + 900 * Math.exp(-t * 30), 0.7).lp * Math.exp(-t * 11)) *
          0.32;
      }
    }
    return o;
  },
};

// ------------------------------------------------------------------ effects. Each returns { audio, peak } where peak = seconds from start to the moment that matters.
const stereo = (sec, fn) => {
  const n = Math.ceil(sec * SR),
    L = new Float32Array(n),
    R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [l, r] = fn(i / SR, i);
    L[i] = l;
    R[i] = r;
  }
  return [L, R];
};
export const fx = {
  /** Air moving past the lens. size: 0 = finger swish, 1 = scene change. pan: [from, to] -1..1 */
  whoosh({ dur = 0.7, size = 0.5, pan = [-0.7, 0.7], peak = 0.55 } = {}, r) {
    const a = svf(),
      b = svf(),
      c = svf(),
      pk = dur * peak,
      fc = lerp(2600, 900, size);
    return {
      peak: pk,
      audio: stereo(dur, (t) => {
        const k =
            t < pk ? (t / pk) ** 2.4 : Math.exp(-((t - pk) / (dur - pk)) * 4.2) * (1 - ((t - pk) / (dur - pk)) ** 4),
          n = r() * 2 - 1,
          f = fc * (0.35 + 1.5 * k),
          x = a(n, f, 1.5).bp * 0.9 + b(n, f * 0.32, 0.9).bp * size * 1.1 + c(n, f * 3, 0.8).bp * 0.22,
          p = lerp(pan[0], pan[1], t / dur);
        return [x * k * Math.cos(((p + 1) * Math.PI) / 4), x * k * Math.sin(((p + 1) * Math.PI) / 4)];
      }),
    };
  },
  /** Tension that must be answered: put the hit, the cut or silence exactly at `at` */
  riser({ dur = 2.5, from = 'C3', semis = 12, noise = 0.6 } = {}, r) {
    const a = svf(),
      b = svf();
    let p = 0,
      q = 0.4;
    const f0 = hz(from);
    return {
      peak: dur,
      audio: stereo(dur + 0.03, (t) => {
        const k = clamp(t / dur),
          f = f0 * 2 ** ((semis * k ** 1.7) / 12),
          d = f / SR;
        p = (p + d) % 1;
        q = (q + d * 1.011) % 1;
        const e = k ** 2.2 * (t > dur ? Math.max(0, 1 - (t - dur) / 0.03) : 1),
          n = r() * 2 - 1,
          tr = 0.75 + 0.25 * Math.sin(TAU * t * (4 + 14 * k * k)),
          nz = a(n, 500 + 7500 * k ** 2, 1).bp * noise;
        return [
          (b(saw(p, d), 400 + 5000 * k, 0.8).lp * 0.35 * tr + nz) * e * 0.7,
          (saw(q, d) * 0.16 * k * tr + nz) * e * 0.7,
        ];
      }),
    };
  },
  /** Reverse cymbal / reverse reverb swell into a moment */
  swell({ dur = 1.4 } = {}, r) {
    const a = svf(),
      b = svf();
    return {
      peak: dur,
      audio: stereo(dur + 0.04, (t) => {
        const k = clamp(t / dur),
          e = Math.exp((k - 1) * 5) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.04) : 1);
        return [a(r() * 2 - 1, 5200, 0.5).hp * e * 0.32, b(r() * 2 - 1, 5600, 0.5).hp * e * 0.32];
      }),
    };
  },
  /** Weight. For the one or two moments that earn it */
  impact({ size = 0.7, bright = 0.4 } = {}, r) {
    const a = svf(),
      b = svf(),
      T = 1 + 2.4 * size;
    let p = 0;
    return {
      peak: 0.004,
      audio: stereo(T, (t) => {
        p += (36 + 95 * Math.exp(-t * 15)) / SR;
        const s = sh(2 * Math.sin(TAU * p) * Math.exp(-t * lerp(6, 1.7, size))) * 0.75,
          e = Math.exp(-t * 16),
          fade = Math.min(1, (T - t) * 8);
        return [
          (s + a(r() * 2 - 1, 300 + 5000 * bright * e, 0.7).lp * e * 0.8) * fade,
          (s + b(r() * 2 - 1, 280 + 5200 * bright * e, 0.7).lp * e * 0.8) * fade,
        ];
      }),
    };
  },
  drop({ dur = 1.6, from = 110, to = 30 } = {}) {
    let p = 0;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        p += (to + (from - to) * Math.exp(-t * 3.4)) / SR;
        const x =
          sh(1.6 * Math.sin(TAU * p)) * Math.min(1, t / 0.006) * Math.exp(-t * 1.7) * Math.min(1, (dur - t) * 10) * 0.8;
        return [x, x];
      }),
    };
  },
  click({ tone = 0.5 } = {}, r) {
    const a = svf();
    return {
      peak: 0.001,
      audio: stereo(0.05, (t) => {
        const x =
          a(r() * 2 - 1, 1800 + 3600 * tone, 3).bp * Math.exp(-t * 420) * 0.62 +
          Math.sin(TAU * (900 + 1500 * tone) * t) * Math.exp(-t * 300) * 0.35;
        return [x, x];
      }),
    };
  },
  tick(_, r) {
    return {
      peak: 0.001,
      audio: stereo(0.03, (t) => {
        const x = Math.sin(TAU * 3900 * t) * Math.exp(-t * 520) * 0.4 + (r() - 0.5) * Math.exp(-t * 1800) * 0.4;
        return [x, x];
      }),
    };
  },
  pop({ tone = 0.5 } = {}) {
    let p = 0;
    return {
      peak: 0.012,
      audio: stereo(0.14, (t) => {
        p += (260 + 520 * tone + 700 * tone * Math.min(1, t / 0.03)) / SR;
        const x = Math.sin(TAU * p) * env(t, 0.004, 0.024) * 0.6;
        return [x, x];
      }),
    };
  },
  key(_, r) {
    const a = svf(),
      b = svf(),
      g = 0.75 + r() * 0.5;
    return {
      peak: 0.002,
      audio: stereo(0.09, (t) => {
        const x =
          a(r() * 2 - 1, 2300 * g, 1.6).bp * Math.exp(-t * 170) * 0.8 +
          b(r() * 2 - 1, 330 * g, 1.5).bp * Math.exp(-Math.abs(t - 0.008) * 130) * 0.9;
        return [x, x * 0.92];
      }),
    };
  },
  shutter(_, r) {
    const a = svf();
    return {
      peak: 0.004,
      audio: stereo(0.16, (t) => {
        const h = (c, d) => Math.exp(-Math.max(0, t - c) * d) * (t >= c ? 1 : 0),
          x = a(r() * 2 - 1, 3100, 1.2).bp * (h(0, 190) + 0.8 * h(0.055, 150)) * 1.1;
        return [x, x * 0.9];
      }),
    };
  },
  shimmer({ dur = 1.8, root = 'C6' } = {}, r) {
    const f = hz(root),
      P = [...Array(14)].map(() => ({
        f: f * [1, 1.5, 2, 2.5, 3, 4][Math.floor(r() * 6)] * (1 + (r() - 0.5) * 0.004),
        at: r() ** 1.6 * dur * 0.6,
        pan: r(),
      }));
    return {
      peak: 0.05,
      audio: stereo(dur + 1, (t) => {
        let l = 0,
          q = 0;
        for (const o of P)
          if (t > o.at && o.f < 16000) {
            const x = Math.sin(TAU * o.f * (t - o.at)) * Math.exp(-(t - o.at) * 4.2) * Math.min(1, (t - o.at) / 0.004);
            l += x * (1 - o.pan);
            q += x * o.pan;
          }
        return [l * 0.2, q * 0.2];
      }),
    };
  },
  glitch({ dur = 0.35 } = {}, r) {
    let f = 400,
      hold = 0,
      g = 1,
      p = 0;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        if (hold-- <= 0) {
          hold = r.int(300, 2600);
          f = r.range(80, 5200);
          g = r() > 0.35 ? 1 : 0;
        }
        p += f / SR;
        const x = (p % 1 < 0.5 ? 1 : -1) * g * 0.22 * (1 - t / dur) + (r() > 0.985 ? r() - 0.5 : 0) * 0.5;
        return [x, x * (r() > 0.5 ? 1 : 0.6)];
      }),
    };
  },
  paper({ dur = 0.45 } = {}, r) {
    const a = svf(),
      b = svf();
    let g = 0;
    return {
      peak: dur * 0.3,
      audio: stereo(dur, (t) => {
        if (r() > 0.9965) g = 0.35 + r();
        g *= 0.9988;
        const e = Math.sin(Math.PI * clamp(t / dur)) ** 0.7,
          n = r() * 2 - 1;
        return [a(n, 3300, 0.8).bp * g * e * 0.7, b(n, 4100, 0.8).bp * g * e * 0.7];
      }),
    };
  },
  /** The little brass bell over a shop door: struck a few times, softer and later each time */
  shopbell({ rings = 5, pitch = 2093 } = {}) {
    const at = [0, 0.085, 0.19, 0.33, 0.52, 0.76].slice(0, Math.max(1, rings)),
      P = [
        [1, 1, 7],
        [2.01, 0.55, 10],
        [2.74, 0.4, 13],
        [4.16, 0.22, 20],
        [5.43, 0.12, 28],
      ];
    return {
      peak: 0.004,
      audio: stereo(at.at(-1) + 0.9, (t) => {
        let x = 0;
        at.forEach((a, i) => {
          const q = t - a;
          if (q < 0 || q > 0.9) return;
          const f = pitch * (i % 2 ? 1.012 : 1),
            g = 0.2 * 0.72 ** i * Math.min(1, q * 900, (0.9 - q) * 40);
          for (const [m, amp, d] of P) x += g * amp * Math.sin(TAU * f * m * q + m) * Math.exp(-d * q);
        });
        return [x, x];
      }),
    };
  },
  /** One step: heel, then sole. hard: 0 slippers on wood .. 1 heels on stone */
  footstep({ hard = 0.5 } = {}, r) {
    const a = svf(),
      b = svf(),
      f = 88 + r() * 24,
      g = 0.85 + r() * 0.3;
    return {
      peak: 0.006,
      audio: stereo(0.3, (t) => {
        const n = r() * 2 - 1,
          heel = Math.min(1, t / 0.002) * Math.exp(-t * (40 + 40 * hard)),
          sole = t > 0.09 ? Math.min(1, (t - 0.09) / 0.004) * Math.exp(-(t - 0.09) * 55) * 0.45 : 0;
        const x =
          g *
          (Math.sin(TAU * f * t) * heel * 0.75 +
            a(n, 700 + 1900 * hard, 1.1).bp * (heel + sole) * (0.5 + 0.7 * hard) +
            b(n, 3600, 0.8).bp * sole * 0.5);
        return [x, x * 0.94];
      }),
    };
  },
  heartbeat() {
    return {
      peak: 0.02,
      audio: stereo(0.6, (t) => {
        const th = (c, f, a) =>
            t < c ? 0 : a * Math.sin(TAU * f * (t - c)) * Math.exp(-(t - c) * 20) * Math.min(1, (t - c) / 0.008),
          x = th(0.01, 52, 1) + th(0.23, 44, 0.7);
        return [x, x];
      }),
    };
  },
  /** A match: scratch, catch, flare. `at` is the moment it catches */
  match({ dur = 1.1 } = {}, r) {
    const a = svf(),
      b = svf(),
      c = svf(),
      d = svf();
    let grit = 0;
    return {
      peak: 0.24,
      audio: stereo(dur, (t) => {
        const n = r() * 2 - 1,
          m = r() * 2 - 1;
        if (r() > 0.993) grit = 0.5 + r();
        grit *= 0.994;
        const scratch = t < 0.26 ? (0.12 + 0.5 * grit) * Math.min(1, t / 0.02) * Math.min(1, (0.26 - t) / 0.04) : 0;
        const flare =
          t > 0.22
            ? Math.min(1, (t - 0.22) / 0.035) *
              (1.5 * Math.exp(-(t - 0.22) * 8) + 0.2 * Math.exp(-(t - 0.22) * 2.2)) *
              Math.min(1, (dur - t) * 8)
            : 0;
        const body = d(m, 420, 0.7).lp * flare * 1.5;
        return [
          a(n, 4300, 0.9).bp * scratch * 0.8 + b(n, 2100, 0.5).bp * flare * 0.9 + body,
          a(n, 4300, 0.9).bp * 0 + c(m, 2400, 0.5).bp * flare * 0.9 + scratch * n * 0.12 + body,
        ];
      }),
    };
  },
  // beds: these start at `at` and run for dur
  /** Bread cooling on a rack: dry little cracks, thinning out */
  crust({ dur = 3, dense = 0.5 } = {}, r) {
    const a = svf(),
      b = svf();
    let k = 0,
      side = 0.5,
      f = 3000;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        if (r() < (0.0003 + 0.0008 * dense) * (1 - (0.6 * t) / dur)) {
          k = 0.15 + 0.85 * r() ** 3;
          side = r();
          f = 1800 + r() * 4200;
        }
        k *= 0.986;
        const n = r() * 2 - 1,
          x = a(n, f, 2.2).bp * k * 1.5 + b(n, 5200, 0.6).bp * 0.004;
        const e = Math.min(1, t / 0.05, (dur - t) / 0.1);
        return [x * (1 - side) * 1.4 * e, x * side * 1.4 * e];
      }),
    };
  },
  /** Something wet meets a hot pan. It hits hard, then settles */
  sizzle({ dur = 3, hot = 0.6 } = {}, r) {
    const a = svf(),
      b = svf(),
      c = svf();
    let k = 0,
      w = 0.5;
    return {
      peak: 0.03,
      audio: stereo(dur, (t) => {
        if (r() < 0.0012 + 0.002 * hot) k = 0.3 + r() * 0.7;
        k *= 0.991;
        w += 0.004 * (r() - w);
        const e = Math.min(1, t / 0.03, (dur - t) / 0.25) * (0.45 + 0.55 * Math.exp(-t * 2.2)),
          n = r() * 2 - 1,
          pop = c(n, 2600, 1.5).bp * k * 0.5;
        return [
          (a(n, 5600, 0.6).bp * (0.3 + 0.5 * w) + pop) * e * (0.5 + 0.5 * hot),
          (b(r() * 2 - 1, 6400, 0.6).bp * (0.3 + 0.5 * w) + pop) * e * (0.5 + 0.5 * hot),
        ];
      }),
    };
  },
  /** Coffee, wine, water: bubbles whose pitch climbs as the cup fills */
  pour({ dur = 2.4, size = 0.5 } = {}, r) {
    const a = svf(),
      b = svf(),
      B = [];
    return {
      peak: 0.05,
      audio: stereo(dur, (t) => {
        const full = t / dur,
          e = Math.min(1, t / 0.06, (dur - t) / 0.18),
          low = (1500 - 1000 * size) * (0.55 + 0.75 * full);
        if (r() < 0.0035) B.push({ t, f: low * (0.6 + 1.5 * r()), g: 0.05 + 0.13 * r(), p: r() });
        let l = 0,
          q = 0;
        for (let i = B.length - 1; i >= 0; i--) {
          const o = B[i],
            s = t - o.t;
          if (s > 0.09) {
            B.splice(i, 1);
            continue;
          }
          const x = Math.sin(TAU * o.f * s * (1 + 3 * s)) * Math.exp(-s * 55) * Math.min(1, s / 0.002) * o.g;
          l += x * (1 - 0.6 * o.p);
          q += x * (0.4 + 0.6 * o.p);
        }
        const n = r() * 2 - 1,
          m = r() * 2 - 1;
        return [
          (l * 2 + a(n, low * 1.7, 1.1).bp * 0.16 + n * 0.008) * e,
          (q * 2 + b(m, low * 1.8, 1.1).bp * 0.16 + m * 0.008) * e,
        ];
      }),
    };
  },
  /** A small flame: soft rumble and the odd crackle */
  fire({ dur = 5, crackle = 0.4 } = {}, r) {
    const a = svf(),
      b = svf(),
      c = svf();
    let k = 0,
      side = 0.5,
      w = 0;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        if (r() < 0.00002 + 0.00011 * crackle) {
          k = 0.3 + r() * 0.7;
          side = r();
        }
        k *= 0.9925;
        w += 0.0004 * (r() - 0.5 - w * 0.02);
        const e = Math.min(1, t / 0.3, (dur - t) / 0.05),
          n = r() * 2 - 1,
          snap = c(n, 3200, 1.4).bp * k * 0.55,
          bed = 0.05 + 0.9 * Math.abs(w);
        return [
          (a(n, 340, 0.6).lp * bed + snap * (1 - side)) * e,
          (b(r() * 2 - 1, 360, 0.6).lp * bed + snap * side) * e,
        ];
      }),
    };
  },
  room({ dur = 5, tone = 0.4 } = {}, r) {
    const a = svf(),
      b = svf();
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        const e = Math.min(1, t / 0.4, (dur - t) / 0.4) * 0.05;
        return [a(r() * 2 - 1, 180 + 500 * tone, 0.5).lp * e * 3, b(r() * 2 - 1, 190 + 500 * tone, 0.5).lp * e * 3];
      }),
    };
  },
  wind({ dur = 5, strength = 0.5 } = {}, r) {
    const a = svf(),
      b = svf(),
      s = r() * 100;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        const g = 0.5 + 0.5 * Math.sin(t * 0.9 + s) * Math.sin(t * 0.37 + s * 2),
          e = Math.min(1, t, dur - t) * (0.25 + 0.75 * g) * 0.35,
          n = r() * 2 - 1;
        return [a(n, 260 + 700 * strength * g, 2.2).bp * e, b(n, 300 + 760 * strength * g, 2).bp * e];
      }),
    };
  },
  rain({ dur = 5, heavy = 0.5 } = {}, r) {
    const a = svf(),
      b = svf();
    let d = 0,
      q = 0;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        if (r() < 0.0006 + 0.002 * heavy) d = 0.4 + r() * 0.6;
        if (r() < 0.0006 + 0.002 * heavy) q = 0.4 + r() * 0.6;
        d *= 0.985;
        q *= 0.985;
        const e = Math.min(1, t / 0.6, (dur - t) / 0.6) * 0.16,
          n = r() * 2 - 1;
        return [a(n * (0.5 + d * 3), 5200, 0.5).bp * e, b((r() * 2 - 1) * (0.5 + q * 3), 5600, 0.5).bp * e];
      }),
    };
  },
  waves({ dur = 8, period = 6 } = {}, r) {
    const a = svf(),
      b = svf(),
      s = r() * 6;
    return {
      peak: 0,
      audio: stereo(dur, (t) => {
        const w = (0.5 + 0.5 * Math.sin((t / period) * TAU + s)) ** 2.5,
          e = Math.min(1, t, dur - t) * (0.12 + 0.88 * w) * 0.3;
        return [a(r() * 2 - 1, 380 + 2600 * w, 0.5).lp * e, b(r() * 2 - 1, 400 + 2400 * w, 0.5).lp * e];
      }),
    };
  },
  vinyl({ dur = 5 } = {}, r) {
    let c = 0;
    const a = svf();
    return {
      peak: 0,
      audio: stereo(dur, () => {
        if (r() < 0.00022) c = (r() - 0.5) * 1.4;
        c *= 0.86;
        const x = c * 0.16 + a(r() * 2 - 1, 2400, 0.4).bp * 0.006;
        return [x, x];
      }),
    };
  },
};

// ------------------------------------------------------------------ space and mix
/** 8-line feedback delay network. size 0..1, damp 0..1 */
function reverb([L, R], { size = 0.6, damp = 0.45, pre = 0.018 } = {}) {
  const n = L.length,
    oL = new Float32Array(n),
    oR = new Float32Array(n),
    base = [1557, 1789, 2063, 2357, 2689, 3049, 3407, 3769].map((d) => Math.floor(d * lerp(0.55, 1.9, size))),
    D = base.map((d) => new Float32Array(d)),
    ix = base.map(() => 0),
    lp = base.map(() => 0),
    rt = lerp(0.5, 5.5, size),
    g = base.map((d) => 10 ** ((-3 * d) / (rt * SR))),
    pd = Math.floor(pre * SR),
    y = new Float32Array(8),
    hp = [0, 0];
  for (let i = 0; i < n; i++) {
    const xl = i >= pd ? L[i - pd] : 0,
      xr = i >= pd ? R[i - pd] : 0;
    let s = 0;
    for (let k = 0; k < 8; k++) {
      const v = D[k][ix[k]];
      lp[k] += (1 - damp * 0.85) * (v - lp[k]);
      y[k] = lp[k] * g[k];
      s += y[k];
    }
    s *= 0.25;
    for (let k = 0; k < 8; k++) {
      D[k][ix[k]] = y[k] - s + (k & 1 ? xr : xl) * 0.5;
      if (++ix[k] >= base[k]) ix[k] = 0;
    }
    const a = (y[0] - y[2] + y[4] - y[6]) * 0.6,
      b = (y[1] - y[3] + y[5] - y[7]) * 0.6;
    hp[0] += 0.018 * (a - hp[0]);
    hp[1] += 0.018 * (b - hp[1]);
    oL[i] = a - hp[0];
    oR[i] = b - hp[1];
  }
  return [oL, oR];
}
function envelopeOf([L, R], att, rel) {
  const e = new Float32Array(L.length),
    a = Math.exp(-1 / (att * SR)),
    r = Math.exp(-1 / (rel * SR));
  let v = 0;
  for (let i = 0; i < L.length; i++) {
    const x = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    v = x > v ? a * v + (1 - a) * x : r * v + (1 - r) * x;
    e[i] = v;
  }
  return e;
}

export class Studio {
  constructor(dur, { seed = 1, cues = {}, shots = [], files = {}, loop = false } = {}) {
    this.dur = dur;
    this.lap = loop ? Math.round(dur * SR) : 0;
    this.n = this.lap * 2 || Math.ceil((dur + 0.02) * SR);
    this.cues = cues;
    this.shots = shots;
    this.files = files;
    this.r = rng(seed);
    this.buses = {};
    this.ducks = [];
    this.autos = {};
    this.log = [];
    this._bpm = 120;
    this._off = 0;
    this._swing = 0;
    this.bus('music', { gain: -4, space: 0.22 });
    this.bus('drums', { gain: -4, space: 0.06 });
    this.bus('fx', { gain: -5, space: 0.18 });
    this.bus('voice', { gain: 0, space: 0 });
    this.bus('bed', { gain: -8, space: 0 });
  }
  bus(name, o = {}) {
    const b = (this.buses[name] ??= {
      L: new Float32Array(this.n),
      R: new Float32Array(this.n),
      gain: -6,
      space: 0.15,
      size: 0.6,
    });
    Object.assign(b, o);
    return this;
  }
  bpm(v, { offset = 0, swing = 0 } = {}) {
    this._bpm = v;
    this._off = offset;
    this._swing = swing;
    return this;
  }
  /** seconds at beat n (0-based, fractions fine) */
  beat(n = 0) {
    return this._off + (n * 60) / this._bpm;
  }
  bar(n = 0, beats = 4) {
    return this.beat(n * beats);
  }
  cue(name) {
    if (!(name in this.cues)) throw new Error(`No cue "${name}". Cues: ${Object.keys(this.cues).join(', ') || 'none'}`);
    return this.cues[name];
  }
  when(at) {
    return typeof at === 'string' ? this.cue(at) : at;
  }
  put(audio, time, { gain = 0, pan = 0, bus = 'music' } = {}) {
    const at = this.when(time);
    if (!Number.isFinite(at)) throw new Error(`put: "${time}" is not a time in seconds or the name of a cue`);
    const b = this.buses[bus] ?? (this.bus(bus), this.buses[bus]),
      g = db(gain),
      [l, r] = Array.isArray(audio) ? audio : [audio, audio],
      gl = g * (Array.isArray(audio) ? Math.min(1, 1 - pan) : Math.cos(((pan + 1) * Math.PI) / 4)),
      gr = g * (Array.isArray(audio) ? Math.min(1, 1 + pan) : Math.sin(((pan + 1) * Math.PI) / 4)),
      s = Math.round(at * SR);
    for (const o of this.lap ? [s, s + this.lap, s + 2 * this.lap] : [s])
      for (let i = Math.max(0, -o), m = Math.min(l.length, this.n - o); i < m; i++) {
        b.L[i + o] += l[i] * gl;
        b.R[i + o] += r[i] * gr;
      }
    return this;
  }
  note(voice, pitch, at, dur = 0.5, o = {}) {
    const v = voices[voice];
    if (!v) throw new Error(`No voice "${voice}". Have: ${Object.keys(voices).join(', ')}`);
    return this.put(v(hz(pitch), dur, o, this.r), this.when(at), {
      gain: (o.gain ?? 0) + 20 * Math.log10(o.vel ?? 0.8),
      pan: o.pan,
      bus: o.bus ?? 'music',
    });
  }
  chord(voice, name, at, dur, o = {}) {
    const ns = chord(name, o.octave ?? 3, o),
      strum = o.strum ?? 0;
    ns.forEach((n, i) =>
      this.note(voice, n, this.when(at) + i * strum, dur, {
        ...o,
        gain: (o.gain ?? 0) - 10 * Math.log10(ns.length),
        pan: (o.pan ?? 0) + (i / Math.max(1, ns.length - 1) - 0.5) * 0.5,
      }),
    );
    return this;
  }
  /** seq('pluck', 'A4 . C5 E5 - .', { at, step }) — '.' rests, '-' holds the previous note */
  seq(voice, line, { at = 0, step = 0.25, len = 0.9, human = 0.006, ...o } = {}) {
    const T = line.trim().split(/\s+/),
      s = ((60 / this._bpm) * step * 4) / 4;
    T.forEach((x, i) => {
      if (x === '.' || x === '-') return;
      let h = 1;
      while (T[i + h] === '-') h++;
      const sw = i % 2 ? this._swing * s * 0.33 : 0;
      this.note(voice, /^\d+$/.test(x) ? +x : x, this.when(at) + i * s + sw + (this.r() - 0.5) * human, s * h * len, {
        ...o,
        vel: (o.vel ?? 0.8) * (0.88 + this.r() * 0.2),
      });
    });
    return this;
  }
  /** beats('kick', 'x...x...x..xx...', { at, bars, step }) — x hit, X accent, o ghost */
  beats(drum, line, { at = 0, bars = 1, step = 0.25, human = 0.003, gain = 0, pan = 0, bus = 'drums', ...o } = {}) {
    const T = line.replace(/[\s|]/g, ''),
      s = (60 / this._bpm) * step,
      d = drums[drum];
    if (!d) throw new Error(`No drum "${drum}". Have: ${Object.keys(drums).join(', ')}`);
    for (let b = 0; b < bars; b++)
      [...T].forEach((c, i) => {
        if (!/[xXo]/.test(c)) return;
        const k = b * T.length + i,
          sw = i % 2 ? this._swing * s * 0.33 : 0;
        this.put(d(o, this.r), this.when(at) + k * s + sw + (this.r() - 0.5) * human, {
          gain: gain + { x: 0, X: 2.5, o: -9 }[c] - this.r() * 1.2,
          pan,
          bus,
        });
      });
    return this;
  }
  hit(drum, at, o = {}) {
    return this.put(drums[drum](o, this.r), this.when(at), { bus: 'drums', ...o });
  }
  /** sfx('whoosh', 3.2) — the peak lands on `at`; with { start: true } the sound begins there instead */
  sfx(name, at, { gain = 0, pan = 0, bus = null, start = false, ...o } = {}) {
    const f = fx[name];
    if (!f) throw new Error(`No sfx "${name}". Have: ${Object.keys(fx).join(', ')}`);
    const t = this.when(at),
      { audio, peak } = f(name === 'whoosh' ? { ...o } : { ...o, pan }, this.r);
    this.log.push({ t, name });
    return this.put(audio, t - (start ? 0 : peak), {
      gain,
      pan: name === 'whoosh' ? 0 : pan,
      bus: bus ?? (/room|wind|rain|waves|vinyl/.test(name) ? 'bed' : 'fx'),
    });
  }
  /** place a decoded file: voice-over, a music track, field recording */
  file(name, at = 0, { from = 0, to = Infinity, fadeIn = 0.005, fadeOut = 0.02, ...o } = {}) {
    const a = this.files[name];
    if (!a) throw new Error(`File "${name}" was not loaded; export it from score.js: export const files = ['${name}']`);
    const s = Math.floor(from * SR),
      e = Math.min(a[0].length, to === Infinity ? a[0].length : Math.floor(to * SR)),
      cut = a.map((c) => {
        const x = c.slice(s, e),
          fi = fadeIn * SR,
          fo = fadeOut * SR;
        for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / fi, (x.length - i) / fo);
        return x;
      });
    return this.put(cut, this.when(at), { bus: 'music', ...o });
  }
  /** pull one bus down while another speaks */
  duck(target, by = 'voice', { depth = 9, attack = 0.06, release = 0.45, threshold = 0.02 } = {}) {
    this.ducks.push({ target, by, depth, attack, release, threshold });
    return this;
  }
  /** level moves in dB: ride('music', [[0, -12], [2, 0], [9.5, 0], [10, -60]]) */
  ride(bus, keys) {
    this.autos[bus] = keys;
    return this;
  }
  /** true silence for a beat: the strongest effect there is. Everything but the voice stops; tail: true lets the room ring on */
  hush(from, to, { buses = null, fade = 0.03, tail = !!buses } = {}) {
    for (const lap of this.lap ? [0, this.dur] : [0])
      (this.hushes ??= []).push({ from: this.when(from) + lap, to: this.when(to) + lap, buses, fade, tail });
    return this;
  }
  mix({ glue = 0.5, ceiling = -1.2, warmth = 0.25 } = {}) {
    const L = new Float32Array(this.n),
      R = new Float32Array(this.n),
      wet = {},
      mute = ([l, r], h) => {
        for (let i = Math.max(0, Math.floor((h.from - h.fade) * SR)), e = Math.min(this.n, h.to * SR); i < e; i++) {
          const k = clamp((h.from - i / SR) / h.fade);
          l[i] *= k;
          r[i] *= k;
        }
      };
    for (const [name, b] of Object.entries(this.buses)) {
      const g = db(b.gain),
        keys = this.autos[name];
      if (g !== 1 || keys)
        for (let i = 0, k = g; i < this.n; i++) {
          if (keys && (i & 31) === 0) k = g * db(at(keys, (this.lap ? i % this.lap : i) / SR));
          b.L[i] *= k;
          b.R[i] *= k;
        }
      for (const h of this.hushes ?? []) if (h.buses ? h.buses.includes(name) : name !== 'voice') mute([b.L, b.R], h);
    }
    for (const d of this.ducks) {
      const by = this.buses[d.by],
        t = this.buses[d.target];
      if (!by || !t) continue;
      const e = envelopeOf([by.L, by.R], 0.004, 0.12);
      let k = 0;
      const a = 1 - Math.exp(-1 / (d.attack * SR)),
        r = 1 - Math.exp(-1 / (d.release * SR)),
        la = Math.floor(0.05 * SR);
      for (let i = 0; i < this.n; i++) {
        const on = e[Math.min(this.n - 1, i + la)] > d.threshold ? 1 : 0;
        k += (on - k) * (on > k ? a : r);
        const g = db(-d.depth * k);
        t.L[i] *= g;
        t.R[i] *= g;
      }
    }
    for (const b of Object.values(this.buses)) {
      if (b.space > 0) {
        const s = (wet[b.size] ??= [new Float32Array(this.n), new Float32Array(this.n)]);
        for (let i = 0; i < this.n; i++) {
          s[0][i] += b.L[i] * b.space;
          s[1][i] += b.R[i] * b.space;
        }
      }
      for (let i = 0; i < this.n; i++) {
        L[i] += b.L[i];
        R[i] += b.R[i];
      }
    }
    for (const [size, s] of Object.entries(wet)) {
      const w = reverb(s, { size: +size });
      for (const h of this.hushes ?? []) if (!h.tail) mute(w, h);
      for (let i = 0; i < this.n; i++) {
        L[i] += w[0][i];
        R[i] += w[1][i];
      }
    }
    // bus glue, a touch of saturation, then a look-ahead limiter
    const e = envelopeOf([L, R], 0.012, 0.18);
    for (let i = 0; i < this.n; i++) {
      const over = Math.max(0, 20 * Math.log10(e[i] + 1e-9) + 16) * 0.35 * glue,
        g = db(-over + 2 * glue);
      const x = L[i] * g,
        y = R[i] * g;
      L[i] = x + (sh(x * 1.2) / 1.2 - x) * warmth;
      R[i] = y + (sh(y * 1.2) / 1.2 - y) * warmth;
    }
    const lim = db(ceiling),
      la = Math.floor(0.004 * SR),
      gr = new Float32Array(this.n + la).fill(1);
    for (let i = 0; i < this.n; i++) {
      let p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (p > lim * 0.4) p = Math.max(p, between(L, i), between(R, i));
      if (p > lim) gr[i] = lim / p;
    }
    let k = 1;
    const rel = 1 - Math.exp(-1 / (0.09 * SR)),
      fo = 0.02 * SR; // slide down to each peak across the look-ahead, then let go slowly
    for (let i = 0, hold = 1, until = 0; i < this.n; i++) {
      const next = gr[i + la];
      if (next < hold || i > until) {
        if (next < 1 && next <= hold) {
          hold = next;
          until = i + la;
        } else if (i > until) hold = next;
      }
      k = hold < k ? Math.max(hold, k - ((1 - hold) / la) * 1.05) : k + (hold - k) * rel;
      const g = Math.min(k, gr[i] < k ? gr[i] : k) * (this.lap ? 1 : Math.min(1, (this.n - i) / fo));
      L[i] *= g;
      R[i] *= g;
    }
    return this.lap ? [L.slice(this.lap), R.slice(this.lap)] : [L, R]; // a loop is played twice and the second lap kept, so every tail crosses the seam
  }
}
// The wave a loudspeaker draws can rise higher between two samples than on either: look at three points in the gap.
const TAPS = [0.25, 0.5, 0.75].map((f) =>
  [...Array(12)].map((_, k) => {
    const x = k - 5 - f,
      w = 0.5 + 0.5 * Math.cos((Math.PI * x) / 6.5);
    return (Math.sin(Math.PI * x) / (Math.PI * x)) * w;
  }),
);
const between = (x, i) => {
  let p = 0;
  for (const h of TAPS) {
    let s = 0;
    for (let k = 0; k < 12; k++) s += (x[i + k - 5] ?? 0) * h[k];
    p = Math.max(p, Math.abs(s));
  }
  return p;
};
function at(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  return keys.at(-1)[1];
}

// ------------------------------------------------------------------ files and analysis
export function wav([L, R], sr = SR) {
  const n = L.length,
    b = Buffer.alloc(44 + n * 6);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 6, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 6, 28);
  b.writeUInt16LE(6, 32);
  b.writeUInt16LE(24, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 6, 40);
  for (let i = 0; i < n; i++) {
    b.writeIntLE(Math.round(clamp(L[i], -1, 1) * 8388607), 44 + i * 6, 3);
    b.writeIntLE(Math.round(clamp(R[i], -1, 1) * 8388607), 47 + i * 6, 3);
  }
  return b;
}
/** Magnitude spectrum of a Hann-windowed frame */
export function fft(x, N) {
  const re = new Float64Array(N),
    im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (x[i] ?? 0) * (0.5 - 0.5 * Math.cos((TAU * i) / N));
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      const t = re[i];
      re[i] = re[j];
      re[j] = t;
    }
  }
  for (let s = 2; s <= N; s <<= 1) {
    const a = -TAU / s,
      h = s >> 1;
    for (let k = 0; k < h; k++) {
      const wr = Math.cos(a * k),
        wi = Math.sin(a * k);
      for (let i = k; i < N; i += s) {
        const j = i + h,
          tr = re[j] * wr - im[j] * wi,
          ti = re[j] * wi + im[j] * wr;
        re[j] = re[i] - tr;
        im[j] = im[i] - ti;
        re[i] += tr;
        im[i] += ti;
      }
    }
  }
  const o = new Float32Array(N / 2);
  for (let i = 0; i < N / 2; i++) o[i] = Math.hypot(re[i], im[i]) / (N / 4);
  return o;
}
