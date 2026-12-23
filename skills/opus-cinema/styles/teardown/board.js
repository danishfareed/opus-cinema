// The circuit board: a small town with a street plan. Nothing here is a real circuit, but every part is a real kind of part.
import { THREE, canvasTexture } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { rng } from 'opus';
import { Pile, box, post, roundRect, sheet, disc } from './kit.js';

export const BOARD = { w: 0.76, l: 0.96, t: 0.016 };
const TIN = mat.metal('silver', { rough: 0.28 });
const BLACK = mat.plastic('#1d1f22', { rough: 0.45 });

export function makeBoard() {
  const pile = new Pile(),
    r = rng(21),
    top = BOARD.t;
  const outline = roundRect(BOARD.w, BOARD.l, 0.07);
  for (const x of [-1, 1]) for (const y of [-1, 1]) outline.holes.push(disc(x * 0.335, y * 0.435, 0.022));
  pile.add(mat.plastic('#e4d9b4'), sheet(outline, BOARD.t, { bevel: 0.002 }));

  // aerial: a ferrite rod wound with copper, held by two clips
  pile.add(mat.rubber('#3b3a3d'), new THREE.CylinderGeometry(0.036, 0.036, 0.62, 40).rotateZ(Math.PI / 2), [
    0,
    top + 0.052,
    -0.395,
  ]);
  const copper = mat.metal('copper', { rough: 0.3, wear: 0.2 }),
    turn = new THREE.TorusGeometry(0.039, 0.0045, 8, 40).rotateY(Math.PI / 2);
  for (const [from, n] of [
    [-0.24, 26],
    [0.12, 11],
  ])
    for (let i = 0; i < n; i++) pile.add(copper, turn, [from + i * 0.0088, top + 0.052, -0.395]);
  for (const x of [-0.285, 0.05, 0.285])
    pile.add(mat.plastic('#f2efe6'), box(0.03, 0.075, 0.095), [x, top + 0.036, -0.395]);

  // three tuned coils in tin cans, each with its own coloured slug
  for (const [x, z, c] of [
    [-0.27, -0.2, '#f2c230'],
    [-0.27, -0.06, '#f4f1ea'],
    [-0.27, 0.08, '#e2512c'],
  ]) {
    pile.add(TIN, box(0.098, 0.12, 0.098, 0.012), [x, top + 0.06, z]).add(BLACK, post(0.03, 0.002), [x, top + 0.12, z]);
    pile
      .add(mat.plastic(c), post(0.026, 0.004), [x, top + 0.12, z])
      .add(BLACK, box(0.034, 0.002, 0.006, 0.0005), [x, top + 0.1245, z], [0, 34 + 90 * x + z * 300, 0]);
  }
  // capacitors: a skyline
  const sleeves = ['#22409a', '#1c2a3f', '#22409a', '#6a2036', '#1c2a3f', '#22409a'].map((c) => mat.gloss(c));
  [
    [0.05, 0.37, 0.042, 0.135],
    [0.155, 0.385, 0.034, 0.1],
    [0.235, 0.36, 0.03, 0.125],
    [-0.055, 0.395, 0.026, 0.08],
    [0.3, 0.27, 0.034, 0.095],
    [-0.03, 0.03, 0.03, 0.115],
  ].forEach(([x, z, R, h], i) => {
    pile.add(BLACK, post(R * 0.96, 0.01), [x, top, z]).add(sleeves[i], post(R, h, 40), [x, top + 0.006, z]);
    pile.add(TIN, post(R * 0.86, 0.003, 40), [x, top + h + 0.0055, z]);
    // the cross on top is scored, so that it splits there and nowhere else
    for (const a of [20, 110])
      pile.add(BLACK, box(R * 1.35, 0.0014, 0.0028, 0.0004), [x, top + h + 0.0088, z], [0, a + i * 23, 0]);
  });
  resistors(pile, top);
  // ceramic discs, standing like coins. One leans
  for (const [x, z, a, lean] of [
    [-0.12, -0.24, 10, 0],
    [-0.13, -0.13, 80, 0],
    [0.09, -0.23, 0, 14],
    [-0.3, 0.22, 65, 0],
    [0.32, 0.06, 90, 0],
  ]) {
    pile.add(
      mat.gloss('#d9822b'),
      new THREE.SphereGeometry(0.03, 28, 18).scale(1, 1, 0.34),
      [x, top + 0.052, z],
      [0, a, lean],
    );
    for (const k of [-0.012, 0.012])
      pile.add(TIN, post(0.0022, 0.03, 8), [x + k * Math.cos(a / 57.3), top, z - k * Math.sin(a / 57.3)]);
  }
  // transistors: three legs, a flat face
  const half = sheet(new THREE.Shape().absarc(0, 0, 0.03, -0.25, Math.PI + 0.25, false), 0.055, { bevel: 0.002 });
  for (const [x, z, a] of [
    [-0.12, 0.22, 0],
    [-0.02, 0.2, 180],
    [0.09, 0.22, 0],
    [-0.16, 0.34, 90],
  ]) {
    pile.add(BLACK, half, [x, top + 0.028, z], [0, a, 0]);
    for (const k of [-0.013, 0, 0.013]) pile.add(TIN, post(0.0026, 0.032, 8), [x + k, top, z]);
  }
  // the chip that does the thinking
  pile
    .add(BLACK, box(0.19, 0.036, 0.075, 0.004), [0.14, top + 0.034, 0.1])
    .add(mat.plastic('#3a3d42'), post(0.008, 0.001), [0.062, top + 0.052, 0.118]);
  for (let i = 0; i < 8; i++)
    for (const k of [-1, 1])
      pile.add(TIN, box(0.01, 0.034, 0.004, 0.001), [0.057 + i * 0.0238, top + 0.018, 0.1 + k * 0.041], [k * 8, 0, 0]);
  // solder: a bright bead wherever a leg goes in
  const bead = new THREE.SphereGeometry(0.007, 12, 8).scale(1, 0.5, 1);
  for (let i = 0; i < 90; i++) pile.add(TIN, bead, [r.range(-0.34, 0.34), top, r.range(-0.3, 0.44)]);

  const group = pile.glue();
  const mask = new THREE.Mesh(
    sheetFace(outline),
    new THREE.MeshPhysicalMaterial({ map: streetPlan(), roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
  );
  mask.position.y = top + 0.0006;
  mask.receiveShadow = true;
  group.add(mask);
  return group;
}

const BANDS = {
  brown: '#6b3a1e',
  black: '#17171a',
  red: '#c8322b',
  orange: '#e2762a',
  yellow: '#e8bf2e',
  green: '#3f8a4c',
  blue: '#2e57b0',
  violet: '#77479b',
  gold: '#c49a45',
};
/** Resistors lie down, legs bent into the board, stripes round the belly. */
function resistors(pile, top) {
  const body = mat.gloss('#dcc49a'),
    bone = new THREE.CapsuleGeometry(0.0125, 0.04, 6, 20).rotateZ(Math.PI / 2);
  const rows = [
    [0.02, -0.3, 0, 'red violet yellow gold'],
    [0.14, -0.3, 0, 'brown black orange gold'],
    [0.27, -0.29, 0, 'yellow violet red gold'],
    [-0.13, -0.02, 90, 'green blue brown gold'],
    [-0.13, 0.11, 90, 'orange orange red gold'],
    [0.06, -0.06, 90, 'brown green orange gold'],
    [0.31, -0.08, 90, 'blue red yellow gold'],
    [0.18, 0.2, 7, 'red red brown gold'],
    [0.19, 0.26, 0, 'violet green brown gold'],
  ];
  for (const [x, z, a, code] of rows) {
    const c = Math.cos(a / 57.3),
      s = Math.sin(a / 57.3),
      along = (d) => [x + d * c, top + 0.02, z - d * s];
    pile.add(body, bone, along(0), [0, a, 0]);
    code
      .split(' ')
      .forEach((name, i) =>
        pile.add(
          mat.gloss(BANDS[name]),
          new THREE.CylinderGeometry(0.0129, 0.0129, 0.005, 20).rotateZ(Math.PI / 2),
          along(-0.019 + i * 0.0115 + (i === 3 ? 0.004 : 0)),
          [0, a, 0],
        ),
      );
    pile.add(TIN, new THREE.CylinderGeometry(0.0024, 0.0024, 0.115, 8).rotateZ(Math.PI / 2), along(0), [0, a, 0]);
    for (const k of [-0.056, 0.056]) pile.add(TIN, post(0.0024, 0.02, 8), [x + k * c, top, z - k * s]);
  }
}

/** The outline as a flat face whose uv runs 0..1 over the whole board, so the drawing lands where it was drawn. */
function sheetFace(outline) {
  const g = new THREE.ShapeGeometry(outline, 24),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / BOARD.w + 0.5, p.getY(i) / BOARD.l + 0.5);
  return g.rotateX(-Math.PI / 2);
}

/** Copper under green lacquer: streets that only turn 45 degrees, pads, and white print for whoever has to mend it. */
function streetPlan() {
  return canvasTexture(1520, 1920, (x, w, h) => {
    const r = rng(4),
      step = 40;
    x.fillStyle = '#0d5b4a';
    x.fillRect(0, 0, w, h);
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = '#1b8268';
    for (let n = 0; n < 120; n++) {
      let [a, b] = [r.int(1, w / step - 1) * step, r.int(1, h / step - 1) * step],
        turn = r.int(0, 7);
      x.lineWidth = r.pick([9, 9, 9, 22]);
      x.beginPath();
      x.moveTo(a, b);
      for (let i = r.int(2, 5); i > 0; i--) {
        const go = r.int(1, 5) * step,
          angle = (turn * Math.PI) / 4;
        a += Math.sign(Math.round(Math.cos(angle) * 9)) * go;
        b += Math.sign(Math.round(Math.sin(angle) * 9)) * go;
        x.lineTo(a, b);
        turn += r.pick([-1, 1]);
      }
      x.stroke();
      x.fillStyle = '#d8b04a';
      x.beginPath();
      x.arc(a, b, 13, 0, 7);
      x.fill();
      x.fillStyle = '#0a2f27';
      x.beginPath();
      x.arc(a, b, 5, 0, 7);
      x.fill();
    }
    x.fillStyle = x.strokeStyle = '#eef3ea';
    x.font = '600 34px "Familjen Grotesk"';
    for (let i = 1; i <= 26; i++)
      x.fillText(r.pick(['R', 'C', 'L', 'Q']) + i, r.range(90, w - 150), r.range(260, h - 90));
    x.font = '700 58px "Familjen Grotesk"';
    x.fillText('Dunnock P4', 620, 1190);
    x.font = '500 34px "Familjen Grotesk"';
    x.fillText('this side towards the music', 620, 1236);
    x.lineWidth = 5;
    x.strokeRect(970, 850, 380, 150);
  });
}
