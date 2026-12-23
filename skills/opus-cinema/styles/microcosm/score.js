// A slow waltz for something very small. `loop` plays it round, so the last notes are still ringing when the film starts again.
import { bpm } from './timeline.js';
export const seed = 11,
  loop = true,
  master = { glue: 0.3, warmth: 0.35 };
export default (s, { duration, shots, cues }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start])),
    beat = 60 / bpm,
    bar = 3 * beat;
  s.bus('water', { gain: -3 }).bus('body', { gain: -4 }).bus('music', { gain: 0, space: 0.08, size: 0.5 });
  s.bus('life', { gain: 0, space: 0.1, size: 0.4 });

  s.sfx('room', -0.4, { dur: duration + 0.4, tone: 0.1, gain: 8, bus: 'water' }); // starts one fade early, so it meets its own end

  const mallet = (note, time, o = {}) => s.note('marimba', note, time, 1.5, { vel: 0.7, bright: 0.6, ...o });
  // the waltz: low, high, high. The third bar holds its breath
  const bars = [['F2', 'C4', 'A4'], ['D2', 'C4', 'F4'], ['Bb1'], ['G2', 'Bb3', 'F4'], ['C2', 'G4', 'Bb4']];
  bars.forEach(([low, two, three], n) => {
    s.note(
      'sub',
      low.replace(/\d/, (d) => Math.max(1, d - 1)),
      n * bar,
      1.1,
      { gain: -9, bus: 'body' },
    );
    mallet(
      low.replace(/\d/, (d) => +d + 1),
      n * bar,
      { gain: 2 },
    );
    if (two) mallet(two, n * bar + beat, { gain: -2, pan: -0.25 });
    if (three) mallet(three, n * bar + 2 * beat, { gain: -3, pan: 0.25 });
  });
  s.chord('pad', 'Fmaj9', at.one, 2.6, { octave: 3, attack: 0.9, release: 1.2, bright: 0.2, gain: -8 });
  s.chord('pad', 'C7sus4', 3 * bar, 3.4, { octave: 3, attack: 1.2, release: 1.4, bright: 0.25, gain: -8 });

  // the line: one held note that tightens until everything lets go of it
  s.note('strings', 'C5', at.line, cues.part - at.line, { attack: 1.6, release: 0.03, bright: 0.45, gain: -9 });
  // apart: the same run up, twice, once in each ear. A copy
  ['F4', 'A4', 'C5', 'E5', 'G5'].forEach((note, i) =>
    [-0.85, 0.85].forEach((pan, ear) =>
      mallet(note, cues.part + (i * beat) / 4 + ear * 0.028, { pan, gain: 2 - i, bright: 0.6 }),
    ),
  );
  s.sfx('whoosh', cues.part + 0.12, { dur: 0.6, size: 0.35, pan: [0, 0], gain: -6, bus: 'life' });

  // free: two small bodies of water spring back
  s.sfx('pop', cues.free, { tone: 0.15, gain: 8, bus: 'life' });
  [
    [-0.7, 210],
    [0.7, 260],
  ].forEach(([pan, hz], i) =>
    s.sfx('drop', cues.free + i * 0.07, { from: hz, to: hz * 2.6, dur: 0.24, gain: 0, pan, bus: 'life' }),
  );
  mallet('F5', cues.free, { pan: -0.5, gain: 1 });
  mallet('F5', cues.free + beat / 2, { pan: 0.5, gain: -1 });

  // small traffic, all the time
  [0.35, 1.02, 1.5, 2.15, 2.9, 3.3, 5.2, 5.75, 7.0, 7.65, 8.1, 8.55].forEach((time, i) =>
    s.sfx('pop', time, { tone: (i * 0.37) % 1, gain: -9 - (i % 3) * 3, pan: ((i * 0.61) % 1.6) - 0.8, bus: 'life' }),
  );
  for (let n = 0; n < 5; n++) s.sfx('heartbeat', n * bar, { gain: -4, bus: 'body' });
};
