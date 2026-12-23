export const seed = 8;
export default (s, { duration }) => {
  s.bpm(100).bus('music', { gain: -5, space: 0.2 });
  s.seq('pluck', 'C4 E4 G4 . D5 . G4 E4', { at: 0, step: 0.5 });
  s.seq('marimba', 'C5 . . E5 . G5 . .', { at: 'bloom', step: 0.5, gain: -6 });
  s.note('bass', 'C2', 0, 1.8).note('bass', 'F2', 'bloom', 1.2).note('bass', 'G2', 'rain', 1.8);
  for (const t of [0.95, 1.23, 1.51]) s.sfx('paper', t, { dur: 0.3, gain: -6 });
  s.sfx('pop', 'bloom', { tone: 0.3 });
  s.sfx('rain', 'rain', { dur: duration - 3.4, heavy: 0.4, gain: 2 });
};
