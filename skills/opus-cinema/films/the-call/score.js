// Rain, a bell and two clicks. The bell stops when the receiver goes down: listen for that and you know who was calling
export const seed = 5,
  master = { glue: 0.25, warmth: 0.3 };
const SR = 48000,
  TAU = Math.PI * 2;

/** Two gongs and a clapper, twenty times a second. near: 0 is down in the street, 1 is at your ear. It rings on for a second */
function bell(dur, near) {
  const n = Math.round((dur + 1.3) * SR),
    L = new Float32Array(n),
    R = new Float32Array(n),
    parts = [
      [1, 1, 3.2],
      [2.41, 0.55, 5],
      [3.9, 0.38, 8],
      [5.6, 0.3 * near + 0.05, 13],
      [8.1, 0.22 * near, 22],
    ]; // pitch, loudness, decay
  for (let k = 0; k * 0.0476 < dur; k++) {
    const s = Math.round(k * 0.0476 * SR),
      f = k % 2 ? 1046 : 1310,
      g = 0.1 * (1 + 0.25 * Math.sin(k * 2.4));
    for (let i = 0, m = Math.min(n - s, SR * 1.2); i < m; i++) {
      const t = i / SR;
      let x = 0;
      for (const [r, a, d] of parts) x += a * Math.sin(TAU * f * r * t + r) * Math.exp(-d * t * 1.4);
      if (t < 0.004) x += Math.sin(i * 91.7) * 0.8 * near;
      x *= g * Math.min(1, i / 20);
      L[s + i] += x * (k % 2 ? 1 : 0.8);
      R[s + i] += x * (k % 2 ? 0.8 : 1);
    }
  }
  return [L, R];
}
/** The tube light in the kiosk */
function hum(dur, level) {
  const n = Math.round(dur * SR),
    a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR,
      w = TAU * 100 * t;
    a[i] =
      level *
      Math.min(1, t * 40, (dur - t) * 40) *
      (Math.sin(w) + 0.5 * Math.sin(2 * w) + 0.1 * Math.sign(Math.sin(w)) * Math.sin(31 * w));
  }
  return a;
}

export default (s, { duration, shots, cues: c }) => {
  const [wide, phone, window_] = shots;
  s.bus('street', { gain: -2, space: 0.45, size: 0.8 })
    .bus('near', { space: 0.12, size: 0.3 })
    .bus('music', { gain: -4, space: 0.6, size: 0.95 });
  s.sfx('rain', -0.6, { dur: 4, heavy: 0.8, gain: 3 });
  s.sfx('rain', phone.start - 0.4, { dur: 4, heavy: 0.3, gain: -4 }); // under the roof of the kiosk
  s.sfx('rain', window_.start - 0.4, { dur: duration - window_.start + 1, heavy: 0.8, gain: -1 });
  s.sfx('room', -0.4, { dur: duration + 0.8, tone: 0.15, gain: 4 });
  s.put(hum(wide.end, 0.012), 0, { bus: 'near' }).put(hum(phone.end - phone.start, 0.035), phone.start, {
    bus: 'near',
  });

  s.put(bell(1.2, 0.2), 'ring1', { gain: -13, pan: -0.25, bus: 'street' });
  s.put(bell(phone.start - c.ring2, 0.2), 'ring2', { gain: -13, pan: -0.25, bus: 'street' });
  s.put(bell(c.ring2 + 1.2 - phone.start, 1), phone.start, { gain: -4, bus: 'near' });
  s.put(bell(phone.end - c.ring3 - 0.05, 1), 'ring3', { gain: -3, bus: 'near' });
  s.put(bell(0.3, 0.1), window_.start, { gain: -17, bus: 'street' }); // the same ring, from up here
  s.put(bell(c.down - c.ring4 - 0.03, 0.1), 'ring4', { gain: -15, bus: 'street' });
  for (let i = 0; i < 22; i++)
    s.sfx('drop', phone.start + 0.05 + ((i * 0.618) % 1) * 3.1, {
      dur: 0.06,
      from: 900 + ((i * 377) % 700),
      to: 380,
      gain: -24 - ((i * 7) % 6),
      pan: ((i * 0.37) % 1) - 0.5,
    });

  s.sfx('click', 'down', { tone: 0.35, gain: -9 }).sfx('impact', 'down', { size: 0.12, bright: 0.2, gain: -18 }); // receiver
  s.note('piano', 'D4', c.down + 0.35, 1.6, { vel: 0.3, gain: -10 });
  s.sfx('click', 'off', { tone: 0.2, gain: -8 }); // lamp
  s.note('sub', 'D2', c.off + 0.02, 1, { gain: -9 });
};
