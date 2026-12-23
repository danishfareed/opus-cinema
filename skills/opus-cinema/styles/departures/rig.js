// Builds the board as a real object: cards with thickness on an axle, a painted steel front, a hood with a tube in it.
// Everything is ten times life size, so a card is half a metre wide. pose(t) turns every card to its angle at time t.
import { THREE, mesh, canvasTexture } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { rng, hash } from 'opus';
import { COLS, ROWS, DRUM, drum } from './board.js';

export const W = 0.5,
  H = 0.86,
  PX = 0.565,
  PY = 1.06; // card, and the pitch of the grid
export const cell = (row, col) => [(col - (COLS - 1) / 2) * PX, ((ROWS - 1) / 2 - row) * PY]; // centre of a letter
const THICK = 0.013,
  GX = 8,
  GY = 5,
  CW = 512,
  CH = Math.round((CW * H) / W);

/** Every letter on one sheet, screen-printed and handled for forty years. A second sheet holds the smudges. */
function letters() {
  const r = rng(8),
    at = (i) => [(i % GX) * CW, Math.floor(i / GX) * CH];
  const color = canvasTexture(GX * CW, GY * CH, (x, w, h) => {
    x.fillStyle = '#212325';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#6d6c66';
    x.fillRect(...at(39), CW, CH); // cell 39: bare plastic, for the edges
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.font = `600 ${CH * 0.86}px "Barlow Semi Condensed"`;
    [...DRUM].forEach((c, i) => {
      const [X, Y] = at(i);
      x.save();
      x.beginPath();
      x.rect(X, Y, CW, CH);
      x.clip();
      x.fillStyle = '#ece4cd';
      x.fillText(c, X + CW / 2, Y + CH * 0.8);
      for (let k = 0; k < 90; k++) {
        x.fillStyle = `rgba(19,20,21,${r.range(0.15, 0.7)})`;
        const s = r.range(0.6, 2.4);
        x.fillRect(X + r() * CW, Y + r() * CH, s * r.range(1, 5), s);
      } // paint that has gone
      for (let k = 0; k < 26; k++) {
        x.strokeStyle = `rgba(210,205,190,${r.range(0.03, 0.12)})`;
        x.lineWidth = r.range(0.6, 1.6);
        const a = X + r() * CW,
          b = Y + r() * CH;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(a + r.range(-30, 30), b + r.range(-90, 90));
        x.stroke();
      }
      x.restore();
    });
  });
  const wear = canvasTexture(1024, 1024, (x) => {
    x.fillStyle = '#9a9a9a';
    x.fillRect(0, 0, 1024, 1024);
    for (let k = 0; k < 420; k++) {
      const s = r.range(8, 90),
        v = r.int(90, 215),
        a = r() * 1024,
        b = r() * 1024,
        g = x.createRadialGradient(a, b, 0, a, b, s);
      g.addColorStop(0, `rgba(${v},${v},${v},.22)`);
      g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      x.fillStyle = g;
      x.fillRect(a - s, b - s, s * 2, s * 2);
    }
  });
  wear.colorSpace = THREE.NoColorSpace;
  color.generateMipmaps = true;
  return { color, wear };
}

