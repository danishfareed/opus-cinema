// Indoors: a stomp in a small dry room, one bass note, a fridge. Outdoors: a chord with air in it, and things that bounce.
export const seed = 5,
  master = { glue: 0.6, warmth: 0.3 };
const SR = 48000;
const make = (dur, fn) => Float32Array.from({ length: Math.ceil(dur * SR) }, (_, i) => fn(i / SR));

// A hinge: wood slipping on metal, each slip a click that rings in the door. `rate` gives slips per second.
const creak = (dur, rate) => {
  const ring = [540, 1270, 2350, 3480].map((f, i) => ({
    c: 2 * 0.982 * Math.cos((6.2832 * f) / SR),
    g: 1 / (1 + i * 0.6),
    a: 0,
    b: 0,
  }));
  let phase = 0,
    n = 0,
    next = 1;
  return make(dur, (t) => {
    phase += rate(t / dur) / SR;
    let slip = 0,
      y = 0;
    if (phase >= next) {
      phase = 0;
      n++;
      next = 0.7 + 0.6 * ((n * 0.618) % 1);
      slip = 0.6 + 0.4 * ((n * 0.382) % 1);
    } // never quite regular
    for (const o of ring) {
      const v = slip * o.g + o.c * o.a - 0.964 * o.b;
      o.b = o.a;
      o.a = v;
      y += v;
    }
    return y * 0.16 * Math.min(1, t * 20, (dur - t) * 12);
  });
};
// A small bird: one falling-rising whistle per syllable
const chirp = (from, to, dur) => {
  let p = 0;
  return make(dur, (t) => {
    const k = t / dur;
    p += (from + (to - from) * k + 500 * Math.sin(k * 6.3)) / SR;
    return Math.sin(6.2832 * p) * Math.sin(Math.PI * k) ** 1.5 * 0.2;
  });
};

