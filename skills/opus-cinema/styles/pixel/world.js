// The level, back to front. Every layer is a function of the camera and the time, drawn in whole game pixels: 180 × 320 of them.
import { hash } from 'opus';
import { cues, buttons, sock } from './timeline.js';
import { draw, box, disc, BUNNY, BUTTON, MOTH, MOTH_FLAT, PEG, SHIRT, SOCK, TROUSERS, VACUUM } from './sprites.js';

export const W = 180,
  H = 320,
  FLOOR = 236,
  ROPE = 318,
  DOOR = 292,
  MATE = 572;
const every = (from, to, step, fn) => {
  for (let i = Math.floor(from / step); i <= Math.ceil(to / step); i++) fn(i * step, i);
};
const step = (T, rate, n) => Math.floor(T * rate) % n;

// ---------------------------------------------------------------- night, moon, town
export function sky(c, cam) {
  box(c, 'n', 0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    // stars move least of all
    const x = ((hash(i, 1) * 260 - cam.x * 0.05 + 520) % 260) - 20,
      y = hash(i, 2) * 420 - 130 + cam.y * 0.12;
    box(c, i % 5 ? 's' : 'w', x, y, 1, 1);
    if (i % 11 === 0) {
      box(c, 's', x - 1, y, 3, 1);
      box(c, 's', x, y - 1, 1, 3);
    }
  }
}
export function moon(c, x, y, r) {
  disc(c, 'v', x, y, r + 5);
  disc(c, 'y', x, y, r); // the glow is one hard ring: there is no such thing as half a colour
  for (const [a, b, k] of [
    [-0.4, -0.3, 0.2],
    [0.3, 0.1, 0.28],
    [-0.15, 0.5, 0.16],
    [0.42, -0.5, 0.1],
    [-0.62, 0.22, 0.09],
  ]) {
    disc(c, 'o', x + a * r, y + b * r, Math.round(k * r));
    disc(c, 'y', x + a * r + 1, y + b * r + 1, Math.round(k * r) - 1);
  }
}
export function town(c, cam, depth, ink, seed, base, tall) {
  const X = cam.x * depth,
    Y = base + cam.y * depth;
  every(X - 60, X + W + 60, 38, (x, i) => {
    const h = tall * (0.55 + 0.45 * hash(i, seed)),
      w = 26 + Math.floor(hash(i, seed + 1) * 16),
      sx = x - X,
      top = Math.round(Y - h);
    box(c, ink, sx, top, w, H + 400);
    box(c, ink, sx + 4, top - 7, 5, 8);
    if (hash(i, seed + 2) > 0.5) {
      box(c, ink, sx + w - 9, top - 14, 1, 14);
      box(c, ink, sx + w - 13, top - 12, 9, 1);
    }
    for (let r = 0; r < h / 13; r++)
      for (let q = 0; q < Math.floor(w / 8); q++) {
        const lit = hash(i * 31 + q, r + seed);
        if (lit > 0.5) box(c, ink === 'k' && lit > 0.9 ? 'y' : 'n', sx + 4 + q * 8, top + 7 + r * 13, 3, 5);
      }
  });
}

