export const size = '9:16',
  fps = 30;
/** Four birthdays on one tape. The candles count the years; the camera is held by the same two hands. */
export const shots = [
  { id: 'four', dur: 2.6 }, // the lens finds the cake
  { id: 'five', dur: 1.0 },
  { id: 'six', dur: 0.8 },
  { id: 'seven', dur: 6.4 }, // the lens looks for the cake, and finds somebody else
];
export const years = {
  four: { date: 'NOV 23 1991', time: 'PM  5:42', candles: 4 },
  five: { date: 'NOV 23 1992', time: 'PM  6:10', candles: 5 },
  six: { date: 'NOV 23 1993', time: 'PM  5:58', candles: 6 },
  seven: { date: 'NOV 23 1994', time: 'PM  6:31', candles: 7 },
};
export const cues = {
  focus: 0.62,
  cut1: 2.6,
  cut2: 3.6,
  cut3: 4.4,
  lose: 5.15,
  hunt: 5.65,
  found: 6.45,
  wave: 6.95, // autofocus lets go, searches, and locks
  blow: 8.2,
  dark: 8.62,
  title: 9.05,
  stop: 10.62,
};
/** Seconds after `blow` at which each candle goes out: one breath, sweeping across the cake. */
export const outAt = (i, n) => cues.blow + 0.05 + (i / n) * 0.3 + (i === n - 1 ? 0.07 : 0);
