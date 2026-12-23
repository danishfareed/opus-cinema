export const seed = 2;
export default (s, { duration }) => {
  s.bpm(112).bus('music', { gain: -6, space: 0.12 });
  s.beats('kick', 'x...x...x...', { at: 'claim', bars: 1, step: 0.5 });
  s.seq('bass', 'E2 . E2 G2 . E2', { at: 'claim', step: 0.5, bright: 0.5 });
  s.sfx('riser', 'word', { dur: 1.2, gain: -8 });
  s.sfx('impact', 'word', { size: 0.6 });
  s.hush(2.95, 'word');
  s.chord('keys', 'Em9', 'end', 1.8, { octave: 3 });
  s.note('sub', 'E2', 'end', 1.6);
};
