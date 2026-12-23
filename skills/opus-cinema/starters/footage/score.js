import cut from './edit.json' with { type: 'json' };

const voice = 'assets/clips/talk/audio.wav';
export const files = [voice];
export default (s, { duration }) => {
  for (const k of cut.keep) s.file(voice, k.at, { from: k.from, to: k.to, fadeIn: 0.008, fadeOut: 0.02, bus: 'voice' });
  s.sfx('room', 0, { dur: duration }).duck('music', 'voice', { depth: 7 });
};
