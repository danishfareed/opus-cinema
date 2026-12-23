// A quiet room. The only event is a flame, so the score stays out of its way, then stops when it does.
export const seed = 4,
  master = { glue: 0.3, warmth: 0.4 };
export default (s, { duration }) => {
  s.bus('music', { gain: -5, space: 0.4, size: 0.7 })
    .bus('fx', { gain: -5, space: 0.18, size: 0.4 })
    .bus('bed', { gain: -4 });
  s.sfx('room', 0, { dur: duration, tone: 0.3, gain: -4 });
  s.sfx('match', 'strike', { gain: 3 });
  s.sfx('fire', 'strike', { dur: 7.75, crackle: 0.5, gain: 2 }); // ends on the cue `out`

  // one warm chord per shot, a piano note per line of text
  s.chord('pad', 'Fmaj9', 'strike', 2.3, { octave: 3, bright: 0.22, attack: 0.6, gain: -6 });
  s.note('piano', 'C5', 0.62, 1.8, { vel: 0.45, bright: 0.35 });
  s.chord('pad', 'Dm9', 'desk', 2.9, { octave: 3, bright: 0.26, attack: 0.4, gain: -5 });
  s.note('piano', 'A4', 2.78, 2, { vel: 0.45, bright: 0.35, pan: -0.15 });
  s.note('piano', 'E5', 3.35, 1.8, { vel: 0.35, bright: 0.3, pan: 0.2 });
  s.sfx('pop', 4.4, { tone: 0.1, gain: -20 });

  // twenty-five minutes in under three seconds: ticks that crowd together, a rising tone, then nothing
  s.chord('pad', 'Bbmaj7', 'burn', 2.6, { octave: 3, bright: 0.4, attack: 0.3, release: 0.12, gain: -4 });
  s.note('sub', 'Bb1', 'burn', 2.6, { gain: -14 });
  let t = 5.4,
    gap = 0.36;
  while (t < 8.02) {
    s.sfx('tick', t, { gain: -13 + 5 * ((t - 5.4) / 2.7), pan: Math.sin(t * 9) * 0.3 });
    t += gap;
    gap = Math.max(0.055, gap * 0.86);
  }
  s.sfx('riser', 'out', { dur: 2.3, from: 'F3', semis: 7, noise: 0.35, gain: -15 });

  // the name: the same chord it began with, and the first note again, an octave up
  s.note('sub', 'F1', 'name', 2.4, { gain: -13 });
  s.chord('pad', 'Fmaj9', 'name', 2.5, { octave: 3, bright: 0.3, attack: 0.12, gain: -4 });
  s.note('piano', 'F4', 'name', 2.5, { vel: 0.5, bright: 0.4 });
  s.note('piano', 'C6', 9.76, 2.3, { vel: 0.4, bright: 0.35, gain: -3 });
  s.note('bell', 'A5', 10.35, 1.8, { gain: -19, pan: 0.25 });
  s.ride('music', [
    [0, 0],
    [8.02, 0],
    [8.12, -60],
    [9.55, -60],
    [9.6, 0],
    [duration - 1, 0],
    [duration, -40],
  ]);
};
