// An adding machine that waits, then cannot keep up. One tick for every decade of the chart, one note for every billion,
// and from 1927 a heartbeat, which is the only thing left when the line stops.
import { REACHED, HEARTBEAT, timeOf } from './timeline.js';
export const seed = 7;
export const master = { glue: 0.4, warmth: 0.3 };
export default (s, { duration, cues }) => {
  s.bus('music', { gain: -4, space: 0.4, size: 0.8 })
    .bus('machine', { gain: 0, space: 0.08, size: 0.2 })
    .bus('fx', { gain: -6, space: 0.2 });
  s.bus('body', { gain: -6, space: 0.05 });
  s.sfx('room', 0, { dur: duration, tone: 0.4, gain: -4 });

  // the first billion is simply there
  s.sfx('key', 0.02, { gain: 0, bus: 'machine' });
  s.note('piano', 'D3', 0.02, 3, { vel: 0.5, bright: 0.3 });

  for (let year = 1810; year <= 2020; year += 10) {
    const big = year % 50 === 0;
    const t = timeOf(year);
    s.sfx(big ? 'key' : 'tick', t, { gain: big ? -2 : -5, pan: year % 20 ? 0.25 : -0.25, bus: 'machine' });
  }
  // the wait: one long low tone that opens very slowly
  s.note('strings', 'D3', cues.go, timeOf(1927) - cues.go, { attack: 1.2, release: 0.5, vel: 0.35, gain: -6 });
  s.note('sub', 'D2', cues.go, timeOf(1927) - cues.go, { gain: -19 });

  // every billion is one note higher, and the notes stay
  const climb = ['D3', 'A3', 'D4', 'F#4', 'A4', 'B4', 'E5', 'A5'];
  REACHED.slice(1).forEach((year, k) => {
    const i = k + 1;
    const t = timeOf(year);
    const rest = cues.eight - t + 0.5;
    s.note('piano', climb[i], t, 1.6, { vel: 0.5 + 0.05 * i, bright: 0.35 + 0.04 * i });
    s.note('marimba', climb[i], t, 0.6, { gain: -6 });
    s.note('strings', climb[i], t, rest, {
      attack: 0.12,
      release: 0.12,
      vel: 0.4,
      gain: -9 + 0.6 * i,
      pan: i % 2 ? 0.3 : -0.3,
    });
    s.sfx('key', t, { gain: 4, bus: 'machine' });
    s.hit('tom', t, { tune: 60 + 4 * i, gain: -14 + 0.7 * i, bus: 'fx' });
  });
  s.sfx('riser', 'eight', { dur: 1.7, from: 'D4', semis: 12, noise: 0.25, gain: -15 });
  s.sfx('impact', 'eight', { size: 0.35, bright: 0.3, gain: -7 });
  // the machine stops, and so does everything else except the heart
  s.hush(cues.eight + 0.12, cues.back + 0.3, { buses: ['music', 'machine', 'fx', 'bed'], tail: false });

  // one heart, from the red dot to the end, louder once it is alone
  for (let t = cues.born; t < duration - 0.3; t += HEARTBEAT)
    s.sfx('heartbeat', t, { gain: t < cues.eight ? -5 : 1, bus: 'body' });

  s.sfx('whoosh', cues.back + 0.55, { dur: 1.3, size: 0.7, peak: 0.45, gain: -9, pan: [0.3, -0.2] });
  s.note('strings', 'A3', cues.lifeline, cues.life - cues.lifeline + 0.3, {
    attack: 0.3,
    release: 0.3,
    vel: 0.5,
    gain: -3,
  });
  s.chord('pad', 'Dadd9', 'life', duration - cues.life, {
    octave: 3,
    bright: 0.35,
    attack: 0.06,
    release: 0.6,
    gain: -4,
  });
  s.note('piano', 'D4', 'life', 2, { vel: 0.55, bright: 0.35 });
  s.note('piano', 'F#4', 'life', 2, { vel: 0.4, bright: 0.35 });
  s.note('sub', 'D2', 'life', 1.6, { gain: -14 });
  s.ride('music', [
    [0, 0],
    [duration - 0.5, 0],
    [duration, -30],
  ]);
};
