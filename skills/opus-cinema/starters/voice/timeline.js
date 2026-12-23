// Voice first: run `oc voice audio/script.txt`, read audio/lines.json, then set the cuts from its times.
export const size = '9:16';
export const fps = 30;
export const shots = [
  { id: 'count', dur: 2.4 },
  { id: 'dark', dur: 2.2 },
  { id: 'edit', dur: 2.6 },
];
export const cues = { dark: 2.4, edit: 4.6 };
