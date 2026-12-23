// Four voices, as in the consoles: two pulses, one triangle, one noise. Each returns plain samples that the score can place anywhere.
const SR = 48000,
  NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = (name) => {
  const [, n, sharp, o] = name.match(/^([A-G])(#?)(\d)$/);
  return 440 * 2 ** ((NOTE[n] + (sharp ? 1 : 0) + (+o + 1) * 12 - 69) / 12);
};
const make = (dur, fn) => {
  const b = new Float32Array(Math.ceil(dur * SR));
  for (let i = 0; i < b.length; i++) b[i] = fn(i / SR, i);
  const n = Math.min(120, b.length);
  for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n;
  return b;
};
const crush = (v) => Math.round(v * 15) / 15; // volume had sixteen steps, and you could hear them

/** Pulse wave. duty 0.125 is thin, 0.5 is hollow. to = slide to another pitch, arp = play these ratios in turn, 60 times a second. */
export const pulse = (note, dur, { duty = 0.25, vol = 0.5, decay = 4, to = null, arp = [1] } = {}) => {
  const f0 = hz(note),
    f1 = to ? hz(to) : f0;
  let phase = 0;
  return make(dur, (t) => {
    const f = f0 * (f1 / f0) ** (t / dur) * arp[Math.floor(t * 60) % arp.length];
    phase = (phase + f / SR) % 1;
    return (phase < duty ? 1 : -1) * 0.5 * crush(vol * Math.exp(-t * decay));
  });
};
/** The triangle has no volume control: it is on or it is off. */
export const triangle = (note, dur, { to = null, vol = 0.42 } = {}) => {
  const f0 = hz(note),
    f1 = to ? hz(to) : f0;
  let phase = 0;
  return make(dur, (t) => {
    phase = (phase + (f0 * (f1 / f0) ** (t / dur)) / SR) % 1;
    return (Math.round((4 * Math.abs(phase - 0.5) - 1) * 7.5) / 7.5) * vol;
  });
};
/** Noise from the shift register, clocked at `rate` steps a second: high is a hat, low is an explosion. */
export const noise = (rate, dur, { vol = 0.5, decay = 18, to = rate } = {}) => {
  let reg = 1,
    clock = 0,
    out = 1;
  return make(dur, (t) => {
    clock += (rate * (to / rate) ** (t / dur)) / SR;
    while (clock >= 1) {
      clock--;
      const bit = (reg ^ (reg >> 1)) & 1;
      reg = (reg >> 1) | (bit << 14);
      out = reg & 1 ? 1 : -1;
    }
    return out * 0.5 * crush(vol * Math.exp(-t * decay));
  });
};
