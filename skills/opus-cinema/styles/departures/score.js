// The board is the drummer: one click for every card that lands, taken from the same list that moves the cards.
import { landings, COLS, HERO } from './board.js';

export const seed = 11,
  master = { glue: 0.7, warmth: 0.35 };
const SR = 48000;
const make = (dur, fn) => Float32Array.from({ length: Math.ceil(dur * SR) }, (_, i) => fn(i / SR, i));
const grit = (i, k) => {
  const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

// A plastic card hitting a stack of plastic cards: a tick, the slap of the face, and the case answering underneath.
const flap = (k, body) =>
  make(0.09, (t, i) => {
    const ring = (f, decay) => Math.sin(6.2832 * f * t) * Math.exp(-t * decay),
      pitch = 1 + 0.13 * grit(k, 3);
    return (
      0.5 * grit(i, k) * Math.exp(-t * 900) +
      0.26 * grit(i, k + 9) * Math.exp(-t * 170) +
      0.3 * ring(2350 * pitch, 260) +
      0.2 * ring(3900 * pitch, 420) +
      body * ring(310 * pitch, 75)
    );
  });
const light = [...Array(9)].map((_, k) => flap(k, 0.22)),
  heavy = [...Array(4)].map((_, k) => flap(k + 20, 0.75));
export default (s, { duration, shots, cues }) => {
  s.bus('near', { gain: -2, space: 0.1, size: 0.25 })
    .bus('far', { gain: -3, space: 0.42, size: 0.8 })
    .bus('music', { gain: -6, space: 0.4, size: 0.8 })
    .bus('bed', { gain: -4 });
  const hall = shots[0].dur + shots[1].dur;

  // every card
  landings
    .filter((l) => l.t > 0.02)
    .forEach((l, i) => {
      const pan = (l.col / (COLS - 1) - 0.5) * 1.2,
        wide = l.t > hall && l.t < cues.dark;
      if (wide) s.put(light[i % light.length], l.t, { bus: 'far', gain: l.row === HERO ? -13 : -17, pan: pan * 0.4 });
      else
        s.put((l.slow ? heavy : light)[i % (l.slow ? heavy : light).length], l.t, {
          bus: 'near',
          gain: l.slow ? 1 : -5,
          pan: l.t < shots[0].dur ? 0 : pan,
        });
    });
  s.hit('tom', 'drop', { tune: 88, gain: -5 });

  // the building
  s.sfx('room', 0, { dur: duration, tone: 0.25, gain: 4 });
  s.note('sub', 'B1', 0, cues.dark, { gain: -17 });
  s.note('keys', 'B3', 0, cues.dark, { gain: -27, bright: 0.2 }); // the tube, humming
  ['D4', 'E4', 'A4'].forEach((n, i) => {
    const at = cues['place' + (i + 1)] + 0.12;
    s.note('piano', n, at, 1.3, { gain: -7 });
    s.note('bass', 'D2', at, 0.8, { bright: 0.15, gain: -9 });
  });
  s.sfx('swell', cues.wave + 0.2, { dur: 0.9, gain: -8 });
  s.note('piano', 'D3', 'wave', 1.6, { gain: -7 });
  s.sfx('impact', 'dark', { size: 0.35, gain: -5 });
  s.sfx('key', 'dark', { gain: 4 }); // somebody pulls the switch
  s.hush(cues.dark + 0.28, cues.s - 0.04);

  // the last word
  s.note('sub', 'D2', cues.s, 1.9, { gain: -16 });
  s.hit('tom', 'y', { tune: 74, gain: -4 });
  s.chord('pad', 'Dadd9', 'y', duration - cues.y - 0.4, {
    octave: 3,
    bright: 0.45,
    attack: 0.12,
    release: 0.5,
    gain: -4,
  });
  s.note('bass', 'D2', 'y', 1.6, { bright: 0.2, gain: -7 });
  s.note('piano', 'F#4', cues.y + 0.04, 2, { gain: -3 });
  s.note('piano', 'A4', cues.last + 0.42, 1.2, { gain: -6 });
  s.hit('kick', 'last', { punch: 0.5, tail: 0.12, tune: 70, gain: -4 });
  s.hit('tom', cues.last + 0.05, { tune: 120, gain: -10 }); // a suitcase is put down
};
