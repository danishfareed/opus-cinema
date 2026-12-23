// 120 BPM: one beat is 15 frames, so every push lands on a whole frame.
export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'room', dur: 2.75 }, // four rows, and somebody keeps bringing in more furniture
  { id: 'inside', dur: 2 }, // the I is a door
  { id: 'wind', dur: 0.75 },
  { id: 'hill', dur: 1 },
  { id: 'dogs', dur: 0.75 }, // the one tiny thing in the film
  { id: 'go', dur: 2 },
  { id: 'here', dur: 1.5 }, // everybody has left except you
];
export const cues = {
  room: 0.5,
  chair: 1,
  wall: 1.5,
  phone: 1.75, // each noun shoves the last one out
  inside: 2.75,
  latch: 3.1,
  swing: 4.05, // the door clicks, hesitates, then goes
  wind: 4.75,
  hop1: 5.5,
  hop2: 5.75,
  hop3: 6,
  hop4: 6.25,
  dogs: 6.5,
  go: 7.25,
  out: 7.5,
  side: 7.75,
  stop: 8,
  leave: 8.75,
  here: 9.25,
};
