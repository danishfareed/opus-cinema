// A clock that nobody is watching. Eight ticks for eight minutes, and then the morning.
export const seed = 8,
  master = { glue: 0.35, warmth: 0.3 };
export default (s, { duration, shots, cues }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start]));
  s.bus('music', { gain: -4, space: 0.45, size: 0.9 })
    .bus('fx', { gain: -4, space: 0.3, size: 0.8 })
    .bus('bed', { gain: -2 });
  s.bus('sun', { gain: -2, space: 0 }).bus('piano', { gain: -1, space: 0.4, size: 0.8 }); // the Sun is dry, so that it can stop dead

  // night: a cabin hum and two notes that do not agree, like the sentence
  s.sfx('room', -0.5, { dur: at.leave + 0.5, tone: 0.25, gain: 5 });
  s.chord('pad', 'Am9', -1, 3.3, { octave: 3, attack: 0.8, release: 0.12, bright: 0.18, gain: 0 });
  s.note('piano', 'E5', 0.05, 2.2, { vel: 0.5, bright: 0.45, gain: 3 }).note('piano', 'F5', 0.95, 1.4, {
    vel: 0.42,
    bright: 0.4,
    gain: 3,
  });

  // the Sun: a wall of sound, because it would be one. It stops when the picture leaves
  s.sfx('swell', 'leave', { dur: 0.7, gain: -5 }).sfx('impact', 'leave', {
    size: 0.35,
    bright: 0.6,
    gain: 0,
    bus: 'sun',
  });
  s.sfx('waves', at.leave - 0.8, { dur: at.cross - at.leave + 0.85, period: 5, bus: 'sun', gain: 11 });
  s.note('strings', 'A2', at.leave, 1.28, { attack: 0.02, release: 0.03, bright: 0.9, gain: 4, bus: 'sun' });
  s.note('strings', 'E4', at.leave, 1.28, { attack: 0.02, release: 0.03, bright: 0.8, gain: 0, pan: 0.3, bus: 'sun' });
  s.hush(at.cross, at.cross + 0.4, { buses: ['sun'] });

  // the way: nothing but the clock, one tick for each minute of the light's journey
  const from = cues.leave + 0.35,
    minute = (cues.arrive - from) * (60 / 500);
  for (let m = 1; m <= 8; m++) {
    s.sfx('tick', from + m * minute, { gain: 3 + m * 0.4, pan: m % 2 ? -0.25 : 0.25 });
    s.sfx('click', from + m * minute, { tone: 0.15, gain: -10, pan: m % 2 ? -0.25 : 0.25 });
  }
  s.note('bell', 'E6', at.cross + 0.1, 1.2, { gain: -16, pan: 0.3 });
  s.note('strings', 'E5', at.cross + 0.5, cues.arrive - at.cross - 0.55, {
    attack: 1.8,
    release: 0.05,
    bright: 0.2,
    gain: -11,
  });
  s.sfx('riser', 'arrive', { dur: 0.9, from: 'A3', semis: 7, noise: 0.5, gain: -12 });

  // it arrives: the chord from the night, in major, all at once
  s.hit('boom', 'arrive', { tune: 55, bus: 'fx', gain: -1 }).sfx('shimmer', 'arrive', {
    dur: 2.2,
    root: 'A5',
    gain: 1,
  });
  s.chord('strings', 'Amaj9', 'arrive', 3.0, { octave: 3, attack: 0.1, release: 1.0, bright: 0.6, gain: 6 });
  s.chord('pad', 'Amaj9', 'arrive', 3.6, { octave: 4, attack: 0.25, release: 0.9, bright: 0.55, gain: 1 });
  s.note('sub', 'A1', 'arrive', 3.4, { gain: -9 }).note('strings', 'C#6', 'day', 2.4, {
    attack: 0.9,
    release: 0.8,
    bright: 0.5,
    gain: -7,
  });
  s.note('piano', 'E5', 'caption', 2.4, { vel: 0.8, bright: 0.6, gain: 7, bus: 'piano' });
  s.note('piano', 'C#5', cues.caption + 0.75, 1.7, { vel: 0.7, bright: 0.5, gain: 6, bus: 'piano' });
  s.ride('music', [
    [0, 0],
    [cues.caption - 0.5, 0],
    [cues.caption, -7],
    [duration - 0.8, -8],
    [duration, -36],
  ]);
};
