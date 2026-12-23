// Whoever is holding the camera, as the window shows them. Painted by hand, a thousand pixels to the metre, because a tape
// would never show more than this: a cardigan, a paper hat, half a smile, and a red light.
import { THREE, mesh, canvasTexture } from 'opus/props.js';

const M = 1 / 1000,
  LENS = [450, 440]; // metres per pixel, and where the lens of the camera is in the painting
const at = (x, y) => [(x - LENS[0]) * M, (LENS[1] - y) * M];
const shape = (x, color, ...pts) => {
  // a closed curve through control points: [x, y] is a corner, [cx, cy, x, y] a bend
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(...pts[0]);
  for (const p of pts.slice(1)) p.length === 2 ? x.lineTo(...p) : x.quadraticCurveTo(...p);
  x.closePath();
  x.fill();
};
const line = (x, color, width, ...pts) => {
  x.strokeStyle = color;
  x.lineWidth = width;
  x.lineCap = x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(...pts[0]);
  for (const p of pts.slice(1)) p.length === 2 ? x.lineTo(...p) : x.quadraticCurveTo(...p);
  x.stroke();
};
const oval = (x, color, cx, cy, rx, ry, turn = 0) => {
  x.fillStyle = color;
  x.beginPath();
  x.ellipse(cx, cy, rx, ry, turn, 0, 7);
  x.fill();
};
/** Light on what is already painted: warm from the candles below, falling off to the sides. */
const candlelight = (x, w, h, cx, cy, r) => {
  x.globalCompositeOperation = 'source-atop';
  const g = x.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  g.addColorStop(0, 'rgba(20,6,2,0)');
  g.addColorStop(0.55, 'rgba(16,6,6,.5)');
  g.addColorStop(1, 'rgba(6,4,10,.9)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'source-over';
};
const soft = (w, h, paint) =>
  canvasTexture(w, h, (x) => {
    x.filter = 'blur(1.6px)';
    paint(x);
    x.filter = 'none';
  });

const person = () =>
  soft(900, 1200, (x) => {
    shape(
      x,
      '#1c0d08',
      [398, 560],
      [372, 400, 430, 330],
      [505, 268, 580, 345],
      [620, 430, 598, 572],
      [560, 610, 540, 560],
      [430, 560],
    ); // hair, behind
    shape(x, '#9c5636', [464, 520], [544, 520], [552, 640], [448, 640]); // neck
    shape(x, '#e8dcc6', [440, 606], [500, 668, 566, 606], [600, 640], [505, 740], [404, 640]); // collar
    shape(
      x,
      '#a4452c',
      [404, 622],
      [320, 640, 268, 720],
      [232, 800, 226, 1200],
      [790, 1200],
      [772, 800, 742, 720],
      [690, 640, 598, 622],
      [560, 700, 506, 772],
      [440, 700],
    ); // cardigan
    for (let y = 700; y < 1200; y += 22) line(x, 'rgba(70,18,12,.2)', 5, [236, y + 14], [500, y + 40, 780, y + 14]); // knitted
    for (const [a, b] of [
      [330, 0.34],
      [690, 0.3],
    ]) {
      // the sleeves turn away from the cake
      const g = x.createLinearGradient(a, 0, a < 500 ? 215 : 800, 0);
      g.addColorStop(0, 'rgba(24,4,6,0)');
      g.addColorStop(1, `rgba(24,4,6,${b + 0.45})`);
      x.save();
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = g;
      x.fillRect(Math.min(a, 215), 600, 400, 600);
      x.restore();
    }
    line(x, 'rgba(50,12,8,.7)', 7, [506, 772], [508, 1200]);
    for (const y of [810, 900, 990, 1080]) oval(x, '#e9c08c', 526, y, 10, 10);
    shape(
      x,
      'rgba(40,10,8,.5)',
      [404, 622],
      [440, 700, 506, 772],
      [560, 700, 598, 622],
      [580, 720, 506, 800],
      [420, 720],
    );
    oval(x, '#dd9468', 500, 448, 76, 104); // face
    shape(x, 'rgba(120,52,28,.55)', [440, 512], [500, 580, 560, 512], [556, 548, 500, 556], [446, 548]); // under the jaw
    oval(x, 'rgba(232,110,74,.6)', 545, 478, 24, 18); // cheek
    line(x, '#3a160c', 6, [524, 436], [540, 424, 558, 434]);
    line(x, '#4a2010', 6, [518, 408], [540, 394, 562, 404]); // the eye that isn't looking, and its brow
    line(x, '#8a2f22', 9, [478, 508], [512, 532, 546, 500]); // a smile, under the camera
    shape(
      x,
      '#2a130a',
      [420, 430],
      [414, 330, 500, 322],
      [590, 330, 584, 440],
      [570, 380, 528, 366],
      [470, 372, 452, 400],
      [430, 400],
    ); // fringe
    line(x, 'rgba(240,226,200,.5)', 2.5, [430, 420], [440, 540, 500, 556], [566, 540, 574, 420]); // the elastic of the hat
    candlelight(x, 900, 1200, 505, 700, 560);
  });
const hat = () =>
  soft(240, 280, (x) => {
    x.save();
    x.beginPath();
    x.moveTo(122, 26);
    x.lineTo(190, 236);
    x.quadraticCurveTo(120, 266, 50, 236);
    x.closePath();
    x.clip();
    x.fillStyle = '#d9a83a';
    x.fillRect(0, 0, 240, 280);
    for (let i = 0; i < 6; i++) line(x, '#a83024', 17, [20, 86 + i * 46], [220, 40 + i * 46]);
    candlelight(x, 240, 280, 110, 300, 330);
    x.restore();
    oval(x, '#b39e78', 122, 26, 14, 13);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283;
      oval(x, i % 2 ? '#c9b590' : '#a08c6a', 122 + Math.cos(a) * 12, 26 + Math.sin(a) * 11, 7, 7);
    }
  });
