export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'type', dur: 2.2 }, // riding the cursor, close enough to see the phosphor
  { id: 'question', dur: 1.7 }, // the tube, the blinds, the count
  { id: 'evidence', dur: 2.5 }, // one position; only the plane of focus walks from line to line
  { id: 'you', dur: 1.3 }, // three letters, filling the glass
  { id: 'excuse', dur: 1.2 }, // the tool does its job
  { id: 'name', dur: 2.1 },
];
// Film seconds. The terminal, the lens and the score all read these. The evidence falls on the beat (0.6 s); "you" does not.
export const BEAT = 0.6;
export const cues = {
  enter: 1.98,
  count: 2.22,
  counted: 3.42,
  broke: 4.02,
  fix: 4.62,
  when: 5.22,
  who: 5.82,
  you: 6.72,
  excuse: 7.86,
  clear: 8.9,
  name: 9.3,
  tag: 9.9,
};

/** When each key of the command goes down: quick runs, a breath before the file name, a stumble at the colon. */
export const COMMAND = 'alibi checkout.ts:42';
export const keys = (() => {
  const gaps = [
    0, 0.07, 0.08, 0.06, 0.09, 0.13, 0.17, 0.06, 0.07, 0.05, 0.08, 0.06, 0.07, 0.09, 0.06, 0.07, 0.06, 0.17, 0.13, 0.09,
  ];
  let t = 0.02; // the first key lands on the first frame
  return gaps.map((gap) => +(t += gap).toFixed(3));
})();

/** Commits questioned at film time T: a rush that slows down as it closes in. */
export const TOTAL = 1204;
export const questioned = (T) => {
  const k = Math.min(1, Math.max(0, (T - cues.count) / (cues.counted - cues.count)));
  return Math.round(TOTAL * (1 - (1 - k) ** 2.2));
};
