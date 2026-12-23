// The weather, as curves of film time. The machine, the light and the sound all obey these, and nothing else decides anything.
import { ease, inv, track } from 'opus';
import { cues } from './timeline.js';

const RAD = Math.PI / 180;

/** How rough the sea is, 0 to 1. */
export const rough = (T) =>
  track(T, [
    [0, 0.14],
    [cues.hurry, 0.16],
    [cues.slam, 1, ease.glide],
    [cues.shut, 1],
    [cues.sun + 0.5, 0.1, ease.glide],
  ]);

/** The lamp is a pendulum. The storm begins when somebody knocks it, and it takes the rest of the film to settle. */
export function lampSwing(T) {
  const since = T - cues.knock;
  if (since < 0) return 2 * RAD * Math.sin(T * 2.1);
  const settle = 1 - 0.75 * ease.soft(inv(cues.shut, cues.sun, T));
  return 46 * RAD * settle * Math.exp(-0.16 * since) * Math.sin(since * 4.3);
}

/** The big waves: they come up from under the stage for the storm, and go back. */
export const surge = (T) =>
  ease.arrive(inv(cues.slam - 0.2, cues.slam + 0.35, T)) * (1 - ease.leave(inv(cues.shut, cues.shut + 0.6, T)));

/** The one wave that covers everything: 0 under the stage, 1 in front of your nose. */
export const wall = (T) =>
  track(T, [
    [cues.shut - 0.85, 0],
    [cues.shut, 1, ease.glide],
    [cues.shut + 0.35, 1.02, ease.linear],
    [cues.sun + 0.75, 0, ease.dolly],
  ]);

/** Rain and strings are only on stage between the first slam and the moment nobody can see them leave. */
export const raining = (T) => T > cues.slam - 0.2 && T < cues.shut;

export const sunrise = (T) => ease.soft(inv(cues.sun - 0.35, cues.sun + 1.6, T));
