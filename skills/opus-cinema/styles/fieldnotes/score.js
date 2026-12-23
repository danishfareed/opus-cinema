// A pen on paper, a held breath, then air. Every sheet that passes below is one plucked note, so the ear counts the months.
import { passes } from './timeline.js';
export const seed = 5;
export const master = { glue: 0.35, warmth: 0.3 };
export default (s, { duration, cues, shots }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start]));
  s.bus('music', { gain: -2, space: 0.45, size: 0.8 })
    .bus('fx', { gain: -4, space: 0.12, size: 0.3 })
    .bus('bed', { gain: -5 })
    .bus('pen', { gain: -8, space: 0.06, size: 0.2 });

  // the nib: short dry scratches while it draws, none while it hops
  const scratch = (from, to, gain, pan) => {
    let i = 0;
    for (let t = from; t < to; t += 0.075 + 0.04 * Math.abs(Math.sin(i * 2.7)), i++)
      s.sfx('paper', t, { dur: 0.12, gain: gain + 3 * Math.sin(i * 1.9), pan: pan + 0.1 * Math.sin(i), bus: 'pen' });
  };
  s.sfx('room', 0, { dur: at.fall + 1, tone: 0.5, gain: -2 });
  scratch(0.02, 0.2, -4, 0.35);
  s.sfx('tick', 0.34, { gain: -14, pan: 0.3, bus: 'pen' });
  scratch(0.36, 0.68, -4, 0.35);
  s.sfx('tick', 0.9, { gain: -10, pan: 0.15, bus: 'pen' });
  scratch(0.92, 1.18, -2, 0.2);
  scratch(1.34, at.cling, -2, 0.3);
  scratch(at.cling, cues.stop, 3, 0.1); // the macro is louder and closer
  s.note('piano', 'D4', 0.02, 2.4, { vel: 0.4, bright: 0.3 });
  s.note('piano', 'A4', 1.34, 2, { vel: 0.32, bright: 0.3, pan: 0.2 });

  // it holds on, it lets go
  s.sfx('riser', 'snap', { dur: 0.42, from: 'A4', semis: 5, noise: 0.1, gain: -20 });
  s.sfx('pop', 'snap', { tone: 0.55, gain: -2 });
  s.sfx('paper', cues.snap + 0.06, { dur: 0.3, gain: -4, bus: 'pen' });

  // the page goes. No table, no floor: the first low note of the film
  s.sfx('paper', cues.drop + 0.12, { dur: 0.7, gain: 4 });
  s.sfx('whoosh', cues.drop + 0.55, { dur: 1.5, size: 0.9, peak: 0.4, gain: -3, pan: [-0.2, 0.3] });
  s.hit('boom', cues.drop + 0.35, { tune: 58, gain: -9, bus: 'fx' });
  s.sfx('wind', cues.drop + 0.2, { dur: cues.touch - cues.drop - 0.15, strength: 0.6, gain: 1 });
  s.chord('pad', 'Dmaj9', cues.drop + 0.35, 2.3, { octave: 3, bright: 0.42, attack: 0.7, release: 0.8, gain: -3 });
  s.note('sub', 'D2', cues.drop + 0.35, 2.2, { gain: -12 });
  s.chord('pad', 'Bm9', at.close, 1.1, { octave: 3, bright: 0.4, attack: 0.15, release: 0.5, gain: -3 });
  s.note('sub', 'B1', at.close, 1, { gain: -12 });
  s.chord('pad', 'Gmaj9', at.year, 1.4, { octave: 3, bright: 0.6, attack: 0.1, release: 0.4, gain: -2 });
  s.note('sub', 'G1', at.year, 1.3, { gain: -11 });

  // one note per month, climbing
  ['D4', 'F#4', 'A4', 'B4', 'D5', 'E5', 'F#5', 'A5', 'B5', 'D6'].forEach((n, i) => {
    s.note('pluck', n, passes[i], 0.9, { bright: 0.6, vel: 0.7, gain: 2, pan: i % 2 ? 0.3 : -0.3 });
    s.note('marimba', n, passes[i], 0.5, { gain: -9 });
    s.sfx('paper', passes[i], { dur: 0.2, gain: -7, pan: i % 2 ? 0.4 : -0.4 });
  });
  s.sfx('swell', 'touch', { dur: 0.9, gain: -8 });

  // paper again, close and dry
  s.sfx('paper', cues.touch + 0.05, { dur: 0.35, gain: 3, bus: 'pen' });
  s.hit('tom', 'touch', { tune: 82, gain: -13, bus: 'fx' });
  s.sfx('room', cues.touch, { dur: duration - cues.touch, tone: 0.5, gain: -2 });
  scratch(cues.word, cues.dot - 0.14, 0, -0.15);
  s.sfx('tick', 'dot', { gain: 6, bus: 'pen' });
  s.sfx('click', 'dot', { tone: 0.2, gain: 0, bus: 'pen' });
  s.note('piano', 'D4', cues.touch + 0.02, 1.8, { vel: 0.42, bright: 0.3 });
  s.note('piano', 'A4', 'dot', 2, { vel: 0.38, bright: 0.35 });
  s.note('piano', 'D5', cues.dot + 0.02, 2, { vel: 0.42, bright: 0.4, pan: 0.15 });
  s.ride('music', [
    [0, 0],
    [duration - 0.35, 0],
    [duration, -30],
  ]);
};
