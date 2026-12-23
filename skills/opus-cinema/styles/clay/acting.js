// The performance: poses with names, and the film second at which the puppet reaches each one.
import { ease, inv, track, clamp } from 'opus';
import { cues } from './timeline.js';
import { HANDLE } from './cup.js';

const ASLEEP = {
  h: 0.8,
  sag: 0.16,
  lean: 0.1,
  nod: 0.05,
  lids: [1, 1],
  look: [0, -0.5],
  brows: [-0.02, 0.1, -0.02, -0.1],
  mouth: [0.075, 0.042, 0],
  reach: 0,
  arm: HANDLE,
  pin: 1,
};
const RAISED = [
  [0.4, 0.72, 0],
  [0.56, 0.86, 0.06],
  [0.64, 1.08, 0.12],
  [0.68, 1.28, 0.16],
  [0.74, 1.46, 0.18],
  [0.84, 1.56, 0.2],
];
const DOWN = [
  [0.42, 0.5, 0.02],
  [0.56, 0.6, 0.12],
  [0.68, 0.54, 0.22],
  [0.78, 0.36, 0.28],
  [0.88, 0.2, 0.28],
  [1.0, 0.15, 0.26],
];
const REACH = [
  [0.4, 0.86, 0],
  [0.56, 1.02, 0.08],
  [0.68, 1.24, 0.08],
  [0.76, 1.42, -0.02],
  [0.79, 1.56, -0.14],
  [0.8, 1.66, -0.26],
];
const HAUL = [
  [0.42, 0.74, 0],
  [0.62, 0.86, 0.16],
  [0.76, 1.0, 0.24],
  [0.84, 1.14, 0.2],
  [0.86, 1.26, 0.12],
  [0.85, 1.36, 0.04],
];
const HUG = [
  [0.42, 0.62, 0],
  [0.62, 0.74, 0.06],
  [0.88, 0.7, 0.16],
  [1.0, 0.46, 0.28],
  [0.98, 0.24, 0.42],
  [0.86, 0.13, 0.52],
];

// what changes from one pose to the next; everything else is carried over
const KEYS = [
  [0, {}],
  [0.83, { h: 0.9, sag: 0.04, brows: [-0.05, -0.32, -0.05, 0.32], mouth: [0.05, 0.016, 0] }],
  // the eyebrow has to pull the eyelid up
  [1.83, { brows: [-0.05, -0.2, -0.01, 0.1] }],
  [2.08, { brows: [-0.05, -0.2, 0.08, 0.16], lids: [1, 0.86] }],
  [cues.open, { brows: [-0.05, -0.2, 0.1, 0.24], lids: [1, 0.36], look: [0.2, -0.2] }],
  [2.42, { look: [0.62, -0.3] }],
  [2.83, { brows: [-0.06, -0.25, 0.02, 0.4], lids: [1, 0.46] }],
  // the slap: wind up, hold, and one drawing later it is over
  [3.08, { h: 0.86, lean: 0.02 }],
  [3.25, { h: 0.98, sag: 0, lean: -0.1, reach: 1, arm: RAISED }],
  [3.42, { h: 1.02, lean: -0.13 }],
  [
    cues.slap,
    {
      h: 0.68,
      sag: 0.2,
      lean: 0.2,
      arm: DOWN,
      lids: [1, 1],
      brows: [-0.06, -0.3, -0.06, 0.3],
      mouth: [0.09, 0.012, 0],
    },
  ],
  [3.67, { h: 0.84, lean: 0.1 }],
  [3.92, { ...ASLEEP, reach: 1, arm: DOWN, mouth: [0.1, 0.02, 0.01] }],
  // something creaks overhead
  [4.75, {}],
  [4.92, { brows: [0.05, 0.1, -0.02, -0.1] }],
  [5.17, { lids: [0.4, 1], brows: [0.07, 0.1, 0, 0], look: [0.3, 0.2], h: 0.86, mouth: [0.05, 0.02, 0] }],
  [5.42, { lids: [0.3, 0.3], look: [0.25, 0.9], h: 0.93, sag: 0.05, lean: 0, brows: [0.07, 0.1, 0.07, -0.1] }],
  // MON was easy to ignore. NOW is not.
  [5.79, { reach: 0.4 }],
  [
    cues.pop,
    {
      h: 1.16,
      sag: -0.08,
      reach: 0,
      lids: [-0.25, -0.25],
      pin: 0.62,
      look: [0.1, 0.62],
      brows: [0.16, 0.1, 0.16, -0.1],
      mouth: [0.055, 0.075, -0.02],
    },
  ],
  [6.0, { h: 1.06 }],
  [6.42, {}],
  [
    6.67,
    {
      h: 0.95,
      sag: 0.05,
      lids: [0.36, 0.4],
      pin: 1,
      look: [0, -0.34],
      brows: [-0.035, 0, -0.035, 0],
      mouth: [0.085, 0.011, 0],
    },
  ],
  // so it is edited
  [7.0, {}],
  [7.33, { h: 1.06, reach: 1, arm: REACH, look: [0.5, 0.9], lids: [0.2, 0.2], lean: 0.05 }],
  [cues.grab, { arm: REACH }],
  [
    7.75,
    {
      h: 0.86,
      arm: HAUL.map((p, i) => (i > 3 ? [p[0], p[1] + 0.12, p[2] - 0.1] : p)),
      lids: [0.75, 0.75],
      brows: [-0.06, -0.3, -0.06, 0.3],
    },
  ],
  [cues.pluck, { h: 0.8, sag: 0.14, arm: HAUL, lids: [0.4, 0.4] }],
  [8.17, { arm: HUG, h: 0.92, look: [0.6, 0] }],
  [cues.sleep, { h: 0.9, sag: 0.08, lids: [0.6, 0.6], brows: [0.02, 0.14, 0.02, -0.14] }],
  [8.83, { ...ASLEEP, lean: 0.17, reach: 1, arm: HUG, mouth: [0.1, 0.02, 0.012] }],
];
let carried = { ...ASLEEP };
const POSES = KEYS.map(([t, change]) => [t, (carried = { ...carried, ...change })]);

