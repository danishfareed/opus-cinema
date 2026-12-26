// The lamp hums. He switches it off, and you notice that it was the music. Then the same call twice: lonely, and answered.
export const seed = 11;
const SR = 48000;
/** A whale: a long glide with a throat in it. `far`: 1 through a kilometre of wind, 0 right here */
function call(dur, line, bright = 0.75) {
  const n = Math.floor(dur * SR),
    L = new Float32Array(n),
    R = new Float32Array(n);
  let p = 0,
    lp = 0,
    lp2 = 0;
  for (let i = 0; i < n; i++) {
    const x = i / n,
      k = Math.min(line.length - 2, Math.floor(x * (line.length - 1))),
      u = x * (line.length - 1) - k,
      e = u * u * (3 - 2 * u),
      f = line[k] * (line[k + 1] / line[k]) ** e * (1 + 0.012 * Math.sin(x * dur * 26) * x);
    p += f / SR;
    let v = 0;
    for (let h = 1; h < 9; h++) v += Math.sin(2 * Math.PI * p * h + h * h) / h ** (1.9 - bright * 0.8);
    v += 0.35 * Math.sin(2 * Math.PI * p * 2.997) * Math.sin(x * dur * 9);
    lp += (v - lp) * 0.06;
    lp2 += (lp - lp2) * (0.05 + bright * 0.1);
    const env = Math.min(1, x / 0.16) ** 1.5 * Math.min(1, (1 - x) / 0.34) ** 1.6;
    L[i] = lp2 * env * 0.75;
    R[Math.min(n - 1, i + 420)] = lp2 * env * 0.72;
  }
  return [L, R];
}
/** The motor that has turned the lamp for forty years: warm, a little uneven. It runs down when the power goes */
function motor(dur, stops) {
  const n = Math.floor(dur * SR),
    a = new Float32Array(n);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR,
      k = stops ? Math.max(0, Math.min(1, (dur - t) / 0.7)) : Math.min(1, t / 0.9),
      f = 73.4 * (0.45 + 0.55 * k);
    p += f / SR;
    const w = 2 * Math.PI * p,
      turn = 1 + 0.18 * Math.sin(2 * Math.PI * 1.15 * t);
    a[i] =
      0.16 *
      k *
      turn *
      (Math.sin(w) +
        0.6 * Math.sin(2 * w + 0.4) +
        0.35 * Math.sin(3 * w) +
        0.22 * Math.sin(5.01 * w) +
        0.12 * Math.sin(8.02 * w));
  }
  return a;
}
const LINE = [131, 110, 165, 117]; // what it sings

export default (s, { duration, cues: c }) => {
  s.bus('sea', { reverb: 0.55 }).bus('room', { reverb: 0.2 });
  s.sfx('wind', -0.4, { dur: duration + 0.8, strength: 0.6, gain: 1 });
  s.sfx('waves', -1, { dur: duration + 1.4, period: 4.6, gain: 0 });
  s.sfx('rain', -0.4, { dur: 5.4, heavy: 0.3, gain: -7 });
  const steps = (from, to, gain, pan) => {
    for (let t = from, i = 0; t < to; t += 0.56, i++) s.sfx('footstep', t, { hard: 0.8, gain: gain - (i % 2), pan });
  };

  // the light is on, and that is a sound
  s.put(motor(c.dark + 0.75, true), 0, { gain: -5, bus: 'room' });
  s.note('strings', 'D4', 0, c.dark + 0.3, { attack: 0.6, release: 0.3, gain: -17 });
  s.sfx('click', c.pull + 0.05, { tone: 0.2, gain: 0 });
  s.sfx('impact', c.dark, { size: 0.35, bright: 0.25, gain: -6 }); // iron on iron
  steps(c.leave + 0.2, c.stop - 0.1, -8, 0);

  // somebody
  s.put(call(2.4, LINE), c.call - 0.1, { gain: -6, bus: 'sea', pan: 0.4 });
  s.note('piano', 'A4', c.lamp + 0.5, 1.6, { vel: 0.35, gain: -9 }); // he understands
  s.sfx('impact', c.drop + 0.24, { size: 0.25, bright: 0.12, gain: -7 }); // the case
  steps(c.drop + 0.55, c.on - 0.5, -9, -0.2);

  // the same lever, unseen
  s.sfx('impact', c.on, { size: 0.4, bright: 0.3, gain: -3 });
  s.put(motor(duration - c.on, false), c.on, { gain: -6, bus: 'room' });
  s.sfx('impact', c.rise + 0.05, { size: 1, bright: 0.15, gain: -5 });
  s.note('sub', 'D1', c.rise, duration - c.rise - 0.4, { gain: -10 });
  s.put(
    call(
      4.4,
      LINE.map((f) => f * 1.5),
    ),
    14.0,
    { gain: 3, bus: 'sea' },
  ); // the same four notes, right above him
  for (const [n, at, g] of [
    ['D3', 10.7, -12],
    ['A3', 11.3, -11],
    ['F#4', 12.1, -11],
    ['A4', 13.2, -11],
    ['D5', 14.8, -10],
    ['F#5', 15.9, -13],
  ])
    s.note('strings', n, at, duration - at - 0.2, { attack: 1.0, release: 1.2, gain: g });
  s.sfx('rain', 14.7, { dur: 3.5, heavy: 0.9, gain: -1 }); // what comes down with it
};
export const silent = ['leave', 'stop', 'lamp', 'call', 'drop', 'over']; // the case takes a quarter of a second to reach the floor
