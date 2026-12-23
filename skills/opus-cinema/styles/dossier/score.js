// A quiet office after hours: a lamp that hums, a clock, and every tool with its own voice. The music only asks questions.
import { keys, TITLE } from './timeline.js';

export const seed = 17,
  master = { glue: 0.5, warmth: 0.35 };
const SR = 48000;
const make = (dur, fn) => Float32Array.from({ length: Math.ceil(dur * SR) }, (_, i) => fn(i / SR, i));
const grit = (i, k = 0) => {
  const v = Math.sin((i + 1) * 12.9898 + k * 37.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

// A typebar: the lever, the slug on paper, the platen behind it, and a trace of the spring
const typebar = (k) =>
  make(0.14, (t, i) => {
    const hit = t - 0.012,
      on = hit > 0 ? 1 : 0,
      f = 1 + 0.08 * grit(k, 2);
    return (
      0.18 * grit(i, k) * Math.exp(-t * 500) +
      on *
        (0.62 * grit(i, k + 5) * Math.exp(-hit * 420) +
          0.5 * Math.sin(6.2832 * 185 * f * hit) * Math.exp(-hit * 70) +
          0.16 * Math.sin(6.2832 * 2900 * f * hit) * Math.exp(-hit * 120))
    );
  });
// Wax or felt pulled over paper: noise whose colour follows the speed of the hand. `strokes` says how often it turns round.
const scratch = (dur, { strokes = 1, tone = 0.5, wet = 0 } = {}) => {
  let a = 0,
    b = 0;
  return make(dur, (t, i) => {
    const u = t / dur,
      speed = Math.abs(Math.sin(Math.PI * u * strokes)) ** 0.6,
      cut = 0.06 + tone * 0.5 * speed,
      n = grit(i, 3) * (0.7 + 0.3 * Math.sin(i * 0.021 + 3 * Math.sin(i * 0.0013)));
    a += (n - a) * cut;
    b += (a - b) * 0.05;
    return (
      (a - b) * speed * Math.min(1, t * 200, (dur - t) * 60) * 3.4 +
      wet * Math.sin(6.2832 * (1500 + 500 * speed) * t) * speed * 0.07
    );
  });
};

// Steel on glazed china: four partials that do not belong together, gone in a moment
const clink = make(0.4, (t, i) => {
  const partials = [2130, 3390, 5240, 7010].map(
    (f, n) => Math.sin(6.2832 * f * t) * Math.exp(-t * (16 + n * 9)) * (0.4 / (1 + n * 0.5)),
  );
  return partials.reduce((a, b) => a + b, 0.3 * grit(i, 8) * Math.exp(-t * 700));
});

export default (s, { duration, cues }) => {
  s.bus('tools', { gain: -2, space: 0.1, size: 0.2 })
    .bus('music', { gain: -5, space: 0.35, size: 0.6 })
    .bus('bed', { gain: -4 });

  // the room, all the way through: hum, clock
  s.sfx('room', 0, { dur: duration, tone: 0.2, gain: 2 });
  s.note('sub', 'A1', 0, cues.stop, { gain: -19 });
  s.note('keys', 'A3', 0, cues.stop, { gain: -29, bright: 0.1 });
  for (let t = 0.6; t < cues.stop; t += 1) s.sfx('tick', t, { gain: -15, pan: 0.6 });

  keys.forEach((t, i) => {
    if (t < 0) return; // typed before we came in
    if (i === TITLE[0].length)
      s.sfx('click', t, { tone: 0.2, gain: -5 }); // the carriage goes back
    else s.put(typebar(i), t - 0.012, { bus: 'tools', gain: 1, pan: -0.15 + i * 0.02 });
  });
  s.note('bell', 'E6', 'bell', 0.5, { gain: -9, pan: 0.3 });

  // the inquiry: a bass that walks, and one chord that will not resolve
  s.note('bass', 'A2', 'photo', 0.7, { bright: 0.35, gain: -3 });
  s.sfx('shutter', 'photo', { gain: 0 });
  s.chord('piano', 'Am6', 'photo', 1.6, { octave: 3, gain: -9 });
  s.sfx('paper', cues.slide + 0.1, { gain: 3 });
  s.note('bass', 'C3', cues.slide + 0.35, 0.5, { bright: 0.35, gain: -3 });
  s.note('piano', 'F#4', cues.slide + 0.35, 1.2, { gain: -7 });
  s.put(scratch(0.5, { tone: 0.7 }), cues.crumbs, { bus: 'tools', gain: -10, pan: 0.1 });
  s.sfx('paper', 'list', { gain: 3 });
  s.note('bass', 'D3', 'list', 0.4, { bright: 0.35, gain: -4 });
  ['E3', 'D3', 'C3'].forEach((n, i) => {
    const at = cues['strike' + (i + 1)];
    s.put(scratch(0.2, { tone: 1 }), at, { bus: 'tools', gain: -6 });
    s.note('bass', n, at + 0.1, 0.36, { bright: 0.4, gain: -3 });
    s.hit('rim', at + 0.1, { gain: -8 });
  });
  s.sfx('paper', 'print', { gain: 3 });
  s.note('bass', 'B2', 'print', 0.9, { bright: 0.35, gain: -2 });
  s.chord('piano', 'Bm7b5', 'print', 1.4, { octave: 3, gain: -8 });
  s.put(scratch(0.45, { tone: 0.7 }), cues.scar, { bus: 'tools', gain: -10 });

  // the last page: the pencil starts, and stops. So does everything
  s.sfx('paper', 'officer', { gain: 2 });
  s.note('bass', 'A2', 'officer', 1.0, { bright: 0.3, gain: -4 });
  s.sfx('swell', 'stop', { dur: 1.0, gain: -10 });
  s.put(scratch(0.26, { tone: 0.6 }), cues.start, { bus: 'tools', gain: -7 });
  s.sfx('tick', cues.stop + 0.3, { gain: -6, pan: 0.6 });
  s.sfx('whoosh', cues.back + 0.22, { dur: 0.3, size: 0.2, gain: -14 });

  ['crumbs', 'scar', 'start', 'bar1', 'bar2'].forEach((cue) => {
    s.sfx('tick', cue, { gain: 2 });
    s.hit('rim', cue, { gain: -11 });
  }); // the tip touches the paper

  // housekeeping
  s.sfx('pop', cues.bar1 - 0.1, { tone: 0.3, gain: -5 });
  s.put(scratch(0.27, { tone: 0.35, wet: 1 }), cues.bar1, { bus: 'tools', gain: -5 });
  s.put(scratch(0.43, { strokes: 9, tone: 0.45, wet: 1 }), cues.bar2, { bus: 'tools', gain: -2, pan: 0.2 });
  s.hit('kick', 'stamp', { punch: 0.9, tail: 0.14, tune: 62, gain: 1 });
  s.hit('tom', 'stamp', { tune: 95, gain: -2 });
  s.sfx('impact', 'stamp', { size: 0.3, gain: -5 });
  s.hit('rim', 'stamp', { gain: -4 });
  s.note('bass', 'A2', 'stamp', 0.4, { bright: 0.4, gain: -3 });
  s.chord('piano', 'Am', cues.stamp + 0.02, 0.4, { octave: 3, gain: -9 });
  // a fork is put down on a plate, somewhere above the page. The stamp has stopped ringing by then, so this is the last word
  s.put(clink, cues.fork, { bus: 'tools', gain: -1, pan: 0.45 });
  s.put(clink, cues.fork + 0.13, { bus: 'tools', gain: -9, pan: 0.45 });
};
