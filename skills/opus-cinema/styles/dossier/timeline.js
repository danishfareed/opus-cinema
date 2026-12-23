export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'title', dur: 1.6 }, // a title, typed while you watch
  { id: 'photos', dur: 2.1 }, // before, after, and four minutes in between
  { id: 'suspects', dur: 1.7 }, // three names, three lines through them
  { id: 'print', dur: 1.2 }, // the thumb that held the fork, and its scar
  { id: 'officer', dur: 2.2 }, // the last page. The pencil sees it before it understands it
  { id: 'closed', dur: 2.2 }, // so that is the end of that
];
export const cues = {
  type: 0.12,
  bell: 1.32,
  photo: 1.6,
  slide: 2.35,
  crumbs: 2.8,
  list: 3.7,
  strike1: 4.15,
  strike2: 4.55,
  strike3: 4.95,
  print: 5.4,
  scar: 5.75,
  officer: 6.6,
  start: 7.6,
  stop: 7.86,
  back: 8.42,
  closed: 8.8,
  bar1: 8.98,
  bar2: 9.42,
  stamp: 10.0,
  fork: 10.5,
};
export const TITLE = ['THE LAST', 'SLICE'];
const TYPED = 4; // "THE " is on the page before the film starts, so the first frame already says something
/** When each key of the title is struck: a person, not a metronome. */
export const keys = [...TITLE.join(' ')].map((_, i) =>
  i < TYPED ? -1 : cues.type + (i - TYPED) * 0.105 + [0, 0.012, -0.01, 0.03, 0.02, 0, 0.03, 0.01][i % 8],
);
