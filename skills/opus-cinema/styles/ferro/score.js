// Two instruments: a drum that sounds like the magnet, and drops of metal. The kicks come from timeline.js, and so do the spikes.
import { bpm, kicks, stabs } from './timeline.js';
export const seed = 26,
  master = { glue: 0.4, warmth: 0.35 };
export default (s, { duration, shots, cues }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start])),
    step = 60 / bpm / 4; // a sixteenth
  s.bpm(bpm);
  s.bus('drums', { gain: -7 }).bus('low', { gain: -12 }).bus('tops', { gain: -2, space: 0.12, size: 0.3 });
  s.bus('metal', { gain: -5, space: 0.25, size: 0.6 });
  s.bus('air', { gain: -7, space: 0.4, size: 0.95 });

  for (const [t, force] of kicks) s.hit('kick', t, { gain: 1 + 14 * Math.log10(force), tune: 49 });

  // drops of metal: short notes that bend upwards, as a drop does when it closes over the air it caught. A figure of three
  // over the beat of four, so that it never lands the same way twice
  const drops = [0, 3, 6, 9, 11, 14];
  const pitch = [392, 294, 440, 349, 523, 294];
  const figure = (from, gain, count) =>
    drops.slice(0, count).forEach((n, i) =>
      s.sfx('drop', from + n * step, {
        from: pitch[i],
        to: pitch[i] * 2.4,
        dur: 0.16,
        gain,
        pan: i % 2 ? 0.4 : -0.4,
        bus: 'metal',
      }),
    );
  figure(at.pulse + step * 4, -8, 4);
  figure(at.field, -5, 6);
  figure(at.burst, -4, 6);

  // the pulse: a drone that breathes with the pool
  s.note('drone', 'D2', -1.6, 5.6, { gain: -9, bright: 0.2, bus: 'air' });
  s.note('sub', 'D1', 0, 0.8, { gain: -5, bus: 'low' }).note('sub', 'D1', 1, 0.45, { gain: -5, bus: 'low' });

  // the field: the offbeat bass and the small metal of the hats
  ['D2', 'D2', 'F2', 'C2'].forEach((note, i) =>
    s.note('bass', note, at.field + 0.25 + i / 2, 0.2, { gain: -2, bright: 0.35, bus: 'low' }),
  );
  s.beats('hat', 'x.xxx.xxx.xxx.xx', { at: at.field, bars: 1, gain: -3, bus: 'tops' });
  s.beats('rim', '....x.......x...', { at: at.field, bars: 1, gain: -4, bus: 'tops' });

  // the lift: no beat. Something gathers, lets go, and then there is nothing at all
  s.sfx('riser', cues.silence, { dur: 1.5, from: 'D3', semis: 12, noise: 0.7, gain: 1, bus: 'tops' });
  s.chord('strings', 'Dm9', at.lift, 1.45, {
    octave: 3,
    attack: 1.1,
    release: 0.04,
    bright: 0.45,
    gain: -3,
    bus: 'air',
  });
  s.sfx('drop', at.lift + 1.08, { from: 180, to: 620, dur: 0.2, gain: -6, bus: 'low' }); // it lets go of the pool
  s.hush(cues.silence - 0.06, cues.drop, { fade: 0.04 });

  // the drop
  s.hit('boom', 'drop', { tune: 37, gain: -3, bus: 'low' });
  s.sfx('impact', 'drop', { size: 0.6, bright: 0.5, gain: -4, bus: 'metal' });
  stabs.forEach((t) =>
    s
      .chord('strings', 'Dm9', t, 0.2, { octave: 3, attack: 0.004, release: 0.12, bright: 0.95, gain: 2, bus: 'metal' })
      .note('bass', 'D2', t, 0.22, { gain: 2, bright: 0.7, bus: 'low' }),
  );
  s.beats('hat', 'x.xxx.xxx.xxx.xx', { at: at.burst, bars: 1, gain: -1, bus: 'tops' });
  s.beats('clap', '....x.......x...', { at: at.burst, bars: 1, gain: 0, bus: 'tops' });

  // it falls back. One wave, one chord, and the drops slow down until the surface is a mirror
  s.hit('boom', 'last', { tune: 37, gain: -2, bus: 'low' }).sfx('waves', at.still - 0.6, {
    dur: 2.6,
    period: 4,
    gain: -6,
    bus: 'air',
  });
  s.chord('pad', 'Dm9', 'last', 2.3, { octave: 3, attack: 0.3, release: 0.5, bright: 0.3, gain: -3, bus: 'air' });
  [
    [0.5, 523],
    [0.9, 440],
    [1.45, 294],
  ].forEach(([d, hz], i) =>
    s.sfx('drop', at.still + d, {
      from: hz,
      to: hz * 1.8,
      dur: 0.3,
      gain: -3 - i * 2,
      pan: [-0.4, 0, 0.3][i],
      bus: 'metal',
    }),
  );
  s.ride('air', [
    [0, 0],
    [duration - 0.7, 0],
    [duration, -36],
  ]);
};
