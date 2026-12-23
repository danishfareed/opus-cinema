// What the microphone of the camera heard: a room, a motor, some breath, and a cheap keyboard in the corner. The tape bends all of it.
import { cues, outAt, years } from './timeline.js';
export const seed = 1994,
  master = { glue: 0.25, warmth: 0.6 };
export default (s, { duration }) => {
  s.bus('music', { gain: -5, space: 0.3, size: 0.4 })
    .bus('fx', { gain: -3, space: 0.22, size: 0.35 })
    .bus('bed', { gain: -4 });
  s.sfx('room', 0, { dur: duration, tone: 0.55, gain: 2 }).sfx('vinyl', 0, { dur: duration, gain: -13 });
  s.note('drone', 'A2', 0, duration, { bright: 0.1, gain: -25, bus: 'bed' }); // the transport of the recorder

  // the tune: four bars of a waltz, one phrase per year. Each cut joins it in the middle, the way tapes do
  const beat = 0.4,
    tune = ['C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'F5', 'A5', 'C6', 'B5', 'G5', 'D5'],
    bass = ['C3', 'A2', 'F2', 'G2'];
  const wow = (t) => 0.35 * Math.sin(t * 4.1) + 0.15 * Math.sin(t * 11.3); // the pitch is never quite steady
  const play = (from, to, first) => {
    for (let i = 0, t = from; t < to - 0.12; i++, t += beat) {
      const k = first + i,
        len = Math.min(beat * 1.2, to - t),
        vol = -4 + wow(t) * 2;
      s.note('keys', tune[k % 12], t, len, { bright: 0.55, gain: vol, pan: 0.15 }).note(
        'bell',
        tune[k % 12],
        t,
        len * 0.5,
        {
          gain: vol - 17,
        },
      );
      if (k % 3)
        s.chord('keys', ['C', 'Am', 'F', 'G'][Math.floor(k / 3) % 4], t, 0.16, { octave: 3, bright: 0.2, gain: -15 });
      else s.note('bass', bass[Math.floor(k / 3) % 4], t, 0.3, { bright: 0.25, gain: -10 });
    }
  };
  play(0.05, cues.cut1, 0);
  play(cues.cut1 + 0.06, cues.cut2, 7);
  play(cues.cut2 + 0.06, cues.cut3, 3);
  play(cues.cut3 + 0.06, cues.lose, 9);

  // the lens: a small motor that overshoots
  const servo = (at, dur, up, gain = -9) =>
    s
      .sfx('riser', at + dur, { dur, from: up ? 'A5' : 'E6', semis: up ? 5 : -7, noise: 0.25, gain, pan: -0.2 })
      .sfx('tick', at + dur, { gain: -6, pan: -0.2 });
  servo(0.12, 0.22, true, -14);
  servo(0.4, 0.2, false, -15);
  s.sfx('click', 'focus', { gain: 4 });

  // stop, record: the heads lift and drop, and the tape chews
  for (const cut of ['cut1', 'cut2', 'cut3'])
    s.sfx('shutter', cut, { gain: 3 }).sfx('glitch', cut, { dur: 0.2, gain: -13 }).hit('snare', cut, { gain: -19 });

  // the lens loses the cake. The party goes on without us, and then the music has stopped
  s.sfx('tick', 'lose', { gain: 4, pan: -0.2 });
  servo(cues.lose, 0.42, true, -8);
  servo(cues.hunt, 0.36, false, -8);
  servo(cues.hunt + 0.44, 0.24, true, -9);
  s.sfx('tick', 'found', { gain: 5 });
  s.chord('pad', 'Fmaj9', 'found', 1.9, { octave: 3, bright: 0.35, attack: 0.3, release: 0.6, gain: -3 }).note(
    'sub',
    'F2',
    'found',
    1.8,
    { gain: -14 },
  );
  s.note('piano', 'A4', 'found', 1.6, { vel: 0.5, bright: 0.35 }).note('piano', 'C5', cues.found + 0.4, 1.4, {
    vel: 0.45,
    bright: 0.35,
  });
  s.note('piano', 'E5', 'wave', 1.4, { vel: 0.75, bright: 0.5 }).note('piano', 'G5', cues.wave + 0.45, 1.2, {
    vel: 0.42,
    bright: 0.4,
  });
  s.sfx('paper', 'wave', { dur: 0.5, gain: -14, pan: 0.3 }); // a sleeve

  // one breath, seven candles, and a few pairs of hands
  s.sfx('whoosh', cues.blow + 0.12, { dur: 0.5, size: 0.2, peak: 0.3, pan: [-0.5, 0.4], gain: 2 });
  for (let i = 0; i < years.seven.candles; i++)
    s.sfx('pop', outAt(i, years.seven.candles), { tone: 0.1 + i * 0.03, gain: -13, pan: -0.4 + i * 0.13 });
  for (let k = 0; k < 26; k++) {
    // applause: five people, none of them on time
    const t = cues.dark + 0.1 + k * 0.052 + 0.02 * Math.sin(k * 7.3);
    s.hit('clap', t, { gain: -13 - k * 0.42 + 2 * Math.sin(k * 3.1), pan: Math.sin(k * 2.7) * 0.6, bus: 'fx' });
  }
  // the titler of the camera, one key per letter. Then the last chord, on nothing but the red light
  for (let i = 0; i < 12; i++) if (i !== 6) s.sfx('key', cues.title + i * 0.075, { gain: -5, pan: 0.2 });
  s.chord('keys', 'Cmaj9', cues.title + 0.72, 0.9, { octave: 4, bright: 0.3, gain: -5 }).note(
    'piano',
    'C5',
    cues.title + 0.72,
    1.2,
    { vel: 0.5 },
  );
  s.sfx('shutter', 'stop', { gain: 5 }).sfx('drop', 'stop', { dur: 0.18, from: 300, to: 40, gain: -8 });
};
