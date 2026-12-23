// The clock in the film runs from the moment the light leaves the Sun to the moment it reaches us.
// 149.6 million km at 299,792 km/s is 499 seconds: 8 minutes 19, called 8 minutes 20 by everybody including this film.
export const size = '9:16',
  fps = 30;
export const shots = [
  { id: 'night', dur: 2.4 }, // the dark side of the Earth, a minute before sunrise. A sentence that sounds wrong
  { id: 'leave', dur: 1.3 }, // the surface of the Sun, eight minutes earlier
  { id: 'cross', dur: 1.6 }, // almost all of the way is nothing. Earth and Moon, sizes and distance to scale
  { id: 'bead', dur: 1.7 }, // it arrives
  { id: 'day', dur: 3.4 }, // and the sentence turns out to be true
];
export const cues = { leave: 2.4, arrive: 6.1, day: 7.0, caption: 7.9 };
