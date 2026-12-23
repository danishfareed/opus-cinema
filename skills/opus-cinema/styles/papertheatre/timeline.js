export const size = '9:16';
export const fps = 30;
export const shots = [
  { id: 'ship', dur: 2.1 }, // through the arch: a toy sea, a toy ship
  { id: 'sticks', dur: 1.0 }, // underneath: the hands-on machinery, and it starts to hurry
  { id: 'storm', dur: 1.6 }, // clouds drop on their strings, the lamp has been knocked
  { id: 'trench', dur: 1.2 }, // between two walls of water, lightning
  { id: 'wall', dur: 1.4 }, // one enormous wave shuts out the light
  { id: 'calm', dur: 3.2 }, // it sinks away, the sun is a hole in the sky, and the camera backs out of the box
];
export const cues = {
  hurry: 2.3, // the sticks change pace
  knock: 2.45, // somebody bumps the lamp
  slam: 3.3, // the clouds hit the end of their strings
  bolt: 5.2, // lightning
  shut: 6.75, // the wave has covered everything
  sun: 7.75, // first light behind the paper
  still: 9.15, // the crank is let go
  sign: 8.55, // the same sign as in the beginning
};

/** The angle of the crank, in radians. Somebody turns it gently, then too fast, then lets it run down until it stops.
 *  The waves, the wheels and the notes of the music box all follow it. */
export function crank(T) {
  const calm = 1.9;
  const storm = 5.2;
  const stop = 0.55;
  if (T < cues.hurry) return T * calm;
  if (T < cues.shut) return cues.hurry * calm + (T - cues.hurry) * storm;
  const since = T - cues.shut;
  const letGo = cues.still - cues.shut;
  const turned = cues.hurry * calm + (cues.shut - cues.hurry) * storm;
  return turned + calm * (since < letGo ? since : letGo + stop * (1 - Math.exp((letGo - since) / stop)));
}
