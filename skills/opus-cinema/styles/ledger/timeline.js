// The film runs at a constant rate through history, so a gap that was long in life is long on screen.
export const size = '9:16';
export const fps = 30;

/** The year in which the world reached each billion. Source: United Nations (1804 is an estimate). */
export const REACHED = [1804, 1927, 1960, 1974, 1987, 1999, 2011, 2022];

const setOff = 1.55;
const yearsPerSecond = 40;
export const timeOf = (year) => setOff + (year - REACHED[0]) / yearsPerSecond;
export const yearAt = (T) => Math.min(REACHED.at(-1), Math.max(REACHED[0], REACHED[0] + (T - setOff) * yearsPerSecond));

export const shots = [
  { id: 'one', dur: setOff }, // the numeral one, and a question
  { id: 'wait', dur: timeOf(1927) - setOff }, // 123 years along an almost level line
  { id: 'climb', dur: timeOf(2022) + 0.4 - timeOf(1927) }, // six billion in 95 years, then a full stop
  { id: 'life', dur: 3.55 }, // the whole chart, and the line that was in it all the time
];
export const cues = {
  go: setOff,
  born: timeOf(1927), // a red dot, and a heartbeat
  eight: timeOf(2022), // the line stops
  back: timeOf(2022) + 0.4, // the camera pulls out
  lifeline: timeOf(2022) + 1.35, // the red line sets off from the dot
  life: timeOf(2022) + 2.3, // it arrives: "One life."
};

/** Seconds between two heartbeats. The fourth starts the pull back, the sixth lands on "One life." */
export const HEARTBEAT = (cues.life - cues.born) / 5;
