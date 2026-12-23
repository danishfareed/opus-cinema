// What lies on the counter, where, and when somebody takes it. Read by the picture and by the score, so it may not import 'opus'.
import { cues } from './timeline.js';

// The centreline of a 6, in units of 10 cm: down the arm, then once round the bowl.
const arm = [
    [1.95, -4.6],
    [-1.0, -4.35],
    [-2.5, -1.5],
    [-2.5, 2.1],
  ],
  C = [0, 2.1],
  R = 2.5,
  line = [];
for (let i = 0; i <= 200; i++) {
  const k = i / 200,
    q = 1 - k,
    w = [q ** 3, 3 * k * q * q, 3 * k * k * q, k ** 3];
  line.push([0, 1].map((a) => arm.reduce((s, p, j) => s + p[a] * w[j], 0)));
}
for (let i = 1; i <= 400; i++) {
  const a = Math.PI - (i / 400) * Math.PI * 2;
  line.push([C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]);
}
const run = [0];
for (let i = 1; i < line.length; i++)
  run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
const at = (s) => {
  let i = run.findIndex((x) => x >= s);
  if (i < 1) i = 1;
  const k = (s - run[i - 1]) / (run[i] - run[i - 1] || 1),
    a = line[i - 1],
    b = line[i];
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
};

// kind, how much of the line it takes, extra turn in degrees, when it goes
const T = cues.turn;
const list = [
  ['batard', 2.77, 6, T + 3.75],
  ['sesame', 1.69, 0, T + 2.5],
  ['croissantA', 2.25, 176, T + 0.5],
  ['cross', 2.11, 20, T + 4.0],
  ['rollA', 1.67, 12, T + 1.5],
  ['fendu', 2.3, -4, T + 3.25],
  ['rings', 2.14, 0, cues.first],
  ['poppy', 1.67, 30, T + 4.25],
  ['croissantB', 2.25, 176, T + 2.0],
  ['leaf', 2.09, 0, cues.gone, -0.85], // the last one
  ['rollB', 1.62, -20, T + 3.0],
];
let s = -0.32;
export const loaves = list.map(([kind, len, turn, gone, yaw], i) => {
  s += len / 2;
  const p = at(s);
  s += len / 2 + (i > 3 ? 0.045 : -0.02); // a little air in the bowl, so that it closes
  return { i, kind, x: p.x, z: p.z, yaw: yaw ?? -p.ang + (turn * Math.PI) / 180, gone, size: 1.14 };
});
export const order = [...loaves].sort((a, b) => a.gone - b.gone);
