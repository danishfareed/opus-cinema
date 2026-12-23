// The score is the mechanism. Notes, ratchet and wheels are all placed where the spring says they are,
// so when it tires they spread apart by themselves, and the last note has to be waited for.
import { whenLeft, left } from './timeline.js';
import { TUNE, STEP } from './tune.js';
export const seed = 5,
  master = { glue: 0.25, warmth: 0.3 };

const LOW = { 28: 'D4', 24: 'A3', 21: 'E4', 17: 'G3', 14: 'A3', 11: 'B3', 8: 'G3', 5: 'A3', 0: 'D4' }; // steps before the end

export default (s, { duration, cues }) => {
  s.bus('music', { gain: -4, space: 0.3, size: 0.45 })
    .bus('fx', { gain: -6, space: 0.12, size: 0.3 })
    .bus('drums', { gain: -10, space: 0.1, size: 0.3 });
  s.sfx('room', 0, { dur: duration, tone: 0.25, gain: -5 }).sfx('wind', 0, { dur: 3.2, strength: 0.2, gain: -16 });

  // the comb: a steel tooth is a bell with a wooden body. Seen from outside the box, it is closer and drier
  for (const [k, note, tooth] of TUNE) {
    const t = whenLeft(k * STEP),
      vel = k ? 0.6 + (0.18 * ((k * 7) % 3)) / 2 : 0.8,
      pan = (tooth - 0.5) * 0.5;
    s.note('bell', note, t, 0.5, { vel, gain: -7, pan })
      .note('marimba', note, t, 0.3, { vel, gain: -9, pan })
      .sfx('tick', t, { gain: -24, pan });
    if (LOW[k])
      s.note('bell', LOW[k], t, 0.6, { vel, gain: -10, pan: -0.2 }).note('pluck', LOW[k], t, 0.6, {
        vel,
        gain: -9,
        bright: 0.35,
      });
  }
  // the ratchet on the key, a click every four degrees
  for (let d = Math.floor(left(0) / 4) * 4; d >= 0; d -= 4) {
    const t = whenLeft(d);
    s.sfx('click', t, { tone: 0.25, gain: t > cues.crane ? -15 : -25, pan: 0.25 });
  }
  // the engine: loud beside the line, gone from above, and heard again breathing its last at the platform
  for (let d = Math.floor(left(0) / 7.5) * 7.5, i = 0; d > 1; d -= 7.5, i++) {
    const t = whenLeft(d),
      near = Math.exp(-(((t - 1.9) / 0.6) ** 2)),
      side = t > cues.ride && t < cues.crane ? 0.5 : 0,
      home = t > 8.2 ? 0.8 : 0,
      level = Math.max(near, side, home, 0.06);
    s.hit('shaker', t, { gain: -14 + 20 * Math.log10(level) + (i % 2 ? 0 : 4) });
    if (side || near > 0.4) s.sfx('key', t, { gain: -9 + 20 * Math.log10(level), pan: 0.2 });
  }
  s.sfx('whoosh', cues.pass, { dur: 1.1, size: 0.7, gain: -3, pan: [0.6, -0.8] });
  s.note('pluck', 'D3', 'crane', 1.2, { gain: 0, bright: 0.35 });
  // the one sound that does not come out of the box: air, while the camera climbs
  s.chord('pad', 'Dmaj9', cues.crane, 3.6, { octave: 3, bright: 0.16, attack: 1.6, release: 1.4, gain: -13 });

  // it stops
  s.sfx('click', 'stop', { tone: 0.1, gain: -2 }).note('bell', 'A5', cues.stop + 0.02, 0.8, { gain: -17, pan: 0.2 });
  for (let i = 0; i < 9; i++)
    s.sfx('key', cues.dark + 0.62 * ((i * 0.618) % 1), { gain: 2 - (i % 3) * 3, pan: ((i * 0.37) % 1) - 0.5 }); // goodnight, goodnight
};