const blend = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => blend(v, b[i], k)) : a + (b - a) * k);

/** The cup at film second T. Late easing: clay is moved in few, uneven steps. */
export function cupAt(T) {
  const i = Math.max(
    0,
    POSES.findLastIndex(([t]) => t <= T + 1e-6),
  );
  const [t0, a] = POSES[i];
  const [t1, b] = POSES[Math.min(i + 1, POSES.length - 1)];
  const k = t1 - t0 > 0.5 ? ease.glide(inv(t1 - 0.25, t1, T)) : ease.glide(inv(t0, t1, T)); // long gaps are holds
  const p = Object.fromEntries(Object.keys(a).map((n) => [n, blend(a[n], b[n], k)])),
    sleep = Math.min(...p.lids) > 0.95 ? 1 : 0;
  const breath = Math.sin(((T - (T > 8 ? 8.6 : 0)) * 2 * Math.PI) / 1.3),
    ringing = T > cues.ring && T < cues.slap;
  p.h += sleep * 0.03 * breath;
  p.mouth = [p.mouth[0] - sleep * 0.012 * breath, p.mouth[1] * (1 + sleep * 0.35 * breath), p.mouth[2]];
  if (ringing) p.lean += Math.round(T * 12) % 2 ? 0.018 : -0.018;
  p.splash = Math.max(
    0,
    ...[cues.slap, cues.pop].map((at) => {
      const d = T - at;
      return d > 0 && d < 0.55 ? 2.5 * d - 4.6 * d * d : 0;
    }),
  );
  return p;
}

/** Angle of the sign in degrees. It leaves an unstable rest slowly, passes through at speed, and argues with itself. */
export const signAt = (T) =>
  track(T, [
    [cues.slap, 0],
    [3.58, 2.5],
    [3.67, -2],
    [3.83, 0],
    [cues.peg, 0],
    [4.42, -13],
    [4.58, -58, ease.linear],
    [4.75, -148, ease.linear],
    [cues.now, -190, ease.linear],
    [4.92, -212],
    [5.17, -165],
    [5.42, -188],
    [5.67, -177],
    [5.83, -180],
    [cues.grab, -180],
    [7.75, -191],
    [cues.pluck, -150],
    [8.0, -186],
    [8.25, -166],
    [8.5, -176],
    [8.75, -170],
    [9, -171],
  ]);
/** 0 whole .. 1 flat, with a wobble after the hit */
export const flatAt = (T) =>
  T < cues.slap ? 0 : 1 - 0.16 * Math.exp(-(T - cues.slap) * 9) * Math.sin((T - cues.slap) * 38);
/** How far the letter has been pulled off the plank before it lets go. */
export const pullAt = (T) => clamp(ease.leave(inv(cues.grab, 7.8, T)));
