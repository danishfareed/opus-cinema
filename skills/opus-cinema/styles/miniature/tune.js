// The tune on the cylinder: one pin every STEP degrees, counted backwards from the last note, which falls when the spring is empty.
// [steps before the end, note, tooth of the comb 0..1]
export const STEP = 15;
const LINE = 'A4 D5 F#5 A5 . F#5 G5 F#5 E5 B4 E5 G5 B5 . G5 A5 G5 F#5 D5 F#5 A5 D6 . B5 A5 F#5 E5 F#5 E5 D5'.split(' ');
const PITCH = { A4: 0.1, B4: 0.2, D5: 0.35, E5: 0.45, 'F#5': 0.55, G5: 0.62, A5: 0.72, B5: 0.82, D6: 0.95 };
export const TUNE = LINE.map((note, i) => [LINE.length - 1 - i, note, PITCH[note]]).filter(([, n]) => n !== '.');
