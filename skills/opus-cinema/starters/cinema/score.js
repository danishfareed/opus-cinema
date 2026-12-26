// A quiet room, and the click that changes it
export const seed = 4;
export default (s, { duration, cues }) => {
  s.sfx('room', -0.4, { dur: duration + 0.8, tone: 0.3, gain: 8 });
  s.sfx('click', 'light', { tone: 0.3, gain: 2 });
  s.note('sub', 'D2', cues.light + 0.02, 1.8, { gain: -6 });
  s.note('piano', 'A4', cues.light + 0.05, 1.9, { vel: 0.5, gain: 2 });
};
