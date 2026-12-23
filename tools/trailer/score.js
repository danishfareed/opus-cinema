import { prompts, wall, beat } from './timeline.js';
export const seed = 12,
  master = { glue: 0.5, warmth: 0.3 };
export default (s, { duration }) => {
  s.bpm(100)
    .bus('music', { gain: -5, space: 0.25, size: 0.7 })
    .bus('drums', { gain: -7, space: 0.08 })
    .bus('fx', { gain: -4, space: 0.1, size: 0.4 });
  s.sfx('room', 0, { dur: duration, tone: 0.3 });

  // every letter is a key you can hear
  for (const p of prompts) {
    [...p.text].forEach((c, i) =>
      s.sfx('key', p.typing + i / p.cps, { gain: c === ' ' ? -9 : -12 + ((i * 7) % 5), pan: -0.25 }),
    );
    s.sfx('key', p.at, { gain: 1, pan: -0.2 }).sfx('impact', p.at, { size: 0.12, gain: -9 });
  }
  // the music joins one instrument at a time
  const chords = [
    [4, 'Dm9', 6],
    [10, 'Bbmaj9', 6],
    [16, 'Fadd9', 4],
    [20, 'Gm9', 3],
    [23, 'Dm9', 3],
    [26, 'Bbmaj9', 2],
    [28, 'Cadd9', 2],
    [30, 'Dm9', 3],
    [33, 'Bbmaj9', 2],
    [35, 'Cadd9', 2],
  ];
  for (const [b, name, len] of chords) {
    s.chord('pad', name, beat(b), beat(len), {
      octave: 3,
      bright: 0.28 + b * 0.006,
      attack: 0.08,
      release: 0.4,
      gain: -3,
    });
    s.note('sub', /^[A-G][b#]?/.exec(name)[0] + '2', beat(b), beat(len) * 0.92, { gain: -13 });
  }
  s.seq('pluck', 'D4 . A4 . F4 . C5 . D4 . A4 . E5 . C5 .', { at: beat(10), step: 0.5, bright: 0.4, vel: 0.5 });
  s.seq('pluck', 'D4 A4 F4 C5 D4 A4 E5 C5 Bb3 F4 D5 A4 Bb3 F4 C5 A4 F4 C5 G4 A4 G4 D5 Bb4 F4', {
    at: beat(18),
    step: 0.5,
    bright: 0.5,
    vel: 0.55,
  });
  s.beats('kick', 'x...x...x...x...', { at: beat(16), bars: 3, step: 0.25 });
  s.beats('shaker', 'x.xox.xox.xox.xo', { at: beat(20), bars: 2, step: 0.25, gain: -4 });
  s.beats('kick', 'x...x...x...x...', { at: beat(28), bars: 2, step: 0.25, gain: 1 });
  s.beats('clap', '....x.......x...', { at: beat(28), bars: 2, step: 0.25, gain: -3 });
  s.beats('hat', 'x.x.x.x.x.x.x.x.', { at: beat(30), bars: 1, step: 0.25, gain: -2 });
  s.beats('tom', 'x.xxx.xx', { at: beat(35), bars: 1, step: 0.25, gain: -2 });
  s.sfx('riser', 'columns', { dur: 1.6, gain: -9 })
    .sfx('swell', 'all', { dur: 1.4, gain: -6 })
    .sfx('impact', 'all', { size: 0.6, gain: -4 });
  s.sfx('riser', 'out', { dur: 2.2, gain: -8 });

  // everything stops. Someone types the name
  s.hush('out', wall.name - 0.05, { buses: ['music', 'drums'] });
  [...'Opus Cinema'].forEach((c, i) => s.sfx('key', wall.name + (i + 1) / 17, { gain: c === ' ' ? -7 : -9 }));
  s.chord('pad', 'Dadd9', wall.name + 0.72, 3, { octave: 3, bright: 0.4, attack: 0.05 }).note(
    'sub',
    'D2',
    wall.name + 0.72,
    2.6,
    { gain: -12 },
  );
  s.note('piano', 'F#5', wall.name + 1.0, 2.4, { vel: 0.5 }).note('piano', 'A5', wall.name + 1.6, 2.2, { vel: 0.4 });
  s.ride('music', [
    [0, 0],
    [duration - 0.7, 0],
    [duration, -40],
  ]);
};
