export const seed = 9;
export default (s, { duration }) => {
  s.bus('music', { gain: -3, space: 0.5, size: 0.9 });
  s.sfx('wind', 0, { dur: duration, strength: 0.3, gain: -2 });
  s.chord('pad', 'Asus2', 0, 3, { octave: 3, bright: 0.2, attack: 1.6 });
  s.chord('strings', 'Amaj9', 'sun', 4, { octave: 3, bright: 0.4, attack: 0.9 });
  s.note('sub', 'A1', 'sun', 3.6, { gain: -10 });
  s.note('piano', 'E5', 'line', 2.4, { vel: 0.5 });
  s.note('piano', 'C#5', 4.6, 2.2, { vel: 0.4 });
  s.ride('music', [
    [0, 0],
    [duration - 1, 0],
    [duration, -36],
  ]);
};
