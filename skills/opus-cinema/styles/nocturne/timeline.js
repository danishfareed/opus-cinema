// One source of time. The picture, the score and the checks all read these numbers.
export const size = '9:16',
  fps = 24;
export const shots = [
  { id: 'edge', dur: 2.6 }, // a line of light finds the shoulder of the bottle
  { id: 'cap', dur: 2.4 }, // brushed brass, focus falls from cap to glass
  { id: 'amber', dur: 2.8 }, // light arrives through the liquid
  { id: 'hero', dur: 4.2 }, // the whole object, named
];
export const cues = { sweep: 0.9, cap: 2.6, glow: 5.35, hero: 7.8, name: 8.5 };
