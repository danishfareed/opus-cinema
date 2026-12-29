// A quiet room. A chair, a cup that slides over wood, and one note for the person who isn't there.
export const seed = 4;
export default (s, { duration, cues }) => {
  s.sfx('room', -0.4, { dur: duration + 0.8, tone: 0.3, gain: 8 });
  s.note('sub', 'D2', cues.sit, 2.8, { gain: -6 });
  s.sfx('paper', cues.push, { start: true, gain: -4 });
  s.note('piano', 'A4', cues.there, 2, { vel: 0.5, gain: 2 });
};
