// Everything that is cut out of card, before it is put on the stage. Each function returns one glued object with its own origin.
import { THREE, mesh, block, canvasTexture } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { lerp, hash } from 'opus';
import {
  THICK,
  card,
  dye,
  cut,
  waves,
  foam,
  cloud,
  outline,
  poly,
  box,
  disc,
  hole,
  asHole,
  rod,
  thread,
  glue,
  mats,
} from './paper.js';

export const RED = '#c8402c';
export const GOLD = '#dba546';
const CREAM = '#efe3c6';
const FOAM = '#dfe6d8';

/** A stick with a flat shoe that rides on a wheel. foot: where the shoe is, top: where the stick is glued on. */
const stick = (foot, top, wood) => [
  rod([0, foot, -0.02], [0, top, -0.02], 0.022, wood),
  mesh(block(0.34, 0.035, 0.07, 0.01), wood, { pos: [0, foot + 0.017, -0.02] }),
];

/** One strip of sea with its ribbon of foam. foot: how far down its stick reaches, if it has one. */
export function strip(o, { depth = 0.045, crest = FOAM, foot = null } = {}) {
  const parts = [cut(waves(o), o.color), cut(foam(o, depth), crest, { pos: [0, 0, THICK] })];
  if (foot !== null) parts.push(...stick(foot, o.floor + 0.2, mats.pine));
  return glue(...parts);
}

/** A paper wheel. reach(d) moves it off the centre of the shaft, which is what makes it push. */
export function wheel(r, color) {
  const shape = disc(r);
  for (let a = 0; a < 6; a += (Math.PI * 2) / 5)
    shape.holes.push(hole(r * 0.2, r * 0.58 * Math.cos(a), r * 0.58 * Math.sin(a)));
  const face = cut(shape, color, { thick: 0.04, pos: [0, 0, -0.02] });
  const hub = cut(disc(r * 0.24), CREAM, { pos: [0, 0, 0.02] });
  const glued = glue(face, hub);
  const g = new THREE.Group().add(glued);
  g.reach = (d) => {
    glued.position.x = d;
  };
  return g;
}

/** A sheet held at its top and bottom edge and bowed by the wind. */
function sail(bottom, top, h, x, y) {
  const g = new THREE.BoxGeometry(1, h, 0.007, 14, 14, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2; // -1 to 1 across
    const v = p.getY(i) / h + 0.5; // 0 to 1 upwards
    const belly = Math.sin(Math.PI * v);
    const sag = 0.03 * (1 - u * u) * (1 - v);
    p.setXYZ(i, u * lerp(bottom, top, v) + 0.05 * belly, v * h - sag, p.getZ(i) + 0.13 * belly * (1 - 0.35 * u * u));
  }
  g.computeVertexNormals();
  return mesh(
    dye(g, () => CREAM),
    card(),
    { pos: [x, y, 0.03] },
  );
}

export function ship(foot) {
  const hull = outline(`M -.46 .1 L -.44 .17 -.27 .17 -.25 .07 .22 .07 C .34 .08 .42 .12 .52 .2
    C .47 .02 .4 -.1 .27 -.17 L -.3 -.17 C -.4 -.12 -.45 0 -.46 .1 Z`);
  const near = hull.clone();
  near.holes = [-0.16, 0, 0.16].map((x) => hole(0.028, x, -0.03));
  const g = glue(
    cut(hull, '#5c1f1a', { pos: [0, 0, -0.005] }), // the far side of the hull, seen through the portholes
    cut(near, RED, { pos: [0, 0, 0.03] }),
    cut(outline('M -.4 -.1 L .36 -.1 .39 -.075 -.42 -.075 Z'), CREAM, { pos: [0, 0, 0.05], thick: 0.01 }),
    cut(outline('M -.44 .15 L -.27 .15 -.27 .185 -.45 .185 Z'), CREAM, { pos: [0, 0, 0.05] }),
    cut(outline('M .24 .16 L .52 .2 .2 .82 Z'), CREAM, { thick: 0.008 }),
    rod([-0.17, 0, 0.02], [-0.17, 0.78, 0.02], 0.011, mats.walnut),
    rod([0.13, 0, 0.02], [0.13, 0.98, 0.02], 0.011, mats.walnut),
    sail(0.17, 0.14, 0.27, -0.17, 0.14),
    sail(0.13, 0.1, 0.2, -0.17, 0.45),
    sail(0.2, 0.17, 0.32, 0.13, 0.14),
    sail(0.16, 0.12, 0.26, 0.13, 0.5),
    ...stick(foot, -0.1, mats.walnut),
  );
  g.flag = cut(outline('M 0 0 L .2 .045 0 .1 Z'), RED, { thick: 0.008, pos: [0.13, 0.89, 0.02] });
  return g.add(g.flag);
}

