// The Call. A payphone rings on an empty street. Who would call an empty street?
export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'wide', dur: 3.4, by: 'set' },
  { id: 'phone', dur: 3.2, by: 'set' },
  { id: 'window', dur: 4.2, by: 'set' },
];
// ring2 starts across the street and goes on at your ear: the cut is inside the sound.
// ring4 stops in the moment the receiver goes down: that is the whole story, and only the ear can prove it
export const cues = { ring1: 0.5, ring2: 3.1, ring3: 5.7, ring4: 8.2, down: 8.95, off: 9.75 };
