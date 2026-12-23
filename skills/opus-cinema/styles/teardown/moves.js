// How the parts move. Heights are measured from the table; every curve is a function of film time T.
import { ease, inv, lerp, clamp } from 'opus';
import { cues, LANDS } from './timeline.js';
import { PITCH } from './parts.js';

// closed: where the part sits in the finished radio. open: where it waits when everything is apart
export const PLACES = {
  tray: { closed: 0.01, open: 0.16 },
  battery: { closed: 0.035, open: 0.56, leaves: cues.battery },
  board: { closed: 0.03, open: 0.93, leaves: cues.board },
  speaker: { closed: 0.1, open: 1.36, leaves: cues.speaker },
  dial: { closed: 0.235, open: 1.8, leaves: cues.dial },
  shell: { closed: 0.17, open: 2.1, leaves: cues.shell },
  screws: { closed: 0.28, open: 2.62 },
};
const ORDER = Object.keys(PLACES);

/** Leaving: a quick lift that coasts to a stop. Coming home: a fall. */
const leave = (T, at) => ease.arrive(inv(at, at + 0.75, T));
const fall = (T, land) => 1 - clamp((T - (land - 0.21)) / 0.21) ** 2;

/** How far apart a part is, 0 home .. 1 open */
export function openness(name, T, i = 0) {
  if (T >= cues.snap)
    return name === 'tray' ? fall(T, cues.thud) : fall(T, name === 'screws' ? (LANDS.screws[i] ?? 99) : LANDS[name]);
  if (name === 'screws') return T < cues.apart ? 0 : 1;
  return leave(T, name === 'tray' ? cues.battery : PLACES[name].leaves);
}

/** Height above the table. While it floats, each part breathes a little, never in step with its neighbour. */
export function heightOf(name, T, i = 0) {
  const { closed, open } = PLACES[name],
    k = openness(name, T, i),
    drift = 0.012 * Math.sin(T * 2.1 + ORDER.indexOf(name) * 1.3 + i) * k;
  const tray = lerp(0, PLACES.tray.open - PLACES.tray.closed, openness('tray', T)); // the whole pile rides on the tray
  return lerp(closed + tray, open, k) + drift;
}

/** The case is a little too thin for everything in it (they always are). So the battery is not shown while the board lies on it. */
export const batteryShows = (T) => T > cues.board + 0.09 && T < LANDS.board - 0.05;

/** Unscrewing: turns and height belong together, because there is a thread. Then it lets go. */
export function unscrew(T, delay = 0) {
  const t = T - cues.turn - delay,
    turns = 7.5 * ease.anticipate(inv(0, 0.95, t)),
    free = Math.max(0, t - 0.82);
  return { turns, lift: Math.max(0, turns * PITCH) + 3.4 * free * free };
}