// ---------------------------------------------------------------- the launderette
const machine = (c, x, y, T, i, open = false) => {
  // 46 wide, feet at y
  box(c, 'k', x - 1, y - 59, 48, 60);
  box(c, 's', x, y - 58, 46, 58);
  box(c, 'w', x, y - 58, 46, 3);
  box(c, 'w', x, y - 58, 2, 58);
  box(c, 'k', x, y - 44, 46, 1);
  box(c, 't', x + 3, y - 55, 14, 6);
  disc(c, 'r', x + 25, y - 52, 2);
  disc(c, 'o', x + 33, y - 52, 2);
  disc(c, 'k', x + 22, y - 27, 17);
  disc(c, open ? 'k' : 'w', x + 22, y - 27, 15);
  disc(c, open ? 'n' : 'b', x + 22, y - 27, 12);
  if (!open) {
    const a = Math.floor(T * 12 + i * 2) * 0.785;
    for (let k = 0; k < 3; k++)
      disc(c, 'ypgro'[(i * 2 + k) % 5], x + 22 + Math.cos(a + k * 2.1) * 6, y - 27 + Math.sin(a + k * 2.1) * 6, 4);
    disc(c, 'w', x + 17, y - 33, 1);
  }
};
export function laundry(c, cam, T) {
  const X = cam.x,
    wall = DOOR - X,
    y = FLOOR + cam.y;
  if (wall < 0) return;
  c.save();
  c.beginPath();
  c.rect(0, 0, Math.round(wall), H);
  c.clip();
  box(c, 'v', 0, y - 176, W, 176);
  box(c, 'k', 0, y - 300, W, 124);
  box(c, 's', 0, y - 178, W, 3);
  every(X * 0.6 - 20, X * 0.6 + W, 12, (x) => box(c, 'n', x - X * 0.6, y - 175, 1, 80));
  every(0, 80, 12, (q) => box(c, 'n', 0, y - 175 + q, W, 1)); // tiles
  every(X * 0.6 - 90, X * 0.6 + W, 90, (x, i) => {
    // shelves of soap
    const sx = x - X * 0.6;
    box(c, 'k', sx, y - 101, 62, 5);
    box(c, 'o', sx, y - 101, 62, 3);
    [
      ['g', 13, 20],
      ['y', 10, 15],
      ['b', 14, 23],
      ['p', 9, 13],
    ].forEach(([ink, w, h], k) => {
      const bx = sx + 3 + k * 15;
      box(c, 'k', bx - 1, y - 102 - h, w + 2, h + 1);
      box(c, ink, bx, y - 101 - h, w, h);
      box(c, 'w', bx + 2, y - 96 - h + (i % 2), w - 4, 4);
    });
  });
  every(X * 0.8 - 60, X * 0.8 + W, 52, (x, i) => machine(c, x - X * 0.8 + 26, y - 4, T, i + 9)); // a row of machines, a little further back
  c.restore();
  box(c, 'k', wall, y - 300, 9, 300);
  box(c, 'r', wall + 1, y - 300, 7, 300);
  every(0, 300, 8, (q) => box(c, 'k', wall + 1, y - 300 + q, 7, 1)); // the end of the wall, in brick
}
export function ground(c, cam) {
  const y = FLOOR + cam.y,
    edge = DOOR + 9 - cam.x;
  if (y > H) return;
  box(c, 'g', Math.max(0, edge), y, W, H);
  box(c, 'k', Math.max(0, edge), y + 5, W, H);
  every(cam.x, cam.x + W, 6, (x, i) => {
    if (x - cam.x > edge) {
      box(c, 'g', x - cam.x, y - 1 - (i % 3), 1, 3);
      box(c, 'v', x - cam.x + 2, y + 12 + ((i * 7) % 40), 3, 2);
    }
  });
  if (edge > 0) {
    box(c, 'k', 0, y, edge, 1);
    every(cam.x - 16, cam.x + W, 16, (x, i) => {
      for (let r = 0; r < 6; r++) {
        const w = Math.min(16, edge - (x - cam.x));
        if (w > 0) box(c, (i + r) % 2 ? 't' : 'b', x - cam.x, y + 1 + r * 9, w, 9);
      }
    });
    box(c, 'w', 0, y + 1, edge, 1);
  }
}

// ---------------------------------------------------------------- things that act
/** The vacuum cleaner wants everything. It has exactly as much cable as the room is long. */
const reach = (T) =>
  T < 3.62 ? 24 + (T - 2.05) * 150 : 258 - 9 * Math.exp(-(T - 3.62) * 9) * Math.cos((T - 3.62) * 30);
