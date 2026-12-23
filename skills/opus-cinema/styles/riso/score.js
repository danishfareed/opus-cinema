// A machine with a small band inside it. Every ink pass is a drum rolling; the band only knows the notes the picture needs.
export const seed = 7,
  master = { glue: 0.6, warmth: 0.25 };
const SR = 48000;
const make = (dur, fn) => Float32Array.from({ length: Math.ceil(dur * SR) }, (_, i) => fn(i / SR, i));
const grit = (i) => {
  const v = Math.sin((i + 1) * 12.9898) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

// One sheet through the drum: a clunk, a rubber roller at 34 turns a second, a hiss of ink, and the sheet landing.
const pass = (dur) => {
  let low = 0;
  return make(dur, (t, i) => {
    const n = grit(i);
    low += (n - low) * 0.12;
    const clunk = (at) => (t < at ? 0 : Math.exp(-(t - at) * 60) * (Math.sin(6.28 * 145 * (t - at)) + 0.6 * low * 3));
    const roll =
      Math.sin(Math.PI * Math.min(1, t / (dur - 0.08))) ** 0.7 * (0.55 + 0.45 * Math.sin(6.28 * 34 * t)) * low * 0.9;
    return 0.8 * clunk(0) + 0.6 * roll + 0.7 * clunk(dur - 0.09);
  });
};
// Wings: soft bursts of air, one for every drawing
const flutter = (dur, rate) => {
  let low = 0;
  return make(dur, (t, i) => {
    low += (grit(i) - low) * 0.3;
    return low * Math.max(0, Math.sin(6.28 * rate * t)) ** 3 * Math.sin((Math.PI * t) / dur) * 0.9;
  });
};
const cricket = make(
  0.16,
  (t) => Math.sin(6.28 * 4300 * t) * Math.max(0, Math.sin(6.28 * 26 * t)) * Math.sin((Math.PI * t) / 0.16) * 0.12,
);

export default (s, { duration, cues }) => {
  const beat = 60 / 90,
    band = cues.glance;
  s.bpm(90)
    .bus('music', { gain: -4, space: 0.16, size: 0.35 })
    .bus('drums', { gain: -4, space: 0.1, size: 0.2 })
    .bus('fx', { gain: -2, space: 0.1, size: 0.3 })
    .bus('bed', { gain: -4 });

  // blue: night, crickets, a drum rolling
  s.put(pass(0.95), 0, { bus: 'fx', gain: 0 });
  s.sfx('vinyl', 0, { dur: duration, gain: -6 });
  for (let i = 0; i < 4; i++) s.put(cricket, 0.3 + i * 0.32, { bus: 'fx', gain: -2, pan: i % 2 ? 0.6 : -0.5 });
  s.note('bass', 'A2', 0, 0.5, { gain: -4, bright: 0.4 });
  s.note('bass', 'E2', beat, 0.4, { gain: -4, bright: 0.4 });

  // pink: the lamps, the band, the customers
  s.put(pass(0.5), cues.pink, { bus: 'fx', gain: 2 });
  for (let i = 0; i < 8; i++) s.sfx('tick', cues.pink + 0.14 + i * 0.08, { gain: -8, pan: -0.7 + i * 0.2 });
  ['A2', 'C3', 'E3', 'C3', 'D3', 'A2', 'E2', 'G2'].forEach((n, i) =>
    s.note('bass', n, cues.pink + i * beat, 0.42, { bright: 0.55, gain: -2 }),
  ); // it walks
  s.beats('rim', '.x.x.x.x', { at: 'pink', bars: 2, step: 1, gain: -3 });
  s.beats('shaker', 'x.xx.xx.xx.xx.xx.xx.xx.x', { at: 'pink', bars: 2, step: 1 / 3, gain: -7 });
  s.beats('kick', 'x.x.x.x.', { at: 'pink', bars: 2, step: 1, gain: -4 });
  [
    ['E5', 0],
    ['D5', 0.667],
    ['C5', 1],
    ['A4', 1.667],
    ['C5', 2],
    ['D5', 2.667],
    ['E5', 3],
    ['G5', 3.667],
  ].forEach(([n, b]) => s.note('marimba', n, cues.pink + b * beat, 0.4, { gain: -1, pan: 0.2 }));
  s.chord('keys', 'Am6', cues.pink + beat * 0.667, 0.2, { octave: 3, gain: -9 }).chord(
    'keys',
    'Am6',
    cues.pink + beat * 2.667,
    0.2,
    {
      octave: 3,
      gain: -9,
    },
  );
  s.hit('clap', 'title', { gain: -4 });
  s.put(flutter(1.6, 12), cues.title - 0.1, { bus: 'fx', gain: -4, pan: -0.3 });

  // the goods
  s.sfx('pop', 'bulbs', { tone: 0.8, gain: -2 });
  s.note('bell', 'E6', 'bulbs', 0.7, { gain: -8 });
  s.put(flutter(0.6, 12), cues.bulbs, { bus: 'fx', gain: 0 });
  s.sfx('whoosh', cues.slice - 0.02, { dur: 0.22, size: 0.3, gain: -4 });
  s.hit('tom', 'slice', { tune: 120, gain: 1 });
  s.hit('rim', 'slice', { gain: 1 });
  s.sfx('impact', 'slice', { size: 0.2, gain: -6 });

  // eyes: pizzicato on tiptoe, and one blink each
  ['A3', 'B3', 'C4', 'D4', 'D#4', 'E4'].forEach((n, i) =>
    s.note('pluck', n, cues.eyes + (i * beat) / 3, 0.2, { gain: -2, pan: -0.5 + i * 0.2 }),
  );
  ['E4', 'D#4', 'D4', 'C4', 'B3'].forEach((n, i) =>
    s.note('pluck', n, cues.left + (i * beat) / 3, 0.2, { gain: -2, pan: 0.5 - i * 0.2 }),
  );
  [0, 1, 2].forEach((i) => s.sfx('tick', cues.left + 0.1 + i * 0.2, { gain: -3 }));
  s.sfx('pop', 'glance', { tone: 0.95, gain: 0 })
    .sfx('pop', cues.glance + 0.083, { tone: 0.8, gain: -2 })
    .sfx('pop', cues.glance + 0.166, { tone: 0.65, gain: -3 });
  s.hush(band + 0.32, cues.sun - 0.06);

  // yellow: the big light
  s.put(pass(0.55), cues.sun, { bus: 'fx', gain: 3 });
  s.hit('boom', 'sun', { gain: -8 });
  s.hit('kick', 'sun', { punch: 0.8, gain: -2 });
  s.chord('pad', 'Cadd9', 'sun', cues.poster - cues.sun + 0.1, {
    octave: 3,
    bright: 0.75,
    attack: 0.05,
    release: 0.3,
    gain: -1,
  });
  s.chord('strings', 'Cadd9', 'sun', cues.poster - cues.sun, {
    octave: 4,
    bright: 0.5,
    attack: 0.25,
    release: 0.2,
    gain: -6,
  });
  s.note('bass', 'C2', 'sun', 1.2, { bright: 0.5, gain: -2 });
  s.put(flutter(1.35, 12), cues.sun, { bus: 'fx', gain: 6, pan: -0.2 });
  s.put(flutter(1.2, 11), cues.sun + 0.1, { bus: 'fx', gain: 4, pan: 0.4 });

  // morning. Nobody. Somebody
  s.put(pass(0.3), cues.poster, { bus: 'fx', gain: 0 });
  s.note('bass', 'A2', 'poster', 0.4, { gain: -4, bright: 0.4 });
  s.note('marimba', 'E4', cues.sigh, 0.4, { gain: -3 });
  s.note('marimba', 'D#4', cues.sigh + 0.18, 0.6, { gain: -4 });
  for (let i = 0; i < 3; i++)
    s.sfx('pop', cues.child + 0.03 + i * 0.14, { tone: 0.5 + i * 0.1, gain: -6, pan: 0.6 - i * 0.12 });
  s.sfx('click', 'lamp', { gain: 1 });
  s.note('bell', 'C6', 'lamp', 0.5, { gain: -3, pan: 0.25 });
  s.note('bell', 'G5', cues.lamp + 0.02, 0.5, { gain: -5 });
  s.chord('keys', 'Cadd9', 'lamp', 0.45, { octave: 4, gain: -5 });
  s.note('bass', 'C3', 'lamp', 0.4, { gain: -4, bright: 0.4 });
};
