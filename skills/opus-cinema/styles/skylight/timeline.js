// Shot lengths follow the sentences: each picture arrives a breath before its words.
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
// what it says: from, to, words. Break where you would breathe
export const says = [
  [0.1, 1.4, 'A sunset isn’t turning red.'],
  [1.6, 3.05, 'It’s losing its blue.'],
  [3.3, 4.4, 'Sunlight is every colour'],
  [4.5, 5.8, 'travelling together.'],
  [6.0, 7.3, 'Air scatters blue'],
  [7.4, 8.75, 'four times more than red.'],
  [8.95, 10.7, 'That’s your blue sky at noon.'],
  [11.0, 12.7, 'Sunset light crosses'],
  [12.9, 14.6, 'almost forty times more air.'],
  [14.9, 16.3, 'Long before it reaches you,'],
  [16.5, 18.0, 'the blue is gone.'],
  [18.3, 20.6, 'Red is what made it through.'],
];
export const cues = { open: 3.75, noon: 8.84, turn: 11.35, forty: 12.95, gone: 16.6, red: 18.14 };