const camcorder = () =>
  soft(300, 300, (x) => {
    // seen from the front, held at the right eye, a hand through the strap
    oval(x, '#b8704a', 74, 168, 34, 62, 0.15);
    x.fillStyle = '#141418';
    x.beginPath();
    x.roundRect(78, 70, 142, 150, 20);
    x.fill();
    x.fillStyle = '#25252c';
    x.beginPath();
    x.roundRect(92, 44, 96, 40, 12);
    x.fill();
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i % 2 ? '#c47c52' : '#b97048';
      x.beginPath();
      x.roundRect(60, 104 + i * 25, 54, 22, 11);
      x.fill();
    }
    oval(x, '#08080b', 150, 150, 54, 54);
    x.strokeStyle = '#4a4a55';
    x.lineWidth = 6;
    x.stroke();
    oval(x, '#15101f', 150, 150, 38, 38);
    oval(x, 'rgba(120,80,150,.35)', 140, 138, 20, 16);
    for (const [a, b] of [
      [134, 166],
      [143, 171],
      [153, 172],
      [163, 168],
      [170, 161],
    ])
      oval(x, '#ffdca4', a, b, 3, 4); // the cake, in the lens
  });
const forearm = () =>
  soft(260, 560, (x) => {
    shape(x, '#a4452c', [58, 560], [70, 400, 84, 262], [168, 258], [196, 400, 222, 560]);
    for (let y = 300; y < 560; y += 20) line(x, 'rgba(70,18,12,.2)', 5, [66, y], [140, y + 14, 214, y]);
    shape(
      x,
      '#cf865c',
      [96, 270],
      [98, 226, 88, 190],
      [84, 150, 108, 142],
      [160, 142],
      [182, 150, 176, 196],
      [166, 230, 160, 270],
    ); // palm
    for (const [a, b, c, d, w] of [
      [100, 150, 88, 82, 19],
      [122, 144, 118, 60, 21],
      [143, 144, 146, 64, 20],
      [163, 152, 174, 88, 18],
    ])
      line(x, '#d68d62', w, [a, b], [c, d]);
    line(x, '#c67c54', 22, [94, 206], [66, 186, 54, 150]);
    line(x, 'rgba(120,50,30,.5)', 4, [104, 190], [130, 206, 160, 180]);
    candlelight(x, 260, 560, 130, 320, 560);
  });

export function holder() {
  const g = new THREE.Group();
  const plane = (w, h, texture, cx, cy, order) => {
    const m = mesh(
      new THREE.PlaneGeometry(w * M, h * M),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      { pos: [...at(cx, cy), order * 0.001], cast: false, receive: false },
    );
    m.renderOrder = order;
    return m;
  };
  const cone = plane(240, 280, hat(), 520, 228, 2);
  cone.rotation.z = -0.14;
  const elbow = new THREE.Group(),
    hand = plane(260, 560, forearm(), LENS[0], LENS[1] - 270, 3);
  elbow.add(hand);
  elbow.position.set(...at(722, 896), 0);
  const painted = [plane(900, 1200, person(), 450, 600, 1), cone, plane(300, 300, camcorder(), 450, 430, 4), hand];
  const tally = mesh(
    new THREE.CircleGeometry(0.0085, 20),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    { pos: [...at(482, 366), 0.005], cast: false },
  );
  tally.renderOrder = 5;
  g.add(painted[0], cone, elbow, painted[2], tally);
  return Object.assign(g, { elbow, tally, painted });
}
