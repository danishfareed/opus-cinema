// A music box driven by the same crank as the sea. Its next note comes after every eighth of a turn, so when somebody cranks
// too fast
// the tune runs away, and when the crank is let go the tune runs down.
import { crank } from './timeline.js';
export const seed = 3;
export const master = { glue: 0.45, warmth: 0.35 };

const FAIR = ['D5', 'A4', 'F#5', 'A4', 'E5', 'A4', 'D5']; // a small ship
const FOUL = ['D5', 'F5', 'G#4', 'B4', 'D5', 'F5', 'G#5', 'F5', 'C#5', 'E5', 'G4', 'A#4']; // the same shape gone wrong
const HOME = ['D5', 'A4', 'F#5', 'A4', 'E5', 'F#5', 'D5'];

/** The moments at which the crank has gone round another part of a turn. */
function clicks(part, from, to) {
  const out = [];
  let n = Math.ceil(crank(from) / part - 1e-6);
  for (let t = from; t < to; t += 0.002)
    if (crank(t) >= n * part) {
      out.push(t);
      n++;
    }
  return out;
}

export default (s, { duration, cues, shots }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start]));
  s.bus('box', { gain: 1, space: 0.25, size: 0.4 })
    .bus('music', { gain: -6, space: 0.4, size: 0.8 })
    .bus('fx', { gain: -5, space: 0.2, size: 0.4 });
  s.bus('wood', { gain: -9, space: 0.1, size: 0.2 }).bus('bed', { gain: -9 });

  const note = (n, t, vel, wide = 0.25) => {
    s.note('pluck', n, t, 0.8, { bright: 0.75, vel, pan: wide * Math.sin(t * 9) });
    s.note('bell', n, t, 0.6, { vel: vel * 0.5, gain: -13 });
  };
  const eighth = Math.PI / 4;
  clicks(eighth, 0, cues.hurry).forEach((t, i) => note(FAIR[i % FAIR.length], t + 0.01, 0.62));
  clicks(eighth, cues.hurry, cues.shut - 0.12).forEach((t, i) =>
    note(FOUL[i % FOUL.length], t, i % 3 ? 0.5 : 0.75, 0.5),
  );
  clicks(eighth, cues.sun - 0.1, duration).forEach((t, i) =>
    note(HOME[Math.min(i, HOME.length - 1)], t, 0.6 - 0.03 * i),
  );
  // the ratchet of the crank, loud when we are under the stage
  clicks(eighth / 2, 0, duration).forEach((t, i) => {
    const under = t > at.sticks && t < at.storm;
    s.sfx(i % 2 ? 'tick' : 'click', t, {
      gain: under ? 5 : t > cues.shut ? -9 : -4,
      pan: under ? 0.3 : 0,
      bus: 'wood',
    });
  });

  s.sfx('room', 0, { dur: duration, tone: 0.45, gain: -2, bus: 'bed' });
  s.sfx('waves', 0, { dur: 3.4, period: 2.2, gain: -8, bus: 'bed' });
  s.note('strings', 'D3', 0.02, 2.2, { attack: 0.3, release: 0.4, vel: 0.35, gain: -5 });
  s.sfx('paper', 0.05, { dur: 0.4, gain: -6 });
  s.sfx('whoosh', cues.hurry + 0.05, { dur: 0.4, size: 0.2, gain: -12 }); // the sign goes up

  // the knock, the slam, the rain
  s.hit('rim', cues.knock, { gain: 0, bus: 'fx' });
  s.hit('tom', cues.knock, { tune: 120, gain: -6, bus: 'fx' });
  s.sfx('riser', 'slam', { dur: 0.8, from: 'D3', semis: 11, noise: 0.5, gain: -14 });
  [0, 0.09, 0.18].forEach((d, i) => {
    s.hit('tom', cues.slam - 0.02 + d, { tune: 84 - 14 * i, gain: -1 - i, pan: [-0.4, 0.4, 0][i], bus: 'fx' });
    s.sfx('paper', cues.slam + d, { dur: 0.3, gain: 2 });
  });
  s.sfx('impact', 'slam', { size: 0.5, bright: 0.3, gain: -5 });
  s.sfx('rain', at.storm, { dur: cues.shut - at.storm, heavy: 0.8, gain: 2, bus: 'bed' });
  s.sfx('wind', at.storm, { dur: cues.shut - at.storm + 0.2, strength: 1, gain: 3, bus: 'bed' });
  s.seq('strings', 'D2 D2 F2 D2 G#2 D2 F2 C#2', { at: cues.slam, step: 0.21, dur: 0.16, vel: 0.7, gain: 1 });
  s.seq('strings', 'D2 F2 G#2 B2 D3 F3 G#3 B3', { at: cues.slam + 1.68, step: 0.21, dur: 0.16, vel: 0.8, gain: 2 });

  // lightning is a paper thing too: a snap, then a thunder sheet
  s.sfx('shutter', 'bolt', { gain: 5 });
  s.hit('snare', 'bolt', { gain: -6, bus: 'fx' });
  s.hit('boom', cues.bolt + 0.16, { tune: 44, gain: -3, bus: 'fx' });

  // the wave, and nothing
  s.sfx('whoosh', cues.shut - 0.2, { dur: 1.2, size: 1, peak: 0.7, gain: 4, pan: [0.5, 0] });
  s.hit('boom', 'shut', { tune: 38, gain: -2, bus: 'fx' });
  s.hush(cues.shut + 0.32, cues.sun - 0.34);

  // calm
  s.sfx('waves', cues.sun - 0.4, { dur: duration - cues.sun + 0.4, period: 3, gain: -2, bus: 'bed' });
  s.chord('strings', 'Dadd9', cues.sun - 0.2, duration - cues.sun, {
    octave: 3,
    attack: 0.9,
    release: 0.8,
    vel: 0.45,
    gain: -4,
  });
  s.note('sub', 'D2', cues.sun, 2.4, { gain: -14 });
  s.sfx('paper', cues.sign - 0.2, { dur: 0.35, gain: 0 });
  s.hit('tom', 'sign', { tune: 130, gain: -9, bus: 'fx' });
  s.ride('music', [
    [0, 0],
    [duration - 0.5, 0],
    [duration, -30],
  ]).ride('bed', [
    [0, 0],
    [duration - 0.5, 0],
    [duration, -30],
  ]);
};
