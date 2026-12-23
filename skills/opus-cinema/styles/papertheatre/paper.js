// Cut card. Every piece is a real solid: a printed face, a pale core that shows at the cut edge, and a thickness that throws a
// shadow. One unit is 20 cm, so the card is about 3 mm thick, as in the old toy theatres.
import { THREE, mesh, canvasTexture } from 'opus/props.js';
import { bump, maps, mat } from 'opus/materials.js';
import { rng, noise, hash } from 'opus';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const THICK = 0.017;
const CORE = '#d9c9a6'; // the colour of the pulp

/** Ink that did not take evenly, and a few fibres. */
const mottle = () =>
  canvasTexture(512, 512, (x, w, h) => {
    const d = x.createImageData(w, h);
    const r = rng(9);
    const T = (Math.PI * 2) / w;
    for (let i = 0; i < w * h; i++) {
      const a = (i % w) * T;
      const b = Math.floor(i / w) * T; // going round in circles makes the noise tile
      const blot = noise(3 + 2 * Math.sin(a) + 3 * Math.cos(b), 2);
      const cloud = noise(9 + 5 * Math.cos(a) * Math.sin(b), 5);
      const v = 236 + 10 * blot + 7 * cloud + (r() - 0.5) * 12;
      d.data.set([v, v, v, 255], i * 4);
    }
    x.putImageData(d, 0, 0);
    x.lineWidth = 0.8;
    for (let i = 0; i < 160; i++) {
      x.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(120,110,100,.35)';
      const a = r() * 7;
      const l = r.range(4, 16);
      const px = r() * w;
      const py = r() * h;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
  });

// All card shares one material and carries its colour in its corners. That lets glue() turn a whole piece into one object,
// which matters when every frame draws the stage hundreds of times for blur and shadows.
let stock;
export function card() {
  if (stock) return stock;
  const map = mottle();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.8, 0.8);
  const normalMap = bump(maps.grain(5), { strength: 0.35, repeat: [4.5, 4.5] });
  stock = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map,
    normalMap,
    roughness: 0.93,
    specularIntensity: 0.25,
  });
  stock.normalScale.set(0.6, 0.6);
  return stock;
}
/** Colour the corners of a geometry: colourOf(corner) returns a CSS colour. */
export function dye(geometry, colourOf) {
  const n = geometry.attributes.position.count;
  const rgb = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) c.set(colourOf(i)).toArray(rgb, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geometry;
}
/** Cut a THREE.Shape out of card. The edge keeps the colour of the pulp, which is what makes it read as paper. */
export function cut(shape, colour, { thick = THICK, pos = [0, 0, 0] } = {}) {
  const b = Math.min(0.0025, thick * 0.2);
  const bevel = { bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 };
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * b, curveSegments: 14, ...bevel });
  const faces = g.groups[0].count;
  g.clearGroups();
  return mesh(
    dye(g, (i) => (i < faces ? colour : CORE)),
    card(),
    { pos },
  );
}

/** Thread, wire or dowel between two points. */
export function rod(from, to, r, material) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), material);
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return m;
}
export const thread = (from, to, r = 0.0035) => rod(from, to, r, mats.thread);
export const mats = {
  thread: mat.fabric('#e8dcc0', { scale: 1 }),
  pine: mat.wood({ seed: 3, dark: '#a87b4a', light: '#dcb27c', varnish: 0, repeat: [0.2, 0.5] }),
  walnut: mat.wood({ seed: 8, dark: '#6b4528', light: '#9c6b3f', varnish: 0, repeat: [0.2, 0.6] }),
};

/** Glue pieces that never move against each other into one mesh per material. */
export function glue(...pieces) {
  const group = new THREE.Group();
  const by = new Map();
  group.add(...pieces);
  group.updateMatrixWorld(true);
  group.traverse((m) => {
    if (!m.isMesh) return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    by.set(m.material, [...(by.get(m.material) ?? []), g]);
  });
  group.clear();
  for (const [material, parts] of by) group.add(mesh(mergeGeometries(parts), material));
  return group;
}

// ---- shapes

