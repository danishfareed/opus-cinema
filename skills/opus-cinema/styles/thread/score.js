// The line is a sound too: one held string note runs under the whole film, and everything else is something done to it.
import { travel, MONTH, END } from './timeline.js';
export const seed = 11,
  master = { glue: 0.35, warmth: 0.35 };
export const silent = ['leave', 'arrive']; // the camera moves off and stops, and only the string goes on
export default (s, { duration, cues }) => {
  s.bus('music', { gain: -4, space: 0.42, size: 0.72 })
    .bus('fx', { gain: -4, space: 0.2, size: 0.45 })
    .bus('bed', { gain: -3 });
  s.sfx('room', 0, { dur: duration, tone: 0.35, gain: -3 });

  // the question: two notes that ask, and the string that waits
  s.note('strings', 'D4', 0, cues.stop1 + 0.1, { attack: 0.5, release: 0.25, bright: 0.28, gain: -11 });
  s.note('piano', 'A4', 0.12, 1.6, { vel: 0.55, bright: 0.4 }).note('piano', 'D5', 0.5, 1.6, { vel: 0.5, bright: 0.4 });
  s.chord('pad', 'Dsus2', 0, 1.7, { octave: 3, bright: 0.22, attack: 0.5, release: 0.6, gain: -8 });
  s.sfx('click', 'seen', { tone: 0.25, gain: 1 });

  // three winters: one stitch per month passed, a low note per winter
  let month = Math.ceil(travel(cues.leave) / MONTH);
  for (let t = cues.leave; t < cues.arrive; t += 0.002)
    if (travel(t) > month * MONTH) {
      month++;
      s.sfx('key', t, { gain: -2, pan: Math.sin(month) * 0.35 });
    }
  const passes = (y) => {
    let t = cues.leave;
    while (t < cues.arrive && travel(t) < y) t += 0.004;
    return t;
  };
  ['D3', 'C3', 'A2'].forEach((n, i) => {
    const t = passes(END - 0.2 - MONTH * 12 * (2 - i));
    s.note('bass', n, t, 0.5, { bright: 0.3, gain: -6 }).hit('tom', t, { tune: 70 - i * 8, gain: -7 });
  });
  s.sfx('whoosh', 2.75, { dur: 1.9, size: 0.9, peak: 0.52, pan: [-0.3, 0.3], gain: -5 });

  // typing: the loops bounce in turn, so three small notes climb and never resolve
  const typing = (on, off, first) =>
    ['A4', 'C5', 'E5'].forEach((n, i) => {
      for (let t = on + 0.02 + i * 0.132; t < off; t += 0.661)
        s.note('marimba', n, t, 0.3, { vel: first ? 0.5 : 0.42, pan: -0.25 + i * 0.25 });
    });
  typing(cues.type1, cues.stop1, true);
  typing(cues.type2, cues.sorry, false);
  s.note('pluck', 'D3', cues.stop1 + 0.1, 0.4, { bright: 0.25, vel: 0.5 }); // pulled flat. Then only the kitchen

  // sent, and taken back
  s.sfx('pop', 'sorry', { tone: 0.2, gain: -5 }).chord('keys', 'Gm9', 'sorry', 0.9, {
    octave: 3,
    bright: 0.25,
    gain: -2,
  });
  s.sfx('riser', 'flat', { dur: 0.42, from: 'D4', semis: 14, noise: 0.35, gain: -15 });
  s.note('pluck', 'D4', 'flat', 0.5, { bright: 0.85, vel: 0.9 }).note('pluck', 'D3', 'flat', 0.5, {
    bright: 0.6,
    vel: 0.7,
  });
  s.hush(cues.flat + 0.24, cues.write, { buses: ['music'], fade: 0.12 });

  // the line writes: the only melody in the film, played legato by the string that has been waiting
  const step = (cues.wrote - cues.write) / 5;
  ['D4', 'F4', 'A4', 'C5', 'A4'].forEach((n, i) =>
    s.note('strings', n, cues.write + i * step, step * 1.15, {
      attack: 0.07,
      release: 0.35,
      bright: 0.45,
      gain: -4 + i * 0.4,
    }),
  );
  s.sfx('paper', cues.write + 0.3, { dur: 0.95, gain: -13 });
  s.note('piano', 'A5', 'wrote', 1.6, { vel: 0.5, bright: 0.4 });

  // somebody gets up and puts the kettle on
  s.sfx('pop', cues.kettle + 0.12, { tone: 0.35, gain: -6 });
  s.chord('pad', 'Fmaj9', 'kettle', 1.5, { octave: 3, bright: 0.4, attack: 0.25, release: 0.5, gain: -2 }).note(
    'sub',
    'F2',
    'kettle',
    1.5,
    { gain: -13 },
  );
  s.note('piano', 'F4', cues.kettle + 0.12, 1.6, { vel: 0.55 })
    .note('piano', 'C5', cues.kettle + 0.42, 1.4, { vel: 0.5 })
    .note('piano', 'A4', cues.kettle + 0.86, 1.2, { vel: 0.48 });
  s.sfx('shutter', 'lamp', { gain: 5, pan: 0.3 }).sfx('fire', cues.lamp + 0.08, {
    dur: duration - cues.lamp - 0.1,
    crackle: 0.15,
    gain: 3,
    pan: 0.3,
  });
};
