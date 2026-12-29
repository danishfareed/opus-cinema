import fs from 'node:fs';

// Your own recording. Until it is there, the film plays with the words alone, at the pace they will have
const voice = fs.existsSync(new URL('audio/vo.wav', import.meta.url));
export const files = voice ? ['audio/vo.wav'] : [];
export const seed = 6;
export default (s, { duration }) => {
  s.bpm(96).bus('music', { gain: -10, space: 0.2 });
  if (voice) s.file('audio/vo.wav', 0, { bus: 'voice' }).duck('music', 'voice', { depth: 5 });
  s.chord('keys', 'Dm9', 0.1, 2.3, { octave: 3 });
  s.chord('keys', 'Bbmaj7', 'dark', 2.1, { octave: 3 });
  s.chord('keys', 'Fadd9', 'edit', 2.4, { octave: 3 });
  for (const t of [0.35, 1.25, 2.05, 2.75, 3.95, 5.0, 5.9, 6.7]) s.sfx('shutter', t, { gain: -14 });
};
