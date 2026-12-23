export const size = '9:16',
  fps = 30;
export const BEAT = 0.4; // 150 beats a minute, and everything that lands, lands on one
export const shots = [
  { id: 'drum', dur: 1.2 }, // behind the glass, one sock among strangers
  { id: 'run', dur: 2.95 }, // the launderette, close
  { id: 'leap', dur: 2.25 }, // the same world from further away: eight screen pixels per game pixel become six
  { id: 'face', dur: 1.2 }, // cut-scene: what the eyes see
  { id: 'pair', dur: 3.0 },
];
// The big moments, in film seconds. A few frames after each hit nothing moves at all: that is what gives it weight.
export const cues = {
  burst: 1.2,
  land: 1.6,
  stomp: 2.8,
  spring: 4.0,
  moon: 4.85,
  line: 5.6,
  see: 6.4,
  blink: 7.0,
  meet: 8.4,
  two: 8.8,
  clear: 9.2,
};

/** Every jump of the film: [leaves at, lands at, from x, from y, to x, to y, height]. x to the right, y up, in game pixels. */
export const jumps = [
  [1.2, 1.6, -14, 40, 44, 0, 26],
  [1.7, 2.0, 44, 0, 84, 0, 12],
  [2.0, 2.4, 84, 0, 146, 0, 38], // over the dust bunny, through the buttons
  [2.43, 2.8, 146, 0, 204, 9, 44], // on to the moth
  [2.93, 3.3, 204, 9, 256, 0, 40],
  [3.33, 3.62, 256, 0, 298, 0, 14],
  [3.62, 4.0, 298, 0, 350, 20, 34], // on to the ironing board
  [4.15, 5.6, 350, 20, 494, 318, 96], // and off it
  [5.72, 5.98, 494, 318, 502, 318, 7],
  [7.6, 7.86, 502, 318, 522, 318, 14],
  [7.98, 8.4, 522, 318, 553, 318, 26],
];
/** How long a jump hangs: 1 is a plain parabola. The long one floats past the moon. */
export const hang = (j) => (j[1] - j[0] > 1 ? 1.25 : 1);

/** Where the sock is at film time T, how fast it moves, and how long ago it touched down. */
export function sock(T) {
  const j = jumps.findLast((k) => T >= k[0]) ?? jumps[0],
    [t0, t1, x0, y0, x1, y1, h] = j;
  const u = Math.min(1, (T - t0) / (t1 - t0)),
    w = hang(j),
    arc = 1 - Math.abs(2 * u - 1) ** (2 * w);
  return {
    x: x0 + (x1 - x0) * u,
    y: y0 + (y1 - y0) * u + h * arc,
    air: u < 1,
    rising: (y1 - y0) / h + 4 * (1 - 2 * u) > 0,
    u,
    since: T - t1,
    jump: jumps.indexOf(j),
  };
}

/** Buttons hang exactly where the sock will be at these moments, so none can be missed: [x, y, when]. */
export const buttons = [2.1, 2.2, 2.3, 2.62, 4.45, 4.65, 4.85, 5.1, 5.35].map((at) => {
  const s = sock(at);
  return { x: s.x, y: s.y + 8, at };
});
