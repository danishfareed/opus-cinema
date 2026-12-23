// A cell divides, and the film follows one of the two until it is the cell that you saw first. Then it starts again.
// Nine seconds are fifteen beats at 100 a minute: five bars of a slow waltz, so the music closes the circle too.
export const size = '9:16',
  fps = 30,
  bpm = 100;
export const shots = [
  { id: 'one', dur: 2.4 }, // a cell among others. Its nucleus dissolves
  { id: 'line', dur: 2.4 }, // close: everything it knows, copied, lines up, waits, and is pulled apart
  { id: 'two', dur: 4.2 }, // wide: it pinches in two, they let go, and one of them comes nearer
];
export const cues = { part: 4.2, free: 6.6 };
