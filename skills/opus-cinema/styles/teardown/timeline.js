// 120 beats a minute, and every part leaves and lands on the beat or a fraction of it.
export const size = '9:16',
  fps = 24;
export const shots = [
  { id: 'screw', dur: 1.5 }, // four screws. Remember the number
  { id: 'apart', dur: 3.5 }, // the parts list writes itself while the radio comes to pieces
  { id: 'between', dur: 1.5 }, // a walk between two floors
  { id: 'snap', dur: 1.25 }, // back together, faster than you can count
  { id: 'on', dur: 2.75 }, // it works. And yet
];
export const cues = {
  turn: 0.25, // the first screw begins to turn
  apart: 1.5,
  shell: 1.75,
  dial: 2.25,
  speaker: 2.75,
  board: 3.25,
  battery: 3.75,
  between: 5.0,
  snap: 6.5,
  thud: 7.25,
  on: 8.0, // the switch
  spare: 9.25,
  stop: 10.0, // the music ends. The screw has not noticed
};
/** When each part drops home, in order. Three screws land. */
export const LANDS = { battery: 6.67, board: 6.75, speaker: 6.83, dial: 6.92, shell: 7.0, screws: [7.08, 7.125, 7.17] };
