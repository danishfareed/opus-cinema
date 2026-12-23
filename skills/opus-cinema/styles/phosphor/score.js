// A detective's band, as small as it gets: a walking bass, finger snaps, one vibraphone. It stops when the question gets personal.
import { keys, questioned, BEAT } from './timeline.js';
export const seed = 42,
  master = { glue: 0.4, warmth: 0.4 };
export default (s, { duration, cues }) => {
  s.bus('music', { gain: -4, space: 0.3, size: 0.5 }).bus('drums', { gain: -7, space: 0.35, size: 0.5 });
  s.bus('fx', { gain: -4, space: 0.12, size: 0.3 }).bus('bed', { gain: -6 });
  s.sfx('room', 0, { dur: duration, tone: 0.3, gain: -2 });
  s.note('drone', 'B1', 0, duration, { bright: 0.12, gain: -19, bus: 'bed' }); // the hum of the set: about 60 Hz, and the sixth of D minor

  // hands on the keyboard. The enter key is the one that means it
  keys.forEach((t, i) => s.sfx('key', t, { gain: i % 4 ? 0 : 2, pan: Math.sin(i * 2.4) * 0.3 }));
  s.sfx('key', 'enter', { gain: 6, pan: 0.35 }).hit('tom', 'enter', { tune: 95, gain: -8 });

  // the count: one dry tick for every fifty commits, so it slows down as it closes in
  for (let t = cues.count, last = 0; t < cues.counted + 0.01; t += 0.004) {
    const fifty = Math.floor(questioned(t) / 50);
    if (fifty > last) {
      last = fifty;
      s.sfx('tick', t, { gain: -4, pan: 0.2 });
    }
  }

  // the walk begins when the case is opened, and each line of evidence lands on a step
  const walk = ['D2', 'F2', 'G2', 'Ab2', 'A2', 'C3', 'A2'];
  walk.forEach((note, i) => {
    const t = cues.count + i * BEAT;
    if (t > cues.who) return;
    s.note('pluck', note, t, 0.5, { bright: 0.3, decay: 0.45, vel: 0.9, gain: 3 }).note('bass', note, t, 0.34, {
      bright: 0.22,
      gain: -7,
    });
    if (i % 2) s.hit('rim', t, { gain: 1, pan: -0.25 }).hit('clap', t, { gain: -12, pan: -0.25 }); // fingers
    s.hit('shaker', t + BEAT * 0.66, { gain: -4, pan: 0.3 });
  });
  const vibes = (names, at, gain = 0) =>
    names.forEach((n, i) => {
      s.note('bell', n, at + i * 0.012, 0.4, { gain: gain - 14 }).note('keys', n, at + i * 0.012, 0.5, {
        bright: 0.35,
        gain: gain - 5,
      });
    });
  vibes(['F4', 'A4'], cues.broke);
  vibes(['E4', 'Ab4'], cues.fix);
  vibes(['F4', 'A4', 'C5'], cues.when);
  vibes(['Ab4', 'B4', 'D5'], cues.who, 1); // a question mark, made of a diminished chord
  ['broke', 'fix', 'when', 'who'].forEach((cue) => s.sfx('tick', cue, { gain: 2 }));

  // then nobody plays. The set hums. And there it is
  s.hush(cues.who + 0.42, cues.you, { buses: ['music', 'drums', 'fx'], fade: 0.1 });
  s.hit('boom', 'you', { tune: 50, gain: -1 }).sfx('impact', 'you', { size: 0.35, bright: 0.3, gain: -6 });
  ['D2', 'A2', 'F3', 'Db4', 'E4'].forEach((n) =>
    s.note('piano', n, cues.you, 0.9, { vel: 0.85, bright: 0.5, gain: -1 }),
  );
  s.note('strings', 'Db5', cues.you, 0.8, { attack: 0.04, release: 0.25, bright: 0.5, gain: -13 });

  // the excuse: major, light, completely shameless
  s.hush(cues.excuse - 0.12, cues.excuse, { buses: ['music', 'fx', 'drums'], fade: 0.06 });
  ['F4', 'A4', 'C5', 'D5', 'G5'].forEach((n, i) =>
    s.note('marimba', n, cues.excuse + 0.12 + i * 0.075, 0.3, { gain: 1, pan: -0.3 + i * 0.15 }),
  );
  s.sfx('shimmer', cues.excuse + 0.5, { dur: 0.6, root: 'F6', gain: -9 }).hit('rim', cues.excuse, { gain: 0 });

  // case closed
  s.sfx('shutter', 'clear', { gain: 2 }).sfx('drop', 'clear', { dur: 0.35, from: 160, to: 60, gain: -12 });
  s.note('pluck', 'A2', 'name', 0.5, { bright: 0.35, gain: 3 }).note('bass', 'A2', 'name', 0.4, {
    bright: 0.25,
    gain: -6,
  });
  vibes(['E4', 'G4', 'Db5'], cues.name);
  s.hit('rim', cues.name + BEAT / 2, { gain: 1, pan: -0.25 });
  s.note('pluck', 'D2', 'tag', 1, { bright: 0.4, gain: 4 }).note('bass', 'D2', 'tag', 0.8, { bright: 0.25, gain: -5 });
  vibes(['F4', 'A4', 'Db5', 'E5'], cues.tag, 2); // the chord every detective film ends on: minor, with a raised eyebrow
};