export default (s, { duration, cues }) => {
  s.bpm(120)
    .bus('music', { gain: -5, space: 0.1, size: 0.3 })
    .bus('drums', { gain: -3, space: 0.12, size: 0.15 })
    .bus('fx', { gain: -4, space: 0.14, size: 0.3 })
    .bus('bed', { gain: -5 });

  // the room: every noun is a shove
  s.sfx('room', 0, { dur: cues.latch, tone: 0.2, gain: 3 });
  s.hit('kick', 0.01, { punch: 1, gain: 0 });
  s.hit('tom', 0.01, { tune: 100, gain: -4 });
  s.hit('clap', 0.01, { gain: -3 });
  [
    ['room', 'E2'],
    ['chair', 'E2'],
    ['wall', 'G2'],
    ['phone', 'Bb2'],
  ].forEach(([cue, note], i) => {
    s.hit('kick', cue, { punch: 1, tail: 0.16, tune: 56, gain: 0 });
    s.hit('tom', cue, { tune: 105 + i * 16, gain: -3 + i });
    s.hit('clap', cue, { gain: -2 + i });
    s.note('bass', note, cue, i === 3 ? 0.9 : 0.34, { bright: 0.9, gain: -6 });
    s.note('bass', note.replace('2', '3'), cue, 0.2, { bright: 1, gain: -5 });
  });
  s.beats('hat', 'x.x.x.xxx.x.', { at: 0, bars: 1, step: 0.5, gain: -1 });
  s.sfx('impact', 'phone', { size: 0.35, gain: -3 });
  s.hush(cues.inside - 0.12, cues.inside);

  // inside: only the fridge, then the door
  s.note('sub', 'B2', 'inside', 1.4, { gain: -23 });
  s.note('keys', 'B3', 'inside', 1.3, { gain: -24, bright: 0.1 });
  s.sfx('key', 'latch', { gain: 5 }).sfx('click', cues.latch + 0.03, { tone: 0.2, gain: 2 });
  s.put(
    creak(0.62, (k) => 14 + 52 * Math.sin(Math.PI * k)),
    cues.latch + 0.06,
    { bus: 'fx', gain: -4, pan: 0.1 },
  );
  s.put(
    creak(0.4, (k) => 24 + 110 * k * k),
    cues.swing + 0.08,
    { bus: 'fx', gain: -5, pan: 0.2 },
  );
  s.sfx('wind', cues.latch, { dur: cues.here - cues.latch, strength: 0.7, gain: 8 });
  s.sfx('swell', 'wind', { dur: 0.9, gain: -2 });

  // outside
  s.chord('pad', 'Gmaj9', cues.swing + 0.1, 3.0, { octave: 3, bright: 0.65, attack: 0.5, release: 0.4, gain: -5 });
  [
    [4.2, 3900, 3100, 0.09],
    [4.33, 3300, 4300, 0.1],
    [4.5, 4100, 3300, 0.08],
    [6.68, 3700, 4500, 0.09],
    [6.84, 4300, 3300, 0.1],
  ].forEach(([t, a, b, d], i) => s.put(chirp(a, b, d), t, { bus: 'fx', gain: -9, pan: i % 2 ? 0.5 : 0.3 }));
  s.sfx('whoosh', 5.0, { dur: 0.9, size: 0.7, pan: [-0.9, 0.9], gain: 1 });
  s.hit('kick', 'wind', { punch: 0.8, tail: 0.18, gain: -2 });
  s.note('bass', 'G2', 'wind', 0.6, { bright: 0.6, gain: -8 });
  ['D6', 'B5', 'G5', 'D5'].forEach((n, i) => {
    const at = cues.hop1 + i * 0.25;
    s.note('marimba', n, at, 0.4, { gain: 1, pan: -0.4 + i * 0.27 });
    s.sfx('pop', at, { tone: 0.55 - i * 0.12, gain: -5, pan: -0.4 + i * 0.27 });
    s.hit('tom', at, { tune: 150 - i * 18, gain: -9 });
  });
  // sixteen paws, roughly
  for (let i = 0; i < 9; i++)
    s.hit('rim', cues.dogs + i * 0.0825, { gain: -10 + 4 * Math.sin(i / 2.6), pan: -0.6 + i * 0.15 });
  s.beats('shaker', 'xoxoxo', { at: 'dogs', bars: 1, step: 0.25, gain: -3 });
  s.sfx('pop', cues.dogs + 0.58, { tone: 0.8, gain: -6, pan: 0.5 });
  s.sfx('riser', 'go', { dur: 0.7, from: 'G3', semis: 12, noise: 0.4, gain: -14 });

  // go. out. side. stop.
  [
    ['go', 'G2', 0],
    ['out', 'C3', 1],
    ['side', 'D3', 2],
  ].forEach(([cue, note, i]) => {
    s.hit('kick', cue, { punch: 1, tail: 0.16, tune: 56, gain: 1 });
    s.hit('snare', cue, { gain: -4 + i });
    s.hit('clap', cue, { gain: -5 });
    s.hit('tom', cue, { tune: 90 + i * 14, gain: -2 });
    s.chord('lead', ['G5', 'C5', 'D5'][i], cue, 0.2, { octave: 3, bright: 0.55, gain: -9 });
    s.note('bass', note, cue, 0.22, { bright: 0.7 });
  });
  s.sfx('impact', 'stop', { size: 0.6, gain: 1 });
  s.hit('boom', 'stop', { gain: -8 });
  s.hit('clap', 'stop', { gain: 0 });
  s.sfx('pop', 'stop', { tone: 0.2, gain: 2 });
  s.chord('pad', 'Gadd9', 'stop', 1.1, { octave: 3, bright: 0.8, attack: 0.02, release: 0.15, gain: -2 });
  s.note('bass', 'G2', 'stop', 0.7, { bright: 0.5 });
  s.sfx('pop', cues.leave - 0.1, { tone: 0.9, gain: -3 });
  s.sfx('whoosh', cues.leave + 0.22, { dur: 0.6, size: 0.8, pan: [-0.6, 1], gain: 2 });

  // still here? the fridge again, and the hinge
  s.sfx('room', 'here', { dur: duration - cues.here, tone: 0.2, gain: 3 });
  s.note('sub', 'B2', 'here', 1.3, { gain: -23 });
  s.note('keys', 'B3', 'here', 1.2, { gain: -24, bright: 0.1 });
  s.put(
    creak(1.0, (k) => 40 - 32 * k),
    cues.here + 0.1,
    { bus: 'fx', gain: -6 },
  );
  s.sfx('key', cues.here + 1.28, { gain: -2 });
};
