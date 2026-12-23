export const seed = 5;
export default (s, { duration }) => {
  s.bus('music', { gain: -4, space: 0.4, size: 0.8 });
  s.sfx('room', 0, { dur: duration });
  s.note('drone', 'C2', 0, duration - 1, { bright: 0.2, gain: -12 });
  s.note('piano', 'G4', 'edge', 2, { vel: 0.5 });
  s.sfx('swell', 'whole', { dur: 1.6, gain: -6 });
  s.chord('pad', 'Cm9', 'whole', 3.2, { octave: 3, bright: 0.35, attack: 0.3 });
  s.note('sub', 'C2', 'whole', 3, { gain: -12 });
  s.note('piano', 'Eb5', 'name', 2.2, { vel: 0.5 });
  s.ride('music', [
    [0, 0],
    [duration - 0.8, 0],
    [duration, -36],
  ]);
};
