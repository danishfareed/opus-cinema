// The model-maker's bench: card, flock, wire and foam. Parts are collected by material and glued into a few big
// meshes, so a town of hundreds of pieces still draws quickly.
import { THREE } from 'opus/props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from 'opus';

const RAD = Math.PI / 180;
/** A place on the round deck: radius, bearing in degrees (0 = front, 90 = right), height. */
export const at = (r, bearing, y = 0) => [r * Math.sin(bearing * RAD), y, r * Math.cos(bearing * RAD)];
export const frame = (pos, turn = 0, scale = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn * RAD, 0)),
    new THREE.Vector3(scale, scale, scale),
  );

export class Kit {
  parts = new Map();
  /** Add a piece. `where` is the matrix of the thing it belongs to; pos and rot are inside that thing. */
  add(material, geometry, where = new THREE.Matrix4(), pos = [0, 0, 0], rot = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    const local = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(...rot.map((d) => d * RAD)))
      .setPosition(...pos);
    g.applyMatrix4(local).applyMatrix4(where);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(g);
    return this;
  }
  glue(parent) {
    for (const [material, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), material);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
    }
  }
}

/** Card and wood: a box whose edges have been sanded. */
export const box = (w, h, d, r = Math.min(w, h, d) * 0.08) => new RoundedBoxGeometry(w, h, d, 2, r);
/** The triangle under a pitched roof */
export function gable(w, h, d) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

/** Bottle-brush fir: a twisted wire with bristles, clipped to a cone. */
export function fir({ height = 0.3, bristles = 1500, seed = 1 } = {}) {
  const r = rng(seed),
    pos = [],
    nor = [],
    col = [];
  for (let i = 0; i < bristles; i++) {
    const k = Math.sqrt(r()),
      y = height * (1.04 - k * 0.92),
      a = i * 2.39996,
      reach = height * 0.3 * k ** 0.85 * r.range(0.82, 1.06),
      w = 0.0022;
    const [c, s] = [Math.cos(a), Math.sin(a)],
      tip = [c * reach, y - reach * 0.22, s * reach];
    pos.push(-s * w, y, c * w, s * w, y, -c * w, ...tip);
    for (let j = 0; j < 3; j++) nor.push(c * 0.6, 0.8, s * 0.6);
    const base = 0.35 + 0.2 * r();
    col.push(base, base, base, base, base, base, 1.25, 1.3, 1.35); // the tips catch dust and light
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Many copies of one piece. place(i) returns a Matrix4. */
export function scatter(geometry, material, count, place, parent, { cast = true } = {}) {
  const m = new THREE.InstancedMesh(geometry, material, count);
  for (let i = 0; i < count; i++) m.setMatrixAt(i, place(i));
  m.castShadow = cast;
  m.receiveShadow = true;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** Peg people on round bases, as they come out of the box. */
export function person(kit, where, coat, { skin, base, hat = coat, height = 0.088 } = {}) {
  const h = height,
    body = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.017, 0],
        [0.019, 0.004],
        [0.013, 0.035],
        [0.014, 0.05],
        [0.011, 0.062],
        [0.004, 0.066],
        [0, 0.066],
      ].map(([x, y]) => new THREE.Vector2((x * h) / 0.088, (y * h) / 0.088)),
      20,
    );
  kit
    .add(base, new THREE.CylinderGeometry(0.024, 0.025, 0.004, 24), where, [0, 0.002, 0])
    .add(coat, body, where, [0, 0.003, 0]);
  kit.add(skin, new THREE.SphereGeometry(h * 0.115, 16, 12), where, [0, h * 0.86, 0]);
  kit.add(hat, new THREE.CylinderGeometry(h * 0.1, h * 0.125, h * 0.09, 18), where, [0, h * 0.96, -0.001], [-6, 0, 0]);
}
