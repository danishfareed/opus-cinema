// Voice first: record audio/script.txt as audio/vo.wav (a phone is good enough), then run
// oc captions audio/vo.wav audio/script.txt --out audio/words.json. It prints when each line is said: set the cuts from that.
export const size = '9:16';
export const fps = 30;
export const shots = [
  { id: 'count', dur: 2.4 },
  { id: 'dark', dur: 2.2 },
  { id: 'edit', dur: 2.6 },
];
export const cues = { dark: 2.4, edit: 4.6 };
