// Curiosity in G: a plucked figure that climbs, thins out when the blue goes, and comes home on one warm chord.
export const files = ['audio/vo.mp3'],
  seed = 11,
  master = { glue: 0.5, warmth: 0.25 };
export default (s, { duration, shots }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start]));
  s.bpm(92)
    .bus('music', { gain: -7, space: 0.3, size: 0.7 })
    .bus('drums', { gain: -11, space: 0.1 })
    .bus('fx', { gain: -9, space: 0.25 });
  s.file('audio/vo.mp3', 0, { bus: 'voice', gain: 0 });
  s.duck('music', 'voice', { depth: 5 }).duck('drums', 'voice', { depth: 4 });

  // chords follow the picture, not a grid: each lands on its cut
  const story = [
    ['lose', 'Gmaj9'],
    ['together', 'Em9'],
    ['scatter', 'Cmaj9'],
    ['noon', 'Gmaj7'],
    ['path', 'Am9'],
    ['lost', 'Em7'],
    ['red', 'Cadd9'],
  ];
  story.forEach(([id, c], i) => {
    const t = at[id],
      d = (story[i + 1] ? at[story[i + 1][0]] : duration) - t;
    s.chord('pad', c, t, d, { octave: 3, bright: id === 'lost' ? 0.15 : 0.35, attack: 0.25, release: 0.9, gain: -3 });
    s.note('sub', c[0] + '2', t, d * 0.9, { gain: -15 });
  });
  const step = s.beat(0.5);
  const run = (from, to, notes, o) => {
    let i = 0;
    for (let t = from; t < to - 0.05; t += step, i++)
      s.note('pluck', notes[i % notes.length], t, 0.6, {
        bright: 0.5,
        vel: 0.42 + 0.22 * ((i + 1) % 2),
        pan: i % 2 ? 0.35 : -0.35,
        ...o,
      });
  };
  run(at.together, at.scatter, ['E4', 'B4', 'G5', 'D5', 'F#5', 'B5']);
  run(at.scatter, at.noon, ['C4', 'G4', 'E5', 'B4', 'D5', 'G5']);
  run(at.path, at.lost, ['A3', 'E4', 'C5', 'G4', 'B4', 'E5']);
  ['E4', 'B4', 'G4', 'E4'].forEach((n, i) =>
    s.note('pluck', n, at.lost + 0.1 + i * 0.72, 1, { bright: 0.35 - i * 0.07, vel: 0.5 - i * 0.08 }),
  ); // the figure loses its notes with the light
  s.beats('shaker', 'x.xox.xo', { at: at.together, bars: 4, step: 0.5, gain: -6 });
  s.beats('kick', 'x...x...', { at: at.together, bars: 4, step: 0.5, gain: -5, tail: 0.2 });

  s.sfx('whoosh', 'open', { size: 0.3, dur: 0.9, gain: -5 });
  s.sfx('swell', 'noon', { dur: 0.9, gain: -5 });
  s.sfx('shimmer', 'noon', { gain: -9, root: 'G5' });
  s.sfx('whoosh', 12.2, { size: 1, dur: 1.9, peak: 0.55, gain: -3, pan: [-0.4, 0.4] }); // the planet turning
  s.sfx('impact', 'forty', { size: 0.35, bright: 0.2, gain: -8 });
  s.sfx('waves', at.red, { dur: duration - at.red, period: 5, gain: -4 });
  s.note('piano', 'E5', 'red', 2.4, { vel: 0.55 });
  s.note('piano', 'G5', 'red', 2.4, { vel: 0.4 });
  s.ride('music', [
    [0, 0],
    [duration - 0.9, 0],
    [duration, -30],
  ]);
};