/** An outline written like an SVG path, in units: M L Q C Z with absolute numbers. */
export function outline(d) {
  const s = new THREE.Shape();
  const draw = { M: 'moveTo', L: 'lineTo', Q: 'quadraticCurveTo', C: 'bezierCurveTo' };
  for (const [, letter, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    const step = letter === 'C' ? 6 : letter === 'Q' ? 4 : 2;
    for (let i = 0; i < n.length; i += step) s[draw[letter]](...n.slice(i, i + step));
    if (letter === 'Z') s.closePath();
  }
  return s;
}
/** A closed outline through points. */
export function poly(points) {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
  s.closePath();
  return s;
}
export function box(x0, y0, x1, y1) {
  return outline(`M ${x0} ${y0} L ${x1} ${y0} ${x1} ${y1} ${x0} ${y1} Z`);
}
/** Turn an outline into a hole in another one. */
export const asHole = (shape) => new THREE.Path(shape.getPoints(12));
/** A row of breaking waves as one outline. h: height, w: width of a crest, curl: 0 a swell, 1 a breaker with a hook. */
export function waves({ from = -3, to = 3, w = 0.8, h = 0.4, curl = 1, floor = -0.5, seed = 1 }) {
  const s = new THREE.Shape();
  const n = Math.round((to - from) / w);
  const wide = (to - from) / n;
  s.moveTo(from, floor);
  s.lineTo(from, 0);
  for (let i = 0; i < n; i++) {
    const tall = h * (0.8 + 0.4 * hash(i, seed));
    const t = 0.6 + 0.05 * (hash(i, seed + 1) - 0.5);
    const c = curl;
    const X = (u) => from + (i + u) * wide;
    const Y = (v) => v * tall;
    s.bezierCurveTo(X(0.26), Y(0.02), X(0.4), Y(0.52), X(t), Y(1)); // the long back
    // over the top
    s.bezierCurveTo(X(t + 0.1), Y(1.1), X(t + 0.1 + 0.17 * c), Y(1.05), X(t + 0.14 + 0.16 * c), Y(1 - 0.22 * c));
    s.bezierCurveTo(
      X(t + 0.13 + 0.12 * c),
      Y(0.84 - 0.1 * c),
      X(t + 0.13 + 0.02 * c),
      Y(0.84 - 0.02 * c),
      X(t + 0.13 - 0.03 * c),
      Y(0.7 - 0.02 * c),
    );
    s.bezierCurveTo(X(t + 0.12 - 0.04 * c), Y(0.36), X(0.86), Y(0.03), X(1), 0); // the hollow face
  }
  s.lineTo(to, floor);
  s.closePath();
  return s;
}
/** Foam: a ribbon of uneven width that follows the same crests, glued on in front. */
export function foam(o, depth = 0.05) {
  const top = waves(o).getPoints(12).slice(1, -1);
  const under = [];
  for (let i = top.length - 1; i >= 0; i--) {
    const a = top[Math.max(0, i - 1)];
    const b = top[Math.min(top.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const wide = depth * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.41 + o.seed))) * Math.min(1, 0.3 + top[i].y / o.h);
    under.push([top[i].x + ((b.y - a.y) / l) * wide, top[i].y - ((b.x - a.x) / l) * wide]);
  }
  return poly([...top.map((p) => [p.x, p.y]), ...under]);
}
/** A cloud with a flat top, where it hangs, and round scissor bites along the bottom. */
export function cloud(w, h, bites, seed) {
  const s = new THREE.Shape();
  const r = h * 0.3;
  s.moveTo(-w / 2, r);
  s.absarc(-w / 2 + r, r, r, Math.PI, Math.PI / 2, true);
  s.absarc(w / 2 - r, r, r, Math.PI / 2, 0, true);
  const size = [...Array(bites)].map((_, i) => 0.7 + 0.6 * hash(i, seed));
  const sum = size.reduce((a, b) => a + b, 0);
  let x = w / 2;
  size.forEach((k, i) => {
    const bite = ((k / sum) * w) / 2;
    const y = r - h * 0.35 * Math.sin(((i + 0.5) / bites) * Math.PI);
    s.lineTo(x, y);
    s.absarc(x - bite, y, bite, 0, -Math.PI, true);
    x -= 2 * bite;
  });
  s.closePath();
  return s;
}
export const disc = (r, x = 0, y = 0) => {
  const s = new THREE.Shape();
  s.absarc(x, y, r, 0, Math.PI * 2);
  return s;
};
export const hole = (r, x = 0, y = 0) => {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
};
