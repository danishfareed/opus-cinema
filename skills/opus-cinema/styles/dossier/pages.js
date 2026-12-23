// What is written on every sheet of the file. Deadpan is a question of typing: no jokes in capitals, no exclamation marks.
import { Sheet, thumb } from './desk.js';
import { TITLE, keys } from './timeline.js';

const rule = (c, x0, x1, y) => {
  c.strokeStyle = 'rgba(31,28,28,.7)';
  c.lineWidth = 0.004;
  c.beginPath();
  c.moveTo(x0, y);
  c.lineTo(x1, y);
  c.stroke();
};
const curl =
  (w, h, k = 0.12) =>
  (x, y) =>
    0.012 + k * Math.max(0, x / w + y / h - 1.45) ** 2 + 0.05 * k * Math.sin(x * 2.1) * Math.sin(y * 1.6);

export const pages = () => ({
  title: new Sheet(1.9, 1.5, { detail: 1900, seed: 2, bend: curl(1.9, 1.5) })
    .type('CASE No. 0417', 0.28, 0.42, 0.075)
    .draw((c) => rule(c, 0.28, 1.62, 0.5), [0.28, 0.48, 1.34, 0.04])
    .type(TITLE[0], 0.28, 0.72, 0.15, { times: keys })
    .type(TITLE[1], 0.28, 0.92, 0.15, { times: keys.slice(TITLE[0].length + 1) })
    .build(),

  photos: new Sheet(3.1, 2.1, { detail: 800, seed: 3, color: '#a08a5e' })
    .type('21:00', 0.52, 1.72, 0.17, { font: 'Special Elite' })
    .type('21:04', 1.98, 1.72, 0.17)
    .build(),

  suspects: new Sheet(1.9, 1.9, { detail: 1500, seed: 5, bend: curl(1.9, 1.9) })
    .type('PERSONS OF INTEREST', 0.24, 0.36, 0.085)
    .draw((c) => rule(c, 0.24, 1.66, 0.42))
    .type('THE DOG', 0.24, 0.66, 0.12)
    .type('cannot open the fridge', 0.24, 0.77, 0.06)
    .type('GRANDMOTHER', 0.24, 1.02, 0.12)
    .type('prefers pie', 0.24, 1.13, 0.06)
    .type('THE TODDLER', 0.24, 1.38, 0.12)
    .type('asleep, or very good', 0.24, 1.49, 0.06)
    .build(),

  print: new Sheet(1.3, 1.5, { detail: 1500, seed: 6, color: '#d8d2c2' })
    .type('LIFTED FROM FORK', 0.16, 0.22, 0.075)
    .draw((c) => {
      rule(c, 0.16, 1.14, 0.28);
      thumb(c, 0.65, 0.78, 0.4);
    })
    .build(),

  officer: new Sheet(2.1, 1.9, { detail: 1500, seed: 7, bend: curl(2.1, 1.9, 0.05) })
    .type('The culprit was not found.', 0.24, 0.4, 0.07)
    .type('INVESTIGATING OFFICER', 0.24, 0.72, 0.062)
    .type('INSP. R. PELL', 0.24, 0.9, 0.105)
    .draw((c) => {
      rule(c, 0.24, 1.8, 0.98);
      thumb(c, 1.42, 0.86, 0.2);
    })
    .build(),
});
