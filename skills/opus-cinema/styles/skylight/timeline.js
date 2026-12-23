// Shot lengths follow the recorded voice: each picture arrives a breath before its sentence.
export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'lose', dur: 3.1 }, // a real sky draining from blue to red in one breath
  { id: 'together', dur: 2.78 }, // white light opened up: seven waves, one journey
  { id: 'scatter', dur: 2.96 }, // photons falling through air, scattered in proportion to 1/λ⁴
  { id: 'noon', dur: 2.0 }, // and the sky that makes
  { id: 'path', dur: 3.9 }, // the Earth turns a quarter: the air path grows 38 times. Drawn to scale
  { id: 'lost', dur: 3.4 }, // the same seven strands, dying one by one
  { id: 'red', dur: 2.86 }, // what made it through
];
export const cues = { open: 3.75, noon: 8.84, turn: 11.35, forty: 12.95, gone: 16.6, red: 18.14 };
