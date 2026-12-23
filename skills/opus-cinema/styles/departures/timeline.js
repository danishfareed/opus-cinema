export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'flap', dur: 1.6 }, // so close that you see one card fall
  { id: 'places', dur: 2.7 }, // one line of the board, changing its mind
  { id: 'hall', dur: 2.1 }, // all of it, and one suitcase. Then line by line it goes dark
  { id: 'stay', dur: 2.9 }, // four letters, taking their time
  { id: 'last', dur: 1.7 }, // the hall again. Two suitcases
];
export const cues = {
  drop: 1.1, // the card that hangs for a moment, lands here
  place1: 1.8,
  place2: 2.75,
  place3: 3.7, // first letter of each place lands
  wave: 4.4,
  clear: 4.9,
  dark: 6.15, // everything moves, then row after row is emptied
  s: 6.7,
  t: 7.1,
  a: 7.45,
  y: 8.7, // the last word
  lamp: 8.7,
  last: 9.3, // a warm light comes on with the Y; the second suitcase is put down
};
