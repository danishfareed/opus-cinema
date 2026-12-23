// Twelve colours, and every picture in the film spelled out one pixel per letter. Outlines are added by draw(), so the art stays readable.
export const INK = {
  k: '#17122e',
  n: '#2a2a63',
  b: '#3d62b8',
  t: '#58bcc8',
  w: '#f8f2de',
  s: '#8d92b4',
  r: '#d63f44',
  o: '#f08b3e',
  y: '#fad763',
  g: '#3f9a63',
  p: '#f4a3b5',
  v: '#6a3f93',
};
const art = (text) =>
  text
    .trim()
    .split('\n')
    .map((row) => row.trim());

// ---------------------------------------------------------------- the sock. The toe points where it is going
export const SOCK = {
  stand: art(`
    ..wwwwww......
    ..rwrwrw......
    ..wwwwww......
    ..rrrrrr......
    ..rwwrww......
    ..rwkrwk......
    ..rwkrwk......
    ..rrrrrr......
    ..wwwwww......
    ..rrrrrr......
    ..rrrrrrr.....
    .oorrrrrrrr...
    .ooorrrrrrroo.
    .oooorrrrrrooo
    .ooorrrrrrrooo
    ..oorrrrrrroo.`),
  up: art(`
    ..wwwww.....
    ..rwrwr.....
    ..wwwww.....
    ..rrrrr.....
    ..rwkwk.....
    ..rwwww.....
    ..rwwww.....
    ..rrrrr.....
    ..rrrrr.....
    ..wwwww.....
    ..rrrrr.....
    ..rrrrr.....
    ..rrrrrr....
    .oorrrrr....
    .oorrrrrr...
    .ooorrrrrr..
    ..oorrrrroo.
    ....rrrrooo.
    .....rrrooo.
    ......rroo..`),
  down: art(`
    .wwwwww.......
    wwrwrww.......
    .wwwwww.......
    ..rrrrrr......
    ..rwwrww......
    ..rwwrww......
    ..rwkrwk......
    ..rrrrrr......
    ..wwwwww......
    ..rrrrrrr...oo
    .oorrrrrrrrooo
    .ooorrrrrrrooo
    .ooorrrrrrroo.
    ..oorrrrr.....`),
  squash: art(`
    ...wwwwwwww.......
    ...rwrwrwrw.......
    ..wwwwwwwwww......
    ..rwwrrwwrrr......
    ..rwkrrwkrrrr.....
    .rwwwwwwwwwwwr....
    .oorrrrrrrrrrrroo.
    ooorrrrrrrrrrrrooo
    oooorrrrrrrrrrrooo
    .ooorrrrrrrrrrroo.`),
  flat: art(`
    ..wwwwwwwwwwww......
    ..rkrkrwwrkrkrr.....
    .wwwwwwwwwwwwwwr....
    ooorrrrrrrrrrrrrroo.
    ooorrrrrrrrrrrrrrooo
    .oorrrrrrrrrrrrrooo.`),
};
SOCK.happy = SOCK.stand.map((row, i) =>
  i === 4 ? '..rkrrkr......' : i === 5 ? '..krkkrk......' : i === 6 ? '..rrrrrr......' : row,
);
SOCK.wide = SOCK.stand.map((row, i) => (i === 3 ? '..rwwrww......' : i === 4 ? '..rwwrww......' : row));
/** Two socks, folded into each other, the way they were always meant to be. */
export const BALL = art(`
  .....wwwwwww.....
  ...wwrwrwrwrww...
  ..rwwwwwwwwwwwr..
  .rrrrrrrrrrrrrrr.
  .rrkkrrrrrrkkrrr.
  rrkrrkrrrrkrrkrrr
  rrrrrrrrrrrrrrrrr
  rrrprrrkkrrrprrro
  orrrrrrrrrrrrrroo
  oorrrrrrrrrrrrooo
  .oorwwwwwwwwwroo.
  ..orrrrrrrrrrro..
  ....rrrrrrrrr....`);
export const BALL_BLINK = BALL.with(4, '.rrrrrrrrrrrrrrr.').with(5, 'rrkkkrrrrrkkkrrrr');

// ---------------------------------------------------------------- everybody else
export const MOTH = [
  art(`
  ss...........ss
  ssss.......ssss
  sswss.k.k.sswss
  .swwss.k.sswws.
  .sswwsyyyswwss.
  ..ssssyryrsss..
  ...sssyyyss....
  ....ssyyys.....
  .....syyy......
  ......yy.......`),
  art(`
  ......k.k......
  .......k.......
  ......yyy......
  ....ssyryrs....
  ..ssssyyyssss..
  .sswwsyyyswwss.
  sswwss.yy.sswws
  sswss..y...swss
  .ss.........ss.`),
];
export const MOTH_FLAT = art(`
  .....k...k.....
  ssssyykykyyssss
  swwssyyyyysswws`);
export const BUNNY = art(`
  ..ss...ss.....
  .spsk.spsk....
  .spss.spss....
  .sspssspss....
  ..sssssss.s...
  .sskssskss.ss.
  .sssspssssssss
  s.sssssssssssw
  .ssssssssssssw
  ss.sssssssss.s
  ..s.ss.ss.ss..`);
