export const size = '9:16';
export const fps = 30;
export const shots = [
  { id: 'nib', dur: 2.0 }, // a pen is finishing the second wing
  { id: 'cling', dur: 1.4 }, // macro: the nib leaves, and the wing tip goes with it
  { id: 'fall', dur: 3.1 }, // stillness, then the page drops away and there is no table under it
  { id: 'close', dur: 1.0 }, // beside the bird, sheets rushing past below
  { id: 'year', dur: 1.3 }, // far above: the whole route, one small shape crossing it
  { id: 'land', dur: 2.2 }, // a page comes up to meet the bird, and it is a drawing again
];
export const cues = {
  stop: 2.5, // the nib reaches the wing tip and waits
  lift: 2.72, // it lifts, and the ink holds on
  snap: 3.05, // the tip lets go
  drop: 3.95, // the page falls
  away: 5.0, // the first month passes under the bird
  touch: 9.3, // shadow and bird meet
  word: 9.45,
  dot: 10.42, // the answer is written, and gets its full stop
};

// Ten sheets lie under the flight. The bird gathers speed, so they pass closer and closer together.
const from = 4.3;
const to = 8.8;
const gather = 1.5;
const sheets = 10;
const first = 0.55;
// sheets flown over at film time T
export const travel = (T) => sheets * Math.min(1, Math.max(0, (T - from) / (to - from))) ** gather;
// when each lies exactly below
export const passes = [...Array(sheets)].map((_, i) => from + (to - from) * ((i + first) / sheets) ** (1 / gather));