/** A painted card on two threads. */
export function sign(lines) {
  const w = 1.72;
  const h = 0.98;
  const PX = 800;
  const printed = card().clone();
  printed.vertexColors = false;
  printed.map = canvasTexture(w * PX, h * PX, (x, W, H) => {
    x.fillStyle = '#f0e4c8';
    x.fillRect(0, 0, W, H);
    x.strokeStyle = RED;
    x.lineWidth = 12;
    x.strokeRect(38, 38, W - 76, H - 76);
    x.fillStyle = '#1c2a35';
    x.textAlign = 'center';
    x.font = '900 330px "Londrina Solid"';
    lines.forEach((l, i) => x.fillText(l, W / 2, 356 + 308 * i));
  });
  const face = mesh(new THREE.PlaneGeometry(w - 0.006, h - 0.006), printed, { pos: [0, -h / 2, THICK + 0.001] });
  const threads = [-0.62, 0.62].map((x) => thread([x, -0.03, 0.02], [x, 1.7, 0.02]));
  return glue(cut(box(-w / 2, -h, w / 2, 0), CREAM), ...threads).add(face);
}

export function hangingCloud(o) {
  const threads = [-0.3, 0.32].map((x) => thread([x * o.w, o.h * 0.55, -0.01], [x * o.w, 5, -0.01]));
  return glue(cut(cloud(o.w, o.h, o.bites, o.bites), o.color), ...threads);
}

export function lightning() {
  const zigzag = outline(
    'M .1 1.5 L .34 1.5 .12 .95 .3 .95 -.05 .38 .12 .38 -.3 -.45 -.13 .22 -.3 .22 -.1 .78 -.26 .78 Z',
  );
  return glue(cut(zigzag, '#f6df8d'), thread([0.2, 1.48, 0], [0.2, 6, 0]));
}

