// The radio is playing, so taking it apart takes the music apart: no shell, no drums; no speaker, no bass; no battery, nothing.
// It comes back whole when the switch clicks. One small brass voice was not in the first verse.
import { LANDS, cues as C } from './timeline.js';
export const seed = 8,
  master = { glue: 0.45, warmth: 0.2 };

const BEAT = 0.5;
const VERSE = [
    ['Fmaj9', 'F2'],
    ['Em7', 'E2'],
    ['Dm9', 'D2'],
    ['G7', 'G2'],
  ],
  ANSWER = [
    ['Fmaj9', 'F2'],
    ['Em7', 'E2'],
    ['Dm9', 'D2'],
    ['Cmaj9', 'C2'],
  ];
const TUNE = 'A5 . C6 . B5 G5 . E5 F5 . A5 . G5 D5 . .'.split(' '),
  REPLY = 'A5 . C6 . B5 G5 E5 C6'.split(' '); // eighth notes

export default (s, { duration }) => {
  s.bpm(120)
    .bus('music', { gain: -5, space: 0.14, size: 0.3 })
    .bus('drums', { gain: -7, space: 0.08, size: 0.25 })
    .bus('fx', { gain: -3, space: 0.16, size: 0.4 });
  s.sfx('room', 0, { dur: duration, tone: 0.5, gain: -16 });

  // first verse: each layer plays until its part has gone
  TUNE.forEach((n, i) => {
    const t = (i * BEAT) / 2;
    if (n !== '.' && t < C.battery) voice(s, n, t, t < C.speaker ? 0 : -7);
  });
  VERSE.concat(VERSE).forEach(([chord, root], i) => {
    const t = i * BEAT;
    if (t < C.board) s.chord('keys', chord, t, 0.4, { octave: 4, gain: -11, vel: 0.6 });
    if (t < C.speaker) s.note('bass', root, t, 0.35, { gain: -6 });
    if (t < C.shell) s.hit('kick', t, { gain: -5 }).hit('hat', t + BEAT / 2, { gain: -13 });
  });

  // the screw: a tick for every half turn, closer and closer, then air
  for (let i = 0; i < 13; i++) s.sfx('key', C.turn + 0.82 * (i / 13) ** 0.7, { gain: i ? -5 : 2, pan: -0.2 });
  // every part leaves with its own note, and the notes climb down the stack
  for (const [name, note, size] of [
    ['shell', 'C6', 0.5],
    ['dial', 'A5', 0.3],
    ['speaker', 'E5', 0.35],
    ['board', 'D5', 0.3],
    ['battery', 'A4', 0.4],
  ])
    s.sfx('whoosh', C[name] + 0.12, { dur: 0.45, size, gain: -11, pan: [0, 0.2] })
      .note('bell', note, name, 0.6, { gain: -10 })
      .sfx('key', name, { gain: 4 });
  // the battery is out: a small sigh, and only the room is left
  s.sfx('drop', C.battery + 0.05, { dur: 0.7, from: 420, to: 90, gain: -14 });
  s.chord('pad', 'Dm9', C.between - 0.4, 2, { octave: 4, bright: 0.25, attack: 0.5, release: 0.6, gain: -15 }).note(
    'marimba',
    'A5',
    'between',
    0.4,
    { gain: -7 },
  );
  s.note('marimba', 'E6', C.between + 0.5, 0.4, { gain: -11, pan: 0.3 }).note('marimba', 'D6', C.between + 1, 0.4, {
    gain: -11,
    pan: -0.3,
  });

  // home again
  s.sfx('whoosh', C.snap + 0.1, { dur: 0.5, size: 0.6, gain: -5 });
  const down = [LANDS.battery, LANDS.board, LANDS.speaker, LANDS.dial, LANDS.shell];
  down.forEach((t, i) =>
    s
      .sfx('key', t, { gain: 3 })
      .sfx('click', t, { tone: 0.1 + 0.12 * i, gain: 1 })
      .hit('tom', t, { gain: -12 + i }),
  );
  LANDS.screws.forEach((t, i) =>
    s
      .sfx('click', t, { tone: 0.7 + 0.1 * i, gain: 0, pan: [-0.3, 0.3, 0.3][i] })
      .note('bell', ['C6', 'E6', 'G6'][i], t, 0.12, { gain: -12 }),
  );
  s.sfx('impact', 'thud', { size: 0.2, bright: 0.5, gain: -4 }).hit('rim', 'thud', { gain: -4 });
  s.hush(C.thud + 0.4, C.on - 0.02);

  // the switch, and the whole band
  s.sfx('click', 'on', { tone: 0.2, gain: 5 }).sfx('key', 'on', { gain: 4 });
  REPLY.forEach((n, i) => n !== '.' && voice(s, n, C.on + (i * BEAT) / 2, 0));
  ANSWER.forEach(([chord, root], i) => {
    const t = C.on + i * BEAT;
    s.chord('keys', chord, t, 0.42, { octave: 4, gain: -9, vel: 0.7 }).note('bass', root, t, 0.38, { gain: -4 });
    s.hit('kick', t, { gain: -3 }).hit('hat', t + BEAT / 2, { gain: -11 });
    if (i % 2) s.hit('snare', t, { gain: -10 });
  });
  // the spare: quiet while it is out of focus, and once more on its own when everybody else has stopped
  for (let i = 1; i < 5; i++) {
    const t = C.on + i * BEAT,
      near = i > 2 ? -5 : -14;
    s.note('bell', 'G6', t + 0.19, 0.2, { gain: near, pan: 0.25 }).sfx('tick', t + 0.19, { gain: near + 6, pan: 0.25 });
  }
};

/** The tune: a plucked string with a wooden edge, as a small loudspeaker would have it. */
const voice = (s, note, t, gain) =>
  s.note('pluck', note, t, 0.3, { gain: gain - 4, bright: 0.6 }).note('marimba', note, t, 0.25, { gain: gain - 8 });
