export const size = '9:16',
  fps = 24;

// Who the stand-ins in draft.py really are. A picture keeps them the same person in every shot: put a photo there, or
// let `generate.mjs cast` make one.
export const cast = {
  her: {
    draft: 'the orange figure',
    is: 'a woman of about sixty with grey hair pinned up, a dark green wool coat, tired and kind',
    pictures: 'assets/cast/her.jpg',
  },
};
// True for every shot. Only what the draft can't show.
export const world = {
  place: 'a small old kitchen: worn wooden table, two chairs, a tall window, enamel and painted plaster',
  light: 'early winter morning. Cold daylight from the window on the right, nothing else',
  film: '35 mm film, 40 mm lens, soft grain',
  sound: 'a quiet house, a clock, wood and cloth',
};
export const shots = [
  {
    id: 'enter',
    dur: 3.6,
    by: 'ai',
    roll: 'kitchen', // shots with the same roll are filmed in one go, so the light and the people match
    does: 'She comes in, still in her coat, walks to the table and sits down slowly',
  },
  {
    id: 'window',
    dur: 2.4,
    by: 'ai',
    roll: 'kitchen',
    does: 'Close on her face. She looks at the table, then up at the window, and light comes into her eyes',
    feels: 'She has just decided something',
  },
];
export const cues = { sit: 2.6, look: 4.4 }; // draft.py and score.js both read these
