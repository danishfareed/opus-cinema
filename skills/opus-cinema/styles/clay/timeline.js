// 24 frames a second, so a drawing held "on twos" is exactly two frames long.
export const size = '9:16',
  fps = 24;
export const shots = [
  { id: 'mon', dur: 1.75 }, // asleep, then the alarm
  { id: 'eye', dur: 1.25 }, // the effort of one eyelid
  { id: 'slap', dur: 2.75 }, // peace, and what it costs
  { id: 'stare', dur: 1.25 }, // reading it
  { id: 'no', dur: 1.5 }, // the edit
  { id: 'sleep', dur: 2.0 },
];
export const cues = {
  ring: 0.75,
  open: 2.25,
  slap: 3.5,
  peg: 4.25,
  now: 4.833,
  pop: 5.875,
  grab: 7.417,
  pluck: 7.833,
  sleep: 8.5,
};
