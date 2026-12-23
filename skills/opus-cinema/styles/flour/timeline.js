export const size = '9:16';
export const fps = 30;
export const shots = [
  { id: 'six', dur: 2.5 }, //  the last loaf lands: We open at 6
  { id: 'warm', dur: 2.0 }, // crust up close, the first loaf is taken
  { id: 'turn', dur: 5.0 }, // half a turn; the counter empties
  { id: 'last', dur: 2.5 }, // one left
  { id: 'nine', dur: 3.0 }, // the same shape, without bread: Sold out by 9
];
export const cues = { land: 0.3, open: 1.0, first: 3.75, turn: 4.5, last: 9.5, gone: 11.25, nine: 12.5 };
// The words that lie in the flour. `name` is written small inside the 9 when you fill it in.
export const words = { six: 'We open at', nine: 'Sold out by', name: '' };
