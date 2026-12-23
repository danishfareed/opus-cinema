export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'ask', dur: 1.7 }, // the question, close, on glass
  { id: 'years', dur: 2.3 }, // three winters without an answer, seen from the back of the train
  { id: 'dots', dur: 1.9 }, // someone starts, stops, starts
  { id: 'sorry', dur: 1.4 }, // sent, regretted, pulled out of the line
  { id: 'home', dur: 3.7 }, // the line itself answers; one unbroken move out, to the pause that heals
];
// Film seconds. The picture and the score both read these.
export const cues = {
  seen: 0.95,
  leave: 1.7,
  arrive: 3.5,
  type1: 3.72,
  stop1: 4.5,
  type2: 5.36,
  sorry: 5.95,
  pull: 6.72,
  flat: 7.06,
  write: 7.42,
  wrote: 8.35,
  kettle: 9.4,
  lamp: 9.62,
};

// The conversation is a road: 1 unit is the width of the phone, and distance is time.
export const MONTH = 0.4,
  END = 13.45;
/** How far down the conversation the camera is: slow, very fast, then it settles. The score ticks once per month passed. */
export const travel = (T) => {
  const k = Math.min(1, Math.max(0, (T - cues.leave + 0.1) / (cues.arrive - cues.leave + 0.1)));
  return 0.62 + (END - 0.26) * (k < 0.5 ? 0.5 * (2 * k) ** 2.6 : 1 - 0.5 * (2 - 2 * k) ** 3);
};
