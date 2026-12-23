// Small tools for building machines. Everything lies flat: x is right, z is towards you, y is up out of the case.
import { THREE } from 'opus/props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const RAD = Math.PI / 180;

/** Collects pieces by material and glues each pile into one mesh, so four hundred pieces cost ten draw calls. */
export class Pile {
  pieces = new Map();
  /** pos in scene units, rot in degrees */
  add(material, geometry, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot.map((d) => d * RAD))).setPosition(...pos),
    );
    if (!this.pieces.has(material)) this.pieces.set(material, []);
    this.pieces.get(material).push(g);
    return this;
  }
  glue(parent = new THREE.Group()) {
    for (const [material, list] of this.pieces) {
      const m = new THREE.Mesh(mergeGeometries(list), material);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
    }
    return parent;
  }
}

export const box = (w, h, d, r = Math.min(w, h, d) * 0.1) => new RoundedBoxGeometry(w, h, d, 2, r);
/** Upright cylinder, sitting on y = 0 */
export const post = (r, h, sides = 32, top = r) => new THREE.CylinderGeometry(top, r, h, sides).translate(0, h / 2, 0);

export function roundRect(w, l, r, Path = THREE.Shape) {
  const p = new Path(),
    x = w / 2,
    y = l / 2;
  p.moveTo(-x + r, -y)
    .lineTo(x - r, -y)
    .absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  p.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
  p.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  p.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return p;
}
export const disc = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true);

/** Cut a flat outline out of sheet and lay it down. The bevel is what makes an edge look machined. */
export function sheet(shape, thickness, { bevel = 0.004, steps = 2, curve = 24 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: steps,
    curveSegments: curve,
  });
  return g.translate(0, 0, bevel).rotateX(-Math.PI / 2); // the outline's "up" now points away from you
}

/** A flat print: texture on a plane, lying just above whatever it is printed on. */
export function print(w, l, texture, options = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ map: texture, transparent: true, roughness: 0.5, ...options }),
  );
  m.receiveShadow = true;
  return m;
}
