// 24 frames, 12 drawings a second, 90 beats a minute: one beat is 16 frames, so every cut lands on a drawing.
export const size = '9:16',
  fps = 24,
  BEAT = 2 / 3;
export const shots = [
  { id: 'night', dur: 2 * BEAT }, // first ink: blue. An empty street
  { id: 'market', dur: 4 * BEAT }, // second ink: pink. The lamps come on and the customers arrive
  { id: 'bulbs', dur: BEAT }, // the goods, close enough to count the dots
  { id: 'moon', dur: BEAT },
  { id: 'eyes', dur: 3 * BEAT }, // nobody has ever wanted anything as much as this bulb. Then something better
  { id: 'sun', dur: 2 * BEAT }, // third ink: yellow
  { id: 'poster', dur: 3 * BEAT }, // the finished print. One seller left over, and one customer
];
export const cues = {
  pink: 2 * BEAT,
  title: 3 * BEAT,
  bulbs: 6 * BEAT,
  moon: 7 * BEAT,
  slice: 7.375 * BEAT,
  eyes: 8 * BEAT,
  left: 9 * BEAT,
  glance: 10 * BEAT,
  sun: 11 * BEAT,
  poster: 13 * BEAT,
  sigh: 14 * BEAT,
  child: 14.5 * BEAT,
  lamp: 15.25 * BEAT,
};
