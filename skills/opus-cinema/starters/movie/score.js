// A quiet room. One low note under the moment she sits, one high one when she looks up.
export const seed = 4;
export default (s, { duration, cues }) => {
  s.sfx('room', -0.4, { dur: duration + 0.8, tone: 0.3, gain: 8 });
  s.note('sub', 'D2', cues.sit + 0.3, 2.6, { gain: -6 });
  s.note('piano', 'A4', cues.look + 0.35, 2.2, { vel: 0.5, gain: 2 });
};
