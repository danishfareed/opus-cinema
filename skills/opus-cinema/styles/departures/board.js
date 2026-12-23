// The machine itself, with no pictures and no sound in it: which card falls when.
// The film poses cards from this list and the score puts a click on every landing, so the two cannot disagree.
import { cues } from './timeline.js';

const clamp = (x) => Math.min(1, Math.max(0, x)),
  jitter = (n) => (Math.imul(n + 7, 2654435761) >>> 0) / 4294967296; // no 'opus' import: Node reads this file too

export const COLS = 7,
  ROWS = 11,
  HERO = 5; // HERO: the row the story happens on
export const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZØ0123456789';
const FIRST = [
  'NAIROBI',
  'TROMSØ',
  'HANOI',
  'QUITO',
  'PERTH',
  'OSAKA',
  'DAKAR',
  'YAKUTSK',
  'HOBART',
  'LIMA',
  'TBILISI',
];
const LATER = ['KARACHI', 'SUVA', 'TUNIS', 'NOME', 'ULSAN', '', 'MUSCAT', 'ACCRA', 'HAVANA', 'CUSCO', 'APIA'];

// A job turns one row into a new word. `at`: when its first letter lands. `sweep`: delay from letter to letter.
// `flips`: how many cards each drum runs through on the way. `rate`: cards per second.
const jobs = [
  { row: HERO, text: 'NUUK', at: cues.place1, sweep: 0.05, flips: 6, rate: 21 },
  { row: HERO, text: 'LHASA', at: cues.place2, sweep: 0.05, flips: 6, rate: 21 },
  { row: HERO, text: 'USHUAIA', at: cues.place3, sweep: 0.045, flips: 7, rate: 21 },
  ...LATER.map((text, row) => ({
    row,
    text,
    at: cues.wave + 0.05 + row * 0.035,
    sweep: 0.03,
    flips: 12,
    rate: 20,
  })).filter((j) => j.row !== HERO),
  ...[...Array(ROWS)].map((_, row) => ({
    row,
    text: '',
    at: cues.clear + 0.3 + (row > HERO ? row - 1 : row) * 0.085 + (row === HERO ? 0.38 : 0),
    sweep: 0.022,
    flips: 5,
    rate: 20,
  })),
];

const drums = [...Array(ROWS * COLS)].map((_, i) => ({
  row: Math.floor(i / COLS),
  col: i % COLS,
  start: FIRST[Math.floor(i / COLS)][i % COLS] ?? ' ',
  flips: [],
}));
const drumAt = (row, col) => drums[row * COLS + col];
const showing = (d) => d.flips.at(-1)?.b ?? d.start;
/** Queue one card on a drum: it lands at `land` after falling for `fall` seconds. `hang` makes it hesitate half way. */
const queue = (d, b, land, fall = 0.085, hang = false) =>
  d.flips.push({ a: showing(d), b, t: land - fall, fall, land, hang });

// The opening close-up runs one drum by hand: quick, slower, one card that hangs, stop.
const macro = drumAt(HERO, 1);
[
  [0.05, 'L'],
  [0.14, 'M'],
  [0.24, 'N'],
  [0.35, 'O'],
  [0.48, 'P'],
  [0.63, 'Q'],
  [0.8, 'R'],
].forEach(([land, c]) => queue(macro, c, land, 0.12));
queue(macro, 'S', cues.drop, 0.34, true);

for (const j of jobs)
  for (let col = 0; col < COLS; col++) {
    const d = drumAt(j.row, col),
      to = j.text[col] ?? ' ';
    if (to === showing(d)) continue; // nothing to do, so it keeps still
    const end = j.at + col * j.sweep + 0.03 * (jitter(col + j.row * 31) - 0.5),
      n = DRUM.indexOf(to);
    for (let k = j.flips - 1; k >= 0; k--) queue(d, DRUM[(n - k + DRUM.length) % DRUM.length], end - k / j.rate);
  }
// The last word. No riffling: each drum turns a single card. The fourth one runs, slows down, and thinks about it.
[
  ['S', cues.s],
  ['T', cues.t],
  ['A', cues.a],
].forEach(([c, land], col) => queue(drumAt(HERO, col), c, land, 0.17));
[
  ['P', 1.18],
  ['Q', 1.11],
  ['R', 1.03],
  ['S', 0.94],
  ['T', 0.83],
  ['U', 0.7],
  ['V', 0.55],
  ['W', 0.38],
  ['X', 0.2],
].forEach(([c, before]) => queue(drumAt(HERO, 3), c, cues.y - before, 0.1));
queue(drumAt(HERO, 3), 'Y', cues.y, 0.17);

/** How far a card has turned, 0 standing to 1 lying, k of the way through its fall. It topples: slow, then all at once. */
const topple = (f, k) => {
  if (!f.hang) return k ** 2.1;
  return k < 0.75
    ? 0.5 * Math.sin(((k / 0.75) * Math.PI) / 2) + 0.01 * Math.sin(k * 60) * (k / 0.75)
    : 0.5 + 0.5 * ((k - 0.75) / 0.25) ** 2;
};
/** Everything visible on one drum at time t: the letter above, the letter below, and the cards in the air. */
export function drum(i, t) {
  const d = drums[i];
  let top = d.start,
    low = d.start,
    since = 9;
  const air = [];
  for (const f of d.flips) {
    if (t < f.t) break;
    top = f.b;
    if (t >= f.land) {
      low = f.b;
      since = t - f.land;
    } else air.push({ a: f.a, b: f.b, turn: topple(f, clamp((t - f.t) / f.fall)) });
  }
  return { top, low, air, bounce: 0.055 * Math.exp(-since * 38) * Math.abs(Math.sin(since * 52)) };
}
/** Every landing in the film, for the score. */
export const landings = drums
  .flatMap((d) => d.flips.map((f) => ({ t: f.land, row: d.row, col: d.col, letter: f.b, slow: f.fall > 0.11 })))
  .sort((a, b) => a.t - b.t);
