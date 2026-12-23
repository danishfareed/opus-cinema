// The trailer: a sentence is typed, Enter is pressed, the film is there. Then all of them at once.
export const size = '16:9';
export const fps = 30;
const BEAT = 0.6; // 100 bpm
export const beat = (n) => n * BEAT;

// text, the style it opens, the second of that film to start from, the beat Enter lands on, typing speed
export const prompts = [
  { text: 'A perfume film. Almost dark.', film: 'nocturne', from: 5.1, enter: 4, cps: 19 },
  // jump: [seconds shown, second of that film to continue from]
  { text: 'We open at 6 and sell out by 9.', film: 'flour', from: 0.1, jump: [1.5, 11.9], enter: 10, cps: 21 },
  { text: 'Why are sunsets red?', film: 'skylight', from: 0.6, enter: 16, cps: 21 },
  { text: 'A clay cup on a Monday.', film: 'clay', from: 2.0, enter: 20, cps: 25 },
  { text: 'Who ate the cake?', film: 'dossier', from: 2.0, enter: 23, cps: 25 },
  { text: 'Eight billion people.', film: 'ledger', from: 5.0, enter: 26, cps: 28 },
  { text: 'Something strange.', film: 'ferro', from: 3.0, enter: 28, cps: 32 },
].map((p) => ({ ...p, at: beat(p.enter), typing: beat(p.enter) - 0.12 - p.text.length / p.cps }));

export const wall = { columns: beat(30), all: beat(33), out: beat(37), name: beat(38) };
export const shots = [{ id: 'desk', dur: beat(44) }];
export const cues = { ...Object.fromEntries(prompts.map((p) => [p.film, p.at])), ...wall };