/** Paper drops threaded on strings. fall(T) slides them down. */
export function rain() {
  const strings = [...Array(26)].map((_, i) => {
    const x = lerp(-1.7, 1.7, (i + 0.5) / 26) + 0.1 * (hash(i, 3) - 0.5);
    return [x, lerp(-1.3, 0.75, hash(i, 4))];
  });
  const count = 130;
  const place = new THREE.Matrix4();
  const drop = cut(outline('M 0 .075 L .014 0 0 -.022 -.014 0 Z'), '#b9cfd0', { thick: 0.006 });
  const drops = new THREE.InstancedMesh(drop.geometry, card(), count);
  drops.castShadow = true;
  drops.frustumCulled = false;
  const g = glue(...strings.map(([x, z]) => thread([x, -0.6, z], [x, 5, z], 0.0022))).add(drops);
  g.fall = (T) => {
    for (let i = 0; i < count; i++) {
      const [x, z] = strings[i % strings.length];
      const fallen = (hash(i, 7) + T * (1.5 + 0.5 * hash(i, 8))) % 1;
      drops.setMatrixAt(i, place.makeTranslation(x, lerp(3.4, -0.5, fallen), z));
    }
    drops.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/** A disc of tissue paper in a card ring. It only shines when there is a lamp behind it. */
export function paperSun() {
  const ring = cut(disc(0.62), '#e79a4c', { pos: [0, 0, -0.03] });
  const g = glue(ring, rod([0, -3, -0.03], [0, -0.5, -0.03], 0.02, mats.pine));
  g.tissue = mat.glow('#ffb765', 1);
  return g.add(mesh(new THREE.CircleGeometry(0.54, 72), g.tissue, { cast: false, receive: false }));
}

export function bulb() {
  const g = new THREE.Group();
  g.filament = mat.glow('#ffb45e', 9);
  const cap = new THREE.CylinderGeometry(0.05, 0.06, 0.12, 24);
  return g.add(
    mesh(new THREE.SphereGeometry(0.105, 32, 24), g.filament, { cast: false }),
    mesh(cap, mat.metal('brass', { rough: 0.35 }), { pos: [0, 0.15, 0], cast: false }),
    rod([0, 0.2, 0], [0, 2.4, 0], 0.012, mat.rubber('#1a1512')),
  );
}

/** The crank, and the long shaft behind it. */
export const crankHandle = () =>
  glue(
    rod([0, 0, -2.9], [0, 0, 0.1], 0.03, mats.pine),
    mesh(block(0.09, 0.42, 0.045, 0.015), mats.walnut, { pos: [0, 0.16, 0.1] }),
    rod([0, 0.32, 0.1], [0, 0.32, 0.34], 0.034, mats.pine),
  );

// ---- the front of the box

/** The opening: straight sides and a scalloped arch. */
function arch(w, h, base) {
  const s = new THREE.Shape();
  const scallops = 9;
  const step = Math.PI / scallops;
  const at = (a, r) => [Math.cos(a) * w * r, h + Math.sin(a) * w * (r - 0.38)];
  s.moveTo(-w, base);
  s.lineTo(-w, h);
  for (let a = Math.PI; a > 1e-6; a -= step) s.quadraticCurveTo(...at(a - step / 2, 1.1), ...at(a - step, 1));
  s.lineTo(w, base);
  s.closePath();
  return s;
}
/** One fold of a curtain. side: -1 left, 1 right. edge: how far from the middle it hangs. */
function curtain(side, edge) {
  const s = new THREE.Shape();
  s.moveTo(side * 1.75, 3.4);
  s.lineTo(side * (edge - 0.32), 3.4);
  s.bezierCurveTo(side * (edge - 0.25), 2.3, side * (edge - 0.02), 1.5, side * (edge + 0.02), 0.9);
  s.quadraticCurveTo(side * (edge - 0.12), 0.2, side * (edge - 0.06), -0.75);
  s.lineTo(side * 1.75, -0.75);
  s.closePath();
  return s;
}
export function front() {
  const opening = () => asHole(arch(1.42, 2.35, -0.62));
  const board = outline(`M -2.15 -2.6 L -2.15 3.25 Q -1.95 3.3 -1.9 3.5 Q -1.2 3.6 -.75 4.05 Q 0 4.7 .75 4.05
    Q 1.2 3.6 1.9 3.5 Q 1.95 3.3 2.15 3.25 L 2.15 -2.6 Z`);
  board.holes.push(opening());
  const trim = arch(1.52, 2.38, -0.72);
  trim.holes.push(opening());
  const star = poly(
    [...Array(32)].map((_, i) => {
      const a = (i / 32) * Math.PI * 2;
      const r = i % 2 ? 0.2 : 0.31;
      return [Math.cos(a) * r, 3.78 + Math.sin(a) * r];
    }),
  );
  const panel = box(-1.75, -2.2, 1.75, -1);
  panel.holes.push(asHole(box(-1.71, -2.16, 1.71, -1.04)));
  // a row of shells hides the footlights
  const shell = (x) => new THREE.Shape().absarc(x, -0.62, 0.15, 0, Math.PI);
  const shells = [-3, -2, -1, 0, 1, 2, 3].map((i) => shell(i * 0.36));

  const gilded = [trim, star, panel, ...shells].map((shape) => cut(shape, GOLD, { thick: 0.014, pos: [0, 0, 0.034] }));
  const folds = [-1, 1].flatMap((side) =>
    ['#a8322f', '#8f2830', '#74202c'].map((color, k) =>
      cut(curtain(side, 1.42 - 0.13 * k), color, { pos: [0, 0, -0.1 - 0.09 * k] }),
    ),
  );
  return glue(cut(board, '#7d2430', { thick: 0.03 }), ...gilded, ...folds);
}