/** One card: hinged at y = 0, reaching up to H / 2, with a notch either side where the pins hold it. */
function card() {
  const w = W / 2,
    top = H / 2,
    r = 0.03,
    low = 0.006,
    s = new THREE.Shape();
  s.moveTo(-w + 0.03, low);
  s.lineTo(w - 0.03, low);
  s.lineTo(w - 0.03, 0.05);
  s.lineTo(w, 0.05);
  s.lineTo(w, top - r);
  s.quadraticCurveTo(w, top, w - r, top);
  s.lineTo(-w + r, top);
  s.quadraticCurveTo(-w, top, -w, top - r);
  s.lineTo(-w, 0.05);
  s.lineTo(-w + 0.03, 0.05);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: THICK - 0.004,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.translate(0, 0, -(THICK - 0.004) / 2);
  return g;
}
/** Cards share one material; each instance says which letter it carries in front and which behind. */
function cardMaterial({ color, wear }) {
  const m = new THREE.MeshPhysicalMaterial({ map: color, roughnessMap: wear, roughness: 0.62 });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec2 aFront, aBack;\n' +
      s.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
      // the back is read upside down
      vec2 oc = vec2(position.x / ${W.toFixed(3)} + .5, .5 + sign(normal.z) * position.y / ${H.toFixed(3)});
      vec2 sheet = normal.z > 0. ? aFront : aBack;
      if (abs(normal.z) < .7) { sheet = vec2(7., 4.); oc = vec2(.5); }      // the edge is bare plastic
      vMapUv = (vec2(sheet.x, ${GY - 1}. - sheet.y) + oc) / vec2(${GX}., ${GY}.);
      vRoughnessMapUv = oc * .5 + fract((sheet + vec2(float(gl_InstanceID) * .37, 0.)) * .618);`,
      );
  };
  return m;
}

export function build() {
  const g = new THREE.Group(),
    max = ROWS * COLS * 8,
    sheet = letters(),
    geo = card();
  const front = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2),
    back = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
  geo.setAttribute('aFront', front);
  geo.setAttribute('aBack', back);
  const cards = new THREE.InstancedMesh(geo, cardMaterial(sheet), max);
  cards.castShadow = cards.receiveShadow = true;
  cards.frustumCulled = false;
  g.add(cards);
  const tone = [...Array(ROWS * COLS)].map((_, i) => new THREE.Color().setScalar(0.86 + 0.2 * hash(i, 5)));

  // the painted front: one steel sheet with a window for every letter
  const bw = COLS * PX + 0.34,
    bh = ROWS * PY + 0.36,
    plate = new THREE.Shape(
      [
        [-bw / 2, -bh / 2],
        [bw / 2, -bh / 2],
        [bw / 2, bh / 2],
        [-bw / 2, bh / 2],
      ].map((p) => new THREE.Vector2(...p)),
    );
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const [x, y] = cell(r, c),
        w = W / 2 + 0.012,
        h = H / 2 + 0.03,
        q = 0.035,
        p = new THREE.Path();
      p.moveTo(x - w + q, y - h);
      p.lineTo(x + w - q, y - h);
      p.quadraticCurveTo(x + w, y - h, x + w, y - h + q);
      p.lineTo(x + w, y + h - q);
      p.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
      p.lineTo(x - w + q, y + h);
      p.quadraticCurveTo(x - w, y + h, x - w, y + h - q);
      p.lineTo(x - w, y - h + q);
      p.quadraticCurveTo(x - w, y - h, x - w + q, y - h);
      plate.holes.push(p);
    }
  const enamel = mat.metal('#22352f', { rough: 0.5, wear: 0.5, seed: 4 });
  enamel.metalness = 0.15;
  enamel.roughnessMap.repeat.set(0.7, 0.7);
  const steel = new THREE.ExtrudeGeometry(plate, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 5,
  });
  g.add(
    mesh(steel, enamel, { pos: [0, 0, -0.075] }),
    mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }), {
      pos: [0, 0, -0.42],
    }),
  );
  // axles, one long rod per row, seen between the cards
  const rod = new THREE.CylinderGeometry(0.013, 0.013, COLS * PX, 12),
    chrome = mat.metal('#77767a', { rough: 0.32 });
  for (let r = 0; r < ROWS; r++) g.add(mesh(rod, chrome, { pos: [0, cell(r, 0)[1], -0.004], rot: [0, 0, 90] }));

  const M = new THREE.Matrix4(),
    R = new THREE.Matrix4(),
    idx = (c) => Math.max(0, DRUM.indexOf(c));
  let n = 0;
  const put = (i, x, y, z, turn, a, b) => {
    M.makeTranslation(x, y, z).multiply(R.makeRotationX(turn));
    cards.setMatrixAt(n, M);
    cards.setColorAt(n, tone[i]);
    const p = idx(a),
      q = idx(b);
    front.setXY(n, p % GX, Math.floor(p / GX));
    back.setXY(n, q % GX, Math.floor(q / GX));
    n++;
  };
  const pose = (t) => {
    n = 0;
    for (let i = 0; i < ROWS * COLS; i++) {
      const [x, y] = cell(Math.floor(i / COLS), i % COLS),
        d = drum(i, t),
        lean = 0.012 * (hash(i, 9) - 0.5);
      put(i, x, y, 0, lean, d.top, ' '); // standing: upper half of the letter
      put(i, x, y, -0.022, -0.05 + lean, ' ', ' ');
      put(i, x, y, -0.04, -0.1 + lean, ' ', ' '); // the next ones in the queue, leaning back
      put(i, x, y, 0.004, Math.PI - d.bounce, ' ', d.low); // lying: lower half
      for (const f of d.air) put(i, x, y, 0.012, f.turn * Math.PI, f.a, f.b);
    }
    cards.count = n;
    cards.instanceMatrix.needsUpdate = front.needsUpdate = back.needsUpdate = true;
    if (cards.instanceColor) cards.instanceColor.needsUpdate = true;
  };
  /** A second copy that shares every card with the first: the board as the floor mirrors it. */
  const twin = () => {
    const c = cards.clone();
    c.instanceMatrix = cards.instanceMatrix;
    c.instanceColor = cards.instanceColor;
    return c;
  };
  pose(0);
  return { group: g, cards, pose, twin, width: bw, height: bh };
}
