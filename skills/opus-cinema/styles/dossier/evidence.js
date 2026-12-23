// The scene of the crime, photographed with a flash straight on the camera, the way it is done. Used twice: 21:00 and 21:04.
import { THREE, mesh, lathe, block, slab } from 'opus/props.js';
import { studio } from 'opus/light.js';
import { mat } from 'opus/materials.js';
import { rng, hash } from 'opus';

const cream = () => mat.wax('#efe6d2'),
  sponge = () => new THREE.MeshPhysicalMaterial({ color: '#b07f4c', roughness: 0.95 });
const chocolate = () => mat.gloss('#2c130a');

/** A wedge of layer cake: a triangle seen from above, pulled up. */
function wedge(r, angle, y, h, material) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, 0, angle, false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 3,
    curveSegments: 20,
  });
  g.rotateX(-Math.PI / 2);
  return mesh(g, material, { pos: [0, y, 0] });
}
function cake() {
  const g = new THREE.Group(),
    r = 0.95,
    a = 0.72,
    r0 = rng(4);
  [
    [0.02, 0.16, sponge()],
    [0.19, 0.05, cream()],
    [0.25, 0.16, sponge()],
    [0.42, 0.05, cream()],
    [0.48, 0.16, sponge()],
    [0.65, 0.07, chocolate()],
  ].forEach(([y, h, m]) => g.add(wedge(r, a, y, h, m)));
  const swirl = [
      [0.17, 0],
      [0.13, 0.06],
      [0.085, 0.11],
    ],
    white = cream(),
    at = [0.7 * Math.cos(a / 2), 0.76, -0.7 * Math.sin(a / 2)]; // cream, and the cherry on it
  for (const [ro, y] of swirl)
    g.add(
      mesh(new THREE.TorusGeometry(ro * 0.55, ro * 0.45, 14, 28), white, {
        pos: [at[0], at[1] + y, at[2]],
        rot: [90, 0, 0],
      }),
    );
  g.add(mesh(new THREE.SphereGeometry(0.095, 32, 24), mat.gloss('#5d0a10'), { pos: [at[0], at[1] + 0.23, at[2]] }));
  for (let i = 0; i < 5; i++) {
    const k = (0.12 + 0.19 * i) * a,
      l = 0.1 + 0.12 * r0();
    g.add(
      mesh(block(0.09, l, 0.05, 0.024), chocolate(), {
        pos: [0.965 * Math.cos(k), 0.7 - l / 2, -0.965 * Math.sin(k)],
        rot: [0, (k * 180) / Math.PI + 90, 0],
      }),
    );
  }
  return g;
}
function crumbs(n, spread, seed) {
  const g = new THREE.Group(),
    r = rng(seed),
    kinds = [sponge(), sponge(), chocolate()];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28,
      d = spread * r() ** 0.7,
      s = 0.008 + 0.034 * r() ** 4,
      geo = new THREE.IcosahedronGeometry(s, 1),
      p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const q = 0.7 + 0.6 * hash(Math.round((p.getX(k) + p.getY(k) * 3 + p.getZ(k) * 7) * 4000), i);
      p.setXYZ(k, p.getX(k) * q, p.getY(k) * q, p.getZ(k) * q);
    }
    geo.computeVertexNormals();
    const c = mesh(geo, kinds[i % 3], { pos: [d * Math.cos(a), s * 0.6, d * Math.sin(a) * 0.8] });
    c.rotation.set(r() * 3, r() * 3, 0);
    c.scale.y = 0.7;
    g.add(c);
  }
  return g;
}
function fork() {
  const g = new THREE.Group(),
    steel = mat.metal('steel', { rough: 0.25 });
  g.add(
    mesh(slab(0.09, 1.15, 0.022, 0.04, 0.008), steel, { pos: [0, 0, 0.62], rot: [-90, 0, 0] }),
    mesh(slab(0.2, 0.2, 0.02, 0.07, 0.008), steel, { pos: [0, 0, -0.02], rot: [-90, 0, 0] }),
  );
  for (let i = 0; i < 4; i++)
    g.add(
      mesh(slab(0.03, 0.36, 0.018, 0.012, 0.006), steel, { pos: [-0.078 + i * 0.052, 0, -0.26], rot: [-90, 0, 0] }),
    );
  return g;
}
/** The plate, with or without its slice. Also stands on the desk, at the end, where nobody has looked. */
export function plate({ full = false } = {}) {
  const g = new THREE.Group(),
    glaze = mat.ceramic('#e9e6de');
  g.add(
    mesh(
      lathe(
        [
          [0, 0.05],
          [0.62, 0.05],
          [0.78, 0.07],
          [1.22, 0.17],
          [1.24, 0.2],
          [1.2, 0.205],
          [0.8, 0.115],
          [0.7, 0.1],
          [0, 0.1],
        ],
        { fillet: 0.02 },
      ),
      glaze,
    ),
  );
  if (full) {
    const c = cake();
    c.position.set(-0.28, 0.1, 0.5);
    c.rotation.y = 0.75;
    g.add(c);
  } else {
    const c = crumbs(150, 0.62, 9);
    c.position.y = 0.1;
    g.add(c);
  }
  const f = fork();
  f.position.set(0.82, 0.235, 0.05);
  f.rotation.set(0.1, Math.PI + 0.35, 0, 'YXZ');
  g.add(f);
  return g;
}

/** Photograph the plate and give back a canvas: black and white, hard flash, square. */
export function photograph(cam, full) {
  const set = cam.set({
    env: studio(
      [
        { az: 8, el: 30, w: 5, h: 5, round: true, stops: 0.5, soft: 0.3 },
        { az: 180, el: 50, w: 60, h: 20, stops: -3, soft: 1 },
      ],
      { ambient: { color: '#ffffff', stops: -3.4 } },
    ),
    background: '#050505',
    reach: 3,
    samples: 32,
    lab: { saturation: 0, contrast: 1.35, ev: 0.1, vignette: 0.8, bloom: 0.08 },
  });
  const cloth = mat.fabric('#6c6a66', { scale: 5 });
  set.add(mesh(new THREE.PlaneGeometry(9, 9), cloth, { rot: [-90, 0, 0], cast: false }), plate({ full }));
  set.shoot(0, (u, c) => Object.assign(c, { pos: [0.5, 2.7, 4.6], look: [0, 0.34, 0], lens: 62, stop: 8 }));
  const side = cam.width,
    c = Object.assign(document.createElement('canvas'), { width: side, height: side });
  c.getContext('2d').drawImage(cam.canvas, 0, (cam.height - side) / 2, side, side, 0, 0, side, side);
  return c;
}