export const BUTTON = [
  // four pictures of one turn
  ['..yyyy..', '.yyyyyy.', 'yykyykyw', 'yyyyyyyw', 'yyyyyyyw', 'yykyykyw', '.yyyyyw.', '..wwww..'],
  ['..yy..', '.yyyy.', '.ykyw.', '.yyyw.', '.yyyw.', '.ykyw.', '.yyyw.', '..ww..'],
  ['..y..', '..y..', '..w..', '..w..', '..w..', '..w..', '..y..', '..y..'],
  ['..yy..', '.yyyy.', '.wyky.', '.wyyy.', '.wyyy.', '.wyky.', '.wyyy.', '..ww..'],
];
export const VACUUM = art(`
  ........kkkk........................
  ......kkssssk.......................
  .....ksskkkssk......................
  ....ksk....kssk.....................
  ....ksk.....kssk....................
  ..ggggggg....kssk...................
  .ggggggggg....kssk..................
  gggwggggggg....kssk.................
  ggwggggggggg....kssk................
  ggkkgggkkggg.....kssk...............
  gggkkgkkgggg......kssk..............
  gggwkgkwgggg.......kssk.............
  gggwwgwwgggg........kssk............
  ggggggggggggg........ksssk..........
  ttttttttttttt.........kssk..........
  gkkkkkkkkkkgg........kttttk.........
  gkwkwkwkwkkgg......kttttttttttk.....
  gkkkkkkkkkkgg.....kttttttttttttttk..
  ggggggggggggg....kttttttttttttttttk.
  kkkkkkkkkkkkk....kkkwkkwkkwkkwkkwkkk
  .kkk....kkk.........................
  kkskk..kkskk........................
  .kkk....kkk.........................`);
export const PEG = ['oo', 'oy', 'oo', 'ko', 'oo', 'oo'];
export const SHIRT = art(`
  ....tttt....tttt....
  ..tttttttkktttttttt.
  .tttttttttttttttttt.
  tttttttttttttttttttt
  tttt.tttttttttt.tttt
  .tt..tttttttttt..tt.
  .....tttttttttt.....
  .....twwwwwwwwt.....
  .....tttttttttt.....
  .....twwwwwwwwt.....
  .....tttttttttt.....
  .....twwwwwwwwt.....
  .....tttttttttt.....
  .....tttttttttt.....`);
export const TROUSERS = art(`
  .yyyyyyyyyyyy.
  .kkkkkkkkkkkk.
  .bbbbbbbbbbbb.
  .bbbbbbbbbbbb.
  .bbbbbkkbbbbb.
  .bbbbbk.bbbbb.
  .bbbbb..bbbbb.
  .bbbbb..bbbbb.
  .bbbbb..bbbbb.
  .bbbbb..bbbbb.
  .bbbbb..bbbbb.
  .bbbbb..bbbbb.
  .bbbbb..bbbbb.
  .wwwww..wwwww.`);
export const HEART = ['.rr.rr.', 'rpwrrrr', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];

// ---------------------------------------------------------------- letters
// Five by seven, row after row. The whole alphabet, for your own title.
const GLYPH = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.#### #.... #.... #.... #.... #.... .####',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  G: '.#### #.... #.... #.### #...# #...# .###.',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '##### ..#.. ..#.. ..#.. ..#.. ..#.. #####',
  J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# ##..# #.#.# #..## #..## #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
  X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
  Z: '##### ....# ...#. ..#.. .#... #.... #####',
  0: '.###. #..## #.#.# #.#.# ##..# #...# .###.',
  1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. #####',
  2: '.###. #...# ....# ...#. ..#.. .#... #####',
  3: '####. ....# ....# .###. ....# ....# ####.',
  4: '#...# #...# #...# ##### ....# ....# ....#',
  5: '##### #.... ####. ....# ....# #...# .###.',
  6: '.###. #.... #.... ####. #...# #...# .###.',
  7: '##### ....# ...#. ..#.. ..#.. ..#.. ..#..',
  8: '.###. #...# #...# .###. #...# #...# .###.',
  9: '.###. #...# #...# .#### ....# ....# .###.',
  '×': '..... #...# .#.#. ..#.. .#.#. #...# .....',
  '!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..',
};

// ---------------------------------------------------------------- putting pixels down
/** Draw art with its feet at (x, y): x is the middle, y the lowest row. Whole pixels only. */
export function draw(c, rows, x, y, { flip = false, line = 'k' } = {}) {
  const w = Math.max(...rows.map((r) => r.length)),
    h = rows.length,
    x0 = Math.round(x - w / 2),
    y0 = Math.round(y - h + 1);
  const on = (i, j) => {
    const ch = rows[j]?.[flip ? w - 1 - i : i];
    return ch && ch !== '.' ? ch : null;
  };
  for (let j = -1; j <= h; j++)
    for (let i = -1; i <= w; i++) {
      const ch = on(i, j) ?? (line && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) ? line : null);
      if (ch) {
        c.fillStyle = INK[ch];
        c.fillRect(x0 + i, y0 + j, 1, 1);
      }
    }
}
export function write(c, text, x, y, { color = 'w', shade = 'k', k = 1 } = {}) {
  [...text].forEach((ch, n) => {
    for (const [off, ink] of [
      [1, shade],
      [0, color],
    ]) {
      // the shadow first, one pixel down and to the right
      c.fillStyle = INK[ink];
      GLYPH[ch].split(' ').forEach((row, j) =>
        [...row].forEach((dot, i) => {
          if (dot === '#') c.fillRect(Math.round(x) + (n * 6 + i + off) * k, Math.round(y) + (j + off) * k, k, k);
        }),
      );
    }
  });
}
export const box = (c, ink, x, y, w, h) => {
  c.fillStyle = INK[ink];
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** A disc without a single half-pixel. */
export function disc(c, ink, x, y, r) {
  c.fillStyle = INK[ink];
  for (let j = -r; j <= r; j++) {
    const w = Math.round(Math.sqrt(r * r + r * 0.8 - j * j));
    if (w > 0) c.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1);
  }
}
