// The beat is written down once, here. score.js plays it and film.html moves the metal with it, so they cannot drift apart.
export const size = '9:16',
  fps = 30,
  bpm = 120; // 120 beats a minute is 15 frames a beat: every kick is a whole frame
export const shots = [
  { id: 'pulse', dur: 2 }, // at the height of the surface. Two hits and a pick-up
  { id: 'field', dur: 2 }, // from above. Four on the floor, each one a ring that travels outwards
  { id: 'lift', dur: 2 }, // the beat stops. The metal gathers, lets go of the pool and hangs there
  { id: 'burst', dur: 1 }, // the drop, and the only colour in the film
  { id: 'close', dur: 1 }, // inside it
  { id: 'still', dur: 2.5 }, // it falls back. When the surface is calm it shows who switched the light on
];
export const cues = { silence: 5.5, drop: 6, last: 8, title: 8.9 };

// [time, force]
export const kicks = [
  [0, 1],
  [1, 1],
  [1.5, 0.55],
  [2, 1],
  [2.5, 0.85],
  [3, 1],
  [3.5, 0.85],
  [3.75, 0.5],
  [6, 1.25],
  [6.5, 1],
  [7, 1.1],
  [7.5, 0.9],
  [7.75, 0.6],
  [8, 1.1],
];

// the low chord after the drop. Each one also flares the accent light
export const stabs = [6, 6.75, 7.25, 7.5];
