import { loaves, order } from './counter.js';
export const seed = 6;
export const loop = true;
export const silent = ['last'];
export const master = { glue: 0.4, warmth: 0.3 };

// Eleven loaves, eleven notes in a two-bar figure. A loaf that has gone no longer plays, so the tune sells out with the counter.
const figure = {
  rings: [0, 'C4'],
  cross: [2, 'E4'],
  croissantA: [3, 'G4'],
  rollA: [4, 'D5'],
  batard: [6, 'C5'],
  croissantB: [7, 'G4'],
  sesame: [8, 'A3'],
  fendu: [10, 'E4'],
  rollB: [11, 'A4'],
  poppy: [12, 'E5'],
  leaf: [14, 'G5'],
};
const up = (n) => n.replace(/\d/, (d) => +d + 1);

export default (s, { duration, cues }) => {
  s.bpm(120)
    .bus('music', { gain: -5, space: 0.3, size: 0.55 })
    .bus('fx', { gain: -1, space: 0.18, size: 0.3 })
    .bus('bed', { gain: -8 });
  s.sfx('room', -0.4, { dur: duration + 0.4 });

  // six: the last loaf is set down, the shop bell rings
  s.hit('tom', 'land', { gain: -5, bus: 'fx' })
    .sfx('paper', 'land', { start: true, gain: -12 })
    .hit('rim', 'land', { gain: -15, bus: 'fx' });
  s.sfx('shopbell', 'open', { gain: -2, pan: 0.25 });
  [0.35, 0.75, 1.15].forEach((d, i) =>
    s.sfx('footstep', cues.open + d, { hard: 0.35, gain: -9 - i, pan: -0.3 + i * 0.1 }),
  ); // the first customer

  // warm: crust singing as it cools
  s.sfx('crust', 2.2, { dur: 2.7, gain: 2 });

  // the figure
  for (let n = 0; ; n++) {
    const t = 0.5 + n * 0.25;
    if (t > cues.last + 0.05) break;
    for (const l of loaves) {
      const [slot, pitch] = figure[l.kind];
      if (n % 16 !== slot || t >= l.gone - 0.02) continue;
      const vel = 0.42 + (slot % 4 ? 0 : 0.14),
        pan = Math.max(-0.4, Math.min(0.4, l.x * 0.14));
      s.note('marimba', pitch, t, 0.5, { vel, pan });
      s.note('pluck', pitch, t, 0.35, { vel: vel * 0.6, gain: -8, pan });
    }
  }
  s.chord('pad', 'Cadd9', 0.3, 4.3, { octave: 3, bright: 0.22, attack: 0.5, gain: -13 });
  s.chord('pad', 'Am7', cues.turn, 2.6, { octave: 3, bright: 0.25, gain: -13 }).chord(
    'pad',
    'Fadd9',
    cues.turn + 2.5,
    2.5,
    { octave: 3, bright: 0.3, gain: -12 },
  );
  s.note('bass', 'A1', cues.turn, 2.3, { gain: -10 }).note('bass', 'F1', cues.turn + 2.5, 2.3, { gain: -9 });
  s.beats('shaker', 'x.x.x.x.', { at: 'turn', bars: 2.5, step: 0.5, gain: -20 });

  // every loaf that goes: grip, wood, bag, and its own note one octave up
  order.forEach((l, i) => {
    const pan = Math.max(-0.45, Math.min(0.45, l.x * 0.16)),
      last = l.kind === 'leaf';
    s.hit(i % 2 ? 'rim' : 'tom', l.gone, { gain: last ? -9 : -11, pan, bus: 'fx' }).sfx('paper', l.gone, {
      start: true,
      gain: last ? -5 : i % 3 ? -16 : -12,
      pan,
    });
    if (!last) s.note('marimba', up(figure[l.kind][1]), l.gone, 0.6, { vel: 0.62, pan }); // the last one makes no music
  });

  // last: one loaf, one note, asked twice
  s.note('marimba', 'G5', cues.last + 0.5, 0.6, { vel: 0.34 }).note('marimba', 'G5', cues.last + 1.25, 0.6, {
    vel: 0.26,
  });
  s.hush(cues.gone + 0.42, cues.nine);

  // nine: the turn lands, the bell rings once more, and the last chord leans back towards the first
  s.hit('boom', 'nine', { gain: -9, bus: 'fx' })
    .hit('tom', 'nine', { gain: -7, bus: 'fx' })
    .sfx('paper', 'nine', { start: true, gain: -15 });
  s.chord('pad', 'Cadd9', 'nine', 2.4, { octave: 3, bright: 0.35, attack: 0.05, gain: -9 }).note(
    'bass',
    'C2',
    'nine',
    2.2,
    { gain: -8 },
  );
  s.chord('marimba', 'Cadd9', 'nine', 1.2, { octave: 4, vel: 0.5 });
  s.sfx('shopbell', cues.nine + 0.75, { gain: -4.5, pan: 0.25 });
  [1.0, 1.38, 1.8].forEach((d, i) =>
    s.sfx('footstep', cues.nine + d, { hard: 0.35, gain: -8 - i, pan: 0.3 - i * 0.1 }),
  ); // somebody comes in, slows down, stops
};
