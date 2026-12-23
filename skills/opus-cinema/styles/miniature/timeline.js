// One spring drives everything: the train, the key, the tune and the lights. Picture and score both ask it.
// (No imports here: this file is read by the browser and by the score, which runs in Node.)
const inv = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
export const size = '9:16',
  fps = 24;
export const shots = [
  { id: 'street', dur: 2.375 }, // a real town, as far as anyone can tell
  { id: 'ride', dur: 1.625 }, // beside the last train
  { id: 'crane', dur: 4.25 }, // one long rise. The windmill was never a windmill
  { id: 'halt', dur: 2.75 }, // the spring ends where the line does
];
const FULL = 62,
  TIRES = 5.2,
  STOPS = 9.7; // degrees a second; when the spring begins to tire; when it is empty
export const cues = { pass: 1.95, ride: 2.375, crane: 4.0, stop: STOPS, dark: 10.0 };

/** Degrees the spring still has left at time t. The train's place, the key's angle and the next note all follow from it. */
export const left = (t) => {
  const tail = (FULL * (STOPS - TIRES)) / 2.2;
  return t < TIRES ? FULL * (TIRES - t) + tail : tail * (1 - inv(TIRES, STOPS, t)) ** 2.2;
};
/** 1 at full speed, 0 when it has stopped */
export const force = (t) => (1 - inv(TIRES, STOPS, t)) ** 1.2;
/** The second at which `degrees` are left: how the score finds each pin of the music box. */
export const whenLeft = (degrees) => {
  let a = -2,
    b = STOPS;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (left(m) > degrees) a = m;
    else b = m;
  }
  return (a + b) / 2;
};