export function actors(c, cam, T) {
  const sx = (x) => x - cam.x,
    sy = (y) => FLOOR + cam.y - y - 1,
    tip = reach(T) + 17;
  // the machine it came out of
  if (T < 2.4) {
    machine(c, sx(-58), sy(0), T, 0, true);
    disc(c, 'k', sx(-4), sy(30), 15);
    disc(c, 's', sx(-4), sy(30), 13);
    disc(c, 'b', sx(-3), sy(30), 9);
    disc(c, 'w', sx(-6), sy(34), 2);
  }
  for (const { x, y, at } of buttons) {
    // buttons, and what is left of them for a tenth of a second
    if (T < at) draw(c, BUTTON[step(T + x * 0.01, 10, 4)], sx(x), sy(y - 4 + (step(T + x, 3, 2) ? 1 : 0)));
    else if (T - at < 0.2) {
      const r = 4 + (T - at) * 45;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0.7, 0.7],
        [-0.7, 0.7],
        [0.7, -0.7],
        [-0.7, -0.7],
      ])
        box(c, T - at < 0.1 ? 'w' : 'y', sx(x) + a * r, sy(y) + b * r, 2, 2);
    }
  }
  const eaten = (x) => Math.max(0, tip - x + 14); // how far into the nozzle something has been drawn
  if (T > 1.5) {
    const e = eaten(116);
    if (e < 20) draw(c, BUNNY, sx(116 - e * 0.6), sy(0), { flip: step(T, 5, 2) === 1 && e === 0 });
    const m = eaten(204);
    if (T < cues.stomp) draw(c, MOTH[step(T, 12, 2)], sx(204), sy(1 + Math.round(3 * Math.sin(T * 9))));
    else if (m < 18) draw(c, MOTH_FLAT, sx(204 - m * 0.6), sy(0));
  }
  if (T > 2 && T < 5) {
    const x = reach(T),
      taut = T > 3.62,
      jolt = T > 3.62 && T < 3.8 ? 3 : 0,
      y = sy(jolt),
      rattle = taut ? 0 : step(T, 15, 2);
    for (let q = 0; q < 210; q++)
      box(c, 'k', sx(x - 14 - q), y - 6 + (taut ? 0 : 4 + Math.round(3 * Math.sin(q * 0.09 + T * 20))), 1, 2); // the cable
    draw(c, VACUUM, sx(x), y - rattle);
    if (taut) {
      box(c, 'k', sx(x) - 16, y - 13, 9, 5);
      box(c, 'w', sx(x) - 15, y - 12, 2, 2);
      box(c, 'w', sx(x) - 10, y - 12, 2, 2);
    } // it has noticed
    else
      for (let k = 0; k < 5; k++) {
        const u = (T * 5 + k / 5) % 1;
        box(c, 'w', sx(x + 46 - u * 26), y - 2 - k * 4 + Math.round(u * k * 2), 7 - u * 4, 1);
      } // air, being pulled
  }
  trampoline(c, sx(350), sy(0), T);
}
function trampoline(c, x, y, T) {
  const t = T - cues.spring,
    dip = t < 0 ? 0 : t < 0.15 ? 9 : Math.round(6 * Math.exp(-(t - 0.15) * 6) * Math.cos((t - 0.15) * 32));
  for (const q of [-24, 23]) box(c, 'k', x + q, y - 18, 3, 19);
  box(c, 's', x - 23, y - 17, 1, 17);
  box(c, 's', x + 24, y - 17, 1, 17);
  for (let i = -28; i <= 28; i++) {
    const d = Math.round(dip * (1 - (i / 28) ** 2));
    box(c, 'k', x + i, y - 21 + d, 1, 4);
    box(c, Math.abs(i) > 23 ? 'o' : 'b', x + i, y - 20 + d, 1, 2);
  }
}

/** The clothes line gives under a sock, and remembers it for a while. */
export const dipAt = (T) => {
  let d = 0;
  for (const [t, k] of [
    [cues.line, 9],
    [5.98, 3],
    [7.86, 4],
    [cues.meet, 7],
    [cues.two, 6],
  ])
    if (T >= t) d += k * Math.exp(-(T - t) * 4.5) * Math.cos((T - t) * 17);
  return d;
};
export function rope(c, cam, T, at) {
  const sx = (x) => x - cam.x,
    base = FLOOR + cam.y - ROPE,
    dip = dipAt(T),
    low = 3 + dip;
  const sag = (x) => {
    const u = x < at ? (x - 416) / (at - 416) : (660 - x) / (660 - at);
    return Math.round(low * Math.max(0, u));
  };
  for (const [x, item, dx] of [
    [462, SHIRT, 0],
    [612, TROUSERS, 1],
  ]) {
    const y = base + sag(x) + item.length + 1,
      sway = step(T + dx, 2.5, 2);
    draw(c, item, sx(x) + sway, y);
    for (const q of [-6, 6]) draw(c, PEG, sx(x + q), base + sag(x) + 3);
  }
  for (let x = Math.max(416, cam.x - 1); x < cam.x + W + 1; x++) {
    box(c, 'k', sx(x), base + sag(x) - 1, 1, 3);
    box(c, 'w', sx(x), base + sag(x), 1, 1);
  }
  if (sx(416) > -8) {
    box(c, 'k', sx(416) - 5, base - 14, 7, 400);
    box(c, 's', sx(416) - 4, base - 13, 4, 400);
  }
  return (x) => sag(x);
}

/** The hero in the right pose for the moment: squashed when it lands, long when it rises, gathered when it falls. */
export function hero(c, cam, T, { sag = () => 0, face = null } = {}) {
  const s = sock(T),
    x = s.x - cam.x,
    y = FLOOR + cam.y - s.y - 1 + (s.y > 300 ? sag(s.x) : 0);
  const heavy = s.jump === 3 || s.jump === 6 || s.jump === 7,
    art = s.air
      ? s.rising
        ? SOCK.up
        : SOCK.down
      : s.since < 0.1
        ? heavy
          ? SOCK.flat
          : SOCK.squash
        : s.since < 0.16
          ? SOCK.squash
          : SOCK[face ?? 'stand'];
  if (!s.air && s.since < 0.24 && s.y < 300)
    for (const d of [-1, 1]) {
      const r = Math.round(4 - s.since * 14);
      if (r > 0) disc(c, 'w', x + d * (9 + s.since * 60), y - 2 - s.since * 14, r);
    } // dust
  draw(c, art, x, y);
  return s;
}
