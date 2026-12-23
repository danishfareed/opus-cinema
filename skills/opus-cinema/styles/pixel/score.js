// Written like cartridge music: no reverb, no chords, only four voices taking turns. Sound effects steal the second pulse, as they did.
import { buttons, jumps, BEAT } from './timeline.js';
import { pulse, triangle, noise } from './chip.js';
export const seed = 8,
  master = { glue: 0.2, warmth: 0 };
export default (s, { cues }) => {
  s.bus('music', { gain: -9, space: 0 }).bus('fx', { gain: -6, space: 0 });
  const play = (sound, at, gain = 0, pan = 0) => s.put(sound, s.when(at), { gain, pan, bus: 'music' }),
    fx = (sound, at, gain = 0, pan = 0) => s.put(sound, s.when(at), { gain, pan, bus: 'fx' });

  // the wash: the drum turns, faster and faster, and one note climbs
  for (let t = 0, i = 0; t < cues.burst - 0.05; t += 0.2 - 0.1 * (t / cues.burst), i++) {
    fx(noise(i % 2 ? 1400 : 900, 0.09, { decay: 24, vol: 0.5 }), t, -4);
    play(triangle(['C2', 'G2'][i % 2], 0.08), t, 2);
  }
  play(pulse('C4', 1.15, { duty: 0.125, to: 'C6', decay: 0.4, vol: 0.32 }), 0, -5);
  fx(noise(9000, 0.45, { to: 500, decay: 7, vol: 1 }), 'burst', 5);
  fx(pulse('C6', 0.3, { to: 'C4', decay: 5 }), 'burst', 0);

  // the tune: C major, straight eighths, and it runs because the sock runs
  const lead = 'C5 E5 G5 C6 . G5 A5 G5 F5 A5 C6 F6 . C6 E6 D6'.split(' '),
    low = ['C3', 'C3', 'A2', 'A2', 'F2', 'F2', 'G2', 'G2'],
    half = BEAT / 2;
  for (let i = 0, t = cues.land; t < cues.spring - 0.01; i++, t = cues.land + i * half) {
    if (lead[i % 16] !== '.') {
      play(pulse(lead[i % 16], 0.17, { duty: 0.25, decay: 6 }), t, 0, -0.15);
      play(pulse(lead[i % 16], 0.14, { duty: 0.125, decay: 9 }), t + 0.1, -11, 0.3);
    }
    play(triangle(low[Math.floor(i / 2) % 8], 0.15), t, 1);
    play(i % 4 === 2 ? noise(7000, 0.12, { decay: 26 }) : noise(24000, 0.04, { decay: 70 }), t, i % 4 === 2 ? 0 : -4);
    if (i % 4 === 0) play(triangle('C3', 0.07, { to: 'C1', vol: 0.9 }), t, 5);
  }
  // off the trampoline: the bass drops out, and the arpeggio floats for as long as the sock does
  'C5 E5 G5 B5 C6 E6 G6 B6 C6 A5 F5 D5'
    .split(' ')
    .forEach((n, i) =>
      play(pulse(n, 0.2, { duty: 0.5, decay: 4, vol: 0.42 }), cues.spring + 0.17 + i * 0.112, -2, Math.sin(i) * 0.4),
    );

  // everything that touches something
  jumps.forEach(([up, down, , , , , h], i) => {
    if (i) fx(pulse('A4', 0.05 + h * 0.0022, { duty: 0.5, to: h > 30 ? 'A5' : 'E5', decay: 3, vol: 0.34 }), up, -5);
    if (![3, 6, 7].includes(i)) fx(triangle('C3', 0.05, { to: 'C2' }), down, -1);
  });
  buttons.forEach(({ at }, i) => {
    const n = ['B5', 'C6', 'D6', 'E6', 'G6', 'A6', 'B6', 'C7', 'D7'][i];
    fx(pulse(n, 0.05, { duty: 0.5, decay: 0 }), at, -7, 0.1);
    fx(pulse(n, 0.22, { duty: 0.5, decay: 12, arp: [1.335] }), at + 0.05, -7, 0.1);
  });
  fx(noise(3000, 0.16, { decay: 14, vol: 1 }), 'stomp', 4);
  fx(pulse('G5', 0.2, { to: 'G3', decay: 6 }), 'stomp', 2);
  fx(noise(14000, 1.4, { to: 26000, decay: 0.2, vol: 0.2 }), 2.2, -7, -0.5); // the vacuum cleaner
  fx(pulse('E4', 0.14, { duty: 0.5, to: 'E3', decay: 8 }), 3.62, 0, -0.5);
  fx(pulse('C4', 0.2, { duty: 0.5, to: 'G2', decay: 8 }), 3.78, 0, -0.5); // it runs out of cable
  fx(triangle('C2', 0.14, { to: 'G2', vol: 1 }), 'spring', 5);
  fx(noise(2000, 0.08, { vol: 0.8 }), 'spring', 0);
  fx(pulse('C4', 0.5, { duty: 0.5, to: 'C7', decay: 2 }), cues.spring + 0.15, -1);
  fx(noise(5000, 0.12, { decay: 20, vol: 0.9 }), 'line', 1);
  fx(pulse('A4', 0.35, { duty: 0.5, decay: 6, arp: [1, 1, 1.06, 1.06] }), 'line', -4);
  fx(triangle('E3', 0.1, { to: 'E2' }), 'line', 3);

  // somebody is standing there. No music
  fx(pulse('E6', 0.09, { duty: 0.5, decay: 0, vol: 0.4 }), 6.12, -5);
  fx(pulse('B6', 0.16, { duty: 0.5, decay: 6, vol: 0.4 }), 6.21, -5);
  play(triangle('A2', 0.5), 'see', 2);
  play(pulse('E5', 0.5, { duty: 0.5, decay: 3, vol: 0.4 }), 'see', -1);
  play(triangle('F2', 0.55), 'blink', 2);
  ['A5', 'C6', 'E6', 'G6'].forEach((n, i) =>
    play(pulse(n, 0.3, { duty: 0.5, decay: 5, vol: 0.4 }), cues.blink + i * 0.1, -2),
  );

  // two hops, and the hit that the whole game was for
  fx(noise(6000, 0.2, { decay: 12, vol: 1 }), 'meet', 3);
  fx(pulse('C5', 0.3, { duty: 0.5, to: 'C7', decay: 3 }), cues.meet + 0.14, 0);
  fx(triangle('C3', 0.1, { to: 'C1', vol: 1 }), 'two', 4);
  ['G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) =>
    fx(pulse(n, 0.12, { duty: 0.5, decay: 5 }), cues.two + i * 0.06, -3),
  ); // one more life

  // the fanfare, in two pulses a third apart
  [
    ['C5', 'E5', 0, 0.12],
    ['C5', 'E5', 0.133, 0.12],
    ['C5', 'E5', 0.267, 0.12],
    ['C5', 'E5', 0.4, 0.3],
    ['G#4', 'C5', 0.8 - 0.133, 0.2],
    ['A#4', 'D5', 0.8 + 0.067, 0.2],
    ['C5', 'E5', 0.8 + 0.267, 0.7],
  ].forEach(([a, b, t, d], i) => {
    play(pulse(b, d, { duty: 0.25, decay: 2 }), cues.clear + t, 2, -0.2);
    play(pulse(a, d, { duty: 0.25, decay: 2 }), cues.clear + t, -2, 0.2);
    play(triangle(['C3', 'C3', 'C3', 'C3', 'G#2', 'A#2', 'C2'][i], d * 0.8), cues.clear + t, 4);
    play(noise(i > 3 ? 7000 : 20000, 0.08, { decay: 30 }), cues.clear + t, -2);
  });
};
