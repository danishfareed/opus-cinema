// A tiny kitchen band that stops whenever something funny happens.
export const seed = 11,
  master = { glue: 0.4, warmth: 0.3 };
const SR = 48000;

/** Breath through a soft nose: noise that flutters on the way in and sighs on the way out. Not in the sound kit, so it is made here. */
function snore(dur, r, { out = false } = {}) {
  const n = Math.round(dur * SR),
    b = new Float32Array(n);
  let low = 0,
    slow = 0,
    phase = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n,
      swell = Math.sin(Math.PI * k) ** 1.5;
    phase += (out ? 12 : 31 + 10 * k) / SR;
    const flutter = out ? 1 : 0.15 + 0.85 * Math.max(0, Math.sin(2 * Math.PI * phase)) ** 2;
    low += ((out ? 0.05 : 0.09) + 0.05 * k) * (r() * 2 - 1 - low);
    slow += 0.012 * (low - slow); // a crude band-pass
    b[i] = (low - slow) * flutter * swell * (out ? 0.9 : 1.7);
  }
  return b;
}

export default (s, { duration }) => {
  s.bpm(116)
    .bus('music', { gain: -7, space: 0.14, size: 0.3 })
    .bus('fx', { gain: -3, space: 0.1, size: 0.25 })
    .bus('drums', { gain: -8, space: 0.08, size: 0.3 });
  s.sfx('room', 0, { dur: duration, tone: 0.5, gain: -2 });
  const breathe = (at, gain = 0) =>
    s
      .put(snore(0.55, s.r), at, { bus: 'fx', gain })
      .put(snore(0.5, s.r, { out: true }), at + 0.6, { bus: 'fx', gain: gain - 5 });

  // asleep. Two notes of a lullaby are all it gets
  breathe(0.02);
  s.note('marimba', 'E5', 0.1, 0.4, { gain: -6 });
  s.note('marimba', 'C5', 0.42, 0.4, { gain: -7 });

  // two bells and a hammer, 24 blows a second, until somebody stops it
  for (let t = 0.75, i = 0; t < 3.47; t += 1 / 24, i++) {
    const near = t > 1.75 && t < 3 ? -7 : 0; // inside the cup's head it is further away
    s.note('bell', i % 2 ? 'A6' : 'C7', t, 0.03, { bus: 'fx', gain: -13 + near, pan: 0.3 });
    s.sfx('tick', t, { gain: -14 + near, pan: 0.3 });
  }
  s.sfx('paper', 2.25, { dur: 0.35, gain: -4 });
  s.note('bass', 'C2', 2.42, 0.2, { gain: -5 });
  s.note('pluck', 'C3', 2.42, 0.3, { gain: 2 }); // the eyelid; the look
  s.sfx('whoosh', 3.44, { dur: 0.3, size: 0.3, gain: 0 });

  // flat
  s.hit('kick', 'slap', { gain: 1 })
    .hit('tom', 'slap', { tune: 120, gain: 1 })
    .sfx('pop', 'slap', { tone: 0.05, gain: 2 })
    .hit('clap', 'slap', { gain: -4 });
  s.note('bell', 'F6', 3.62, 0.05, { bus: 'fx', gain: -17, pan: 0.3 });
  s.sfx('drop', 3.98, { dur: 0.25, from: 420, to: 240, gain: -11 }); // the coffee lands
  breathe(3.72, -3);

  // the peg, then a long wooden complaint, then the word
  s.sfx('click', 'peg', { tone: 0.6, gain: 2, pan: 0.3 })
    .sfx('key', 4.67, { gain: 3, pan: 0.35 })
    .sfx('key', 4.9, { gain: -5, pan: 0.4 });
  s.sfx('whoosh', 4.72, { dur: 0.55, size: 0.45, gain: 1, pan: [0.5, -0.4] });
  s.hit('rim', 'now', { gain: 6 }).hit('tom', 'now', { tune: 150, gain: 0 });
  [5.05, 5.29, 5.54, 5.71].forEach((t, i) => s.hit('rim', t, { gain: 0 - i * 4, pan: i % 2 ? 0.2 : -0.2 }));

  // both eyes. A chord with nowhere to go
  ['C5', 'F#5', 'B5'].forEach((n, i) => s.note('marimba', n, 'pop', 0.4, { gain: 3 - i }));
  s.sfx('pop', 'pop', { tone: 0.9, gain: 3 });
  s.note('bass', 'F#1', 'pop', 0.5, { gain: -5 });
  s.note('pluck', 'C3', 6.67, 0.4, { gain: 3 });
  s.sfx('click', 6.67, { tone: 0.1, gain: -4 }); // lids at half mast

  // tiptoe up, grab, pull until it goes
  ['G3', 'A3', 'B3', 'C4'].forEach((n, i) => s.note('pluck', n, 7.04 + i * 0.09, 0.15, { gain: 0, bright: 0.7 }));
  s.sfx('key', 'grab', { gain: 8 }).sfx('pop', 'grab', { tone: 0.15, gain: -2 });
  s.sfx('riser', 'pluck', { dur: 0.42, from: 'C4', semis: 9, noise: 0.15, gain: -8 });
  s.sfx('pop', 'pluck', { tone: 0.75, gain: 8 })
    .sfx('pop', 7.86, { tone: 0.2, gain: 3 })
    .hit('kick', 'pluck', { gain: 0 });
  [8.02, 8.26].forEach((t, i) => s.hit('rim', t, { gain: -4 - i * 4 }));

  // the lullaby again, this time all the way home
  ['E5', 'C5', 'D5', 'G4'].forEach((n, i) => s.note('marimba', n, 8.5 + i * 0.259, 0.5, { gain: -2 }));
  ['C3', 'G3', 'E4'].forEach((n, i) => s.note('pluck', n, 9.535 + i * 0.03, 1, { gain: 1 }));
  s.note('marimba', 'C5', 9.535, 0.8, { gain: 0 });
  s.note('bass', 'C2', 9.535, 0.5, { gain: -3 });
  breathe(8.62, -1);
  breathe(9.9, 0);
  s.note('bell', 'F6', 10.12, 0.05, { bus: 'fx', gain: -19, pan: 0.3 }); // the clock is not quite dead
};
