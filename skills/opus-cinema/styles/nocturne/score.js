// D minor, no drums. Four piano notes, one low tone, and light that you can hear arrive.
export const seed = 7,
  master = { glue: 0.35, warmth: 0.3 };
export default (s, { duration }) => {
  s.bus('music', { gain: -2, space: 0.42, size: 0.82 })
    .bus('fx', { gain: -6, space: 0.4, size: 0.82 })
    .bus('bed', { gain: -6 });
  s.sfx('room', 0, { dur: duration, tone: 0.25 });
  s.note('drone', 'D2', 0, 7.6, { bright: 0.18, gain: -13 });
  s.note('sub', 'D2', 'glow', 2.4, { gain: -17 });

  // the line of light: a held breath of strings, then one note per thought
  s.note('strings', 'A4', 0.5, 2.0, { attack: 1.3, bright: 0.28, gain: -19 });
  s.note('piano', 'D4', 0.35, 2.4, { vel: 0.5, bright: 0.45, gain: 0 });
  s.note('piano', 'F4', 'cap', 2.2, { vel: 0.5, bright: 0.45, gain: 0, pan: -0.15 });
  s.note('piano', 'A3', 3.8, 1.6, { vel: 0.4, bright: 0.25, gain: -6, pan: 0.2 });

  // the amber: the swell lands exactly when the light comes through
  s.sfx('swell', 'glow', { dur: 1.7, gain: -7 });
  s.chord('pad', 'Bbmaj7', 'glow', 2.3, { octave: 3, bright: 0.42, attack: 0.25, gain: -5 });
  s.note('piano', 'D5', 'glow', 2.4, { vel: 0.55, bright: 0.4, gain: -4 });

  // the name
  s.sfx('impact', 'hero', { size: 0.7, bright: 0.2, gain: -10 });
  s.chord('pad', 'Dm9', 'hero', 2.9, { octave: 3, bright: 0.3, attack: 0.4, gain: -5 });
  s.note('sub', 'D2', 'hero', 2.6, { gain: -16 });
  s.note('piano', 'A4', 'name', 2.4, { vel: 0.55, gain: -4 });
  s.note('piano', 'E5', 9.25, 2.4, { vel: 0.42, gain: -7, pan: 0.2 });
  s.note('bell', 'D6', 10.0, 1.4, { gain: -21, pan: -0.25 });
  s.ride('music', [
    [0, 0],
    [10.6, 0],
    [duration, -40],
  ]).ride('bed', [
    [0, 0],
    [10.9, 0],
    [duration, -40],
  ]);
};
