// The dining room, modelled once and dressed four times. Metres; the middle of the table top is the origin.
// Behind the table hangs a window, and at night a window is a mirror: everything it shows is built a second time, reversed, beyond it.
import { hash, noise } from 'opus';
import { THREE, mesh, lathe, canvasTexture } from 'opus/props.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PANE = -0.9; // where the window glass is
const TAU = Math.PI * 2;
// The tape keeps a tenth of the colour and no fine detail, so the materials are as simple as they can be.
const plain = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
const printed = (map, roughness = 0.6, more = {}) => new THREE.MeshStandardMaterial({ map, roughness, ...more });

// Every frame is drawn sixteen times, so nothing has more triangles than half a thousand pixels can show.
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, r);
const turned = (profile, segments = 48) => lathe(profile, { segments });

/** Many small copies in one draw call: confetti, tissue. place(i) gives position, rotation in degrees, scale. */
function scatter(geo, material, n, place) {
  const m = new THREE.InstancedMesh(geo, material, n),
    o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [p, r = [0, 0, 0], k = [1, 1, 1]] = place(i);
    o.position.set(...p);
    o.rotation.set(...r.map((d) => (d * Math.PI) / 180));
    o.scale.set(...k);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.receiveShadow = true;
  return m;
}

const checks = () => {
  const t = canvasTexture(512, 512, (x) => {
    x.fillStyle = '#f4efe4';
    x.fillRect(0, 0, 512, 512);
    x.fillStyle = 'rgba(196,32,30,.62)'; // woven twice where the stripes cross
    for (let i = 0; i < 8; i++) {
      x.fillRect(i * 64, 0, 32, 512);
      x.fillRect(0, i * 64, 512, 32);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
};
const stripes = (a, b, n = 9, twist = 0.35) =>
  canvasTexture(512, 256, (x) => {
    x.fillStyle = a;
    x.fillRect(0, 0, 512, 256);
    x.fillStyle = b;
    for (let i = -n; i < n * 2; i++) {
      const w = 512 / n;
      x.beginPath();
      x.moveTo(i * w, 0);
      x.lineTo(i * w + w / 2, 0);
      x.lineTo(i * w + w / 2 + twist * 256, 256);
      x.lineTo(i * w + twist * 256, 256);
      x.fill();
    }
  });

/** A paper hat: cone, pompom, and the elastic that pinches under the chin. */
export function partyHat(a, b, seed = 1) {
  const g = new THREE.Group(),
    paper = printed(stripes(a, b, 7, 0.8), 0.55, { side: THREE.DoubleSide });
  g.add(mesh(new THREE.ConeGeometry(0.055, 0.15, 48, 1, true), paper, { pos: [0, 0.075, 0] }));
  g.add(
    scatter(box(0.004, 0.026, 0.004, 0.001), plain(b), 40, (i) => {
      // tissue pompom
      const u = hash(i, seed) * 2 - 1,
        p = hash(i, seed + 1) * TAU,
        q = Math.sqrt(1 - u * u) * 0.01;
      return [
        [q * Math.cos(p), 0.155 + u * 0.01, q * Math.sin(p)],
        [hash(i, 4) * 180, hash(i, 5) * 180, hash(i, 6) * 180],
      ];
    }),
  );
  return g;
}
function cup(color, stripe, straw) {
  const g = new THREE.Group();
  g.add(
    mesh(
      turned([
        [0.001, 0],
        [0.026, 0],
        [0.036, 0.09, 0.001],
        [0.0385, 0.092, 0.001],
        [0.0375, 0.094, 0.001],
        [0.034, 0.09, 0.001],
        [0.025, 0.004],
        [0.001, 0.004],
      ]),
      printed(stripes(color, stripe, 14, 0), 0.5),
    ),
  );
  g.add(mesh(new THREE.CircleGeometry(0.033, 32), plain('#d1651a', 0.15), { pos: [0, 0.074, 0], rot: [-90, 0, 0] }));
  const path = new THREE.CatmullRomCurve3(
    [
      [0.012, 0.01, 0],
      [-0.012, 0.112, 0],
      [-0.018, 0.128, 0.004],
      [-0.05, 0.145, 0.012],
    ].map((p) => new THREE.Vector3(...p)),
  );
  g.add(mesh(new THREE.TubeGeometry(path, 40, 0.0032, 12), printed(stripes('#fbf7ee', straw, 3, 2), 0.35)));
  return g;
}
function gift(color, ribbon, w = 0.16, h = 0.1, d = 0.13) {
  const g = new THREE.Group(),
    satin = plain(ribbon, 0.32);
  g.add(mesh(box(w, h, d, 0.003), plain(color, 0.25), { pos: [0, h / 2, 0] }));
  g.add(
    mesh(box(0.022, h + 0.003, d + 0.003, 0.001), satin, { pos: [0, h / 2, 0] }),
    mesh(box(w + 0.003, h + 0.003, 0.022, 0.001), satin, { pos: [0, h / 2, 0] }),
  );
  for (const s of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(0.026, 0.0085, 10, 40), satin, {
      pos: [s * 0.026, h + 0.016, 0],
      rot: [0, 25 * s, 0],
    });
    loop.scale.set(1.2, 0.72, 1.3);
    g.add(loop);
  }
  g.add(mesh(box(0.016, 0.016, 0.018, 0.006), satin, { pos: [0, h + 0.012, 0] }));
  return g;
}

/** Where candle i of n stands on the cake: a ring, and from seven on one in the middle. */
const spot = (i, n) => {
  if (n > 6 && i === n - 1) return [0, 0];
  const a = (i / (n > 6 ? n - 1 : n)) * TAU + 0.5;
  return [Math.cos(a) * 0.078, Math.sin(a) * 0.078];
};

/** The cake: sponge under poured icing, piped dollops, and one candle per year. Returns the flames so the film can blow them out. */
export function cake({ icing, trim, candles, wax }) {
  const g = new THREE.Group(),
    cream = plain(trim, 0.45),
    ice = plain(icing, 0.32);
  g.add(
    mesh(
      turned([
        [0.001, 0],
        [0.16, 0],
        [0.165, 0.004],
        [0.16, 0.007],
        [0.001, 0.007],
      ]),
      new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.3, metalness: 1 }),
    ),
  ); // foil board
  g.add(
    mesh(
      turned([
        [0.001, 0.006],
        [0.126, 0.006],
        [0.126, 0.05],
        [0.13, 0.088, 0.012],
        [0.112, 0.1, 0.012],
        [0.001, 0.099],
      ]),
      ice,
    ),
  );
  g.add(
    scatter(new THREE.CapsuleGeometry(0.0085, 0.035, 5, 12), ice, 22, (i) => {
      // where the icing ran down
      const a = (i / 22) * TAU + hash(i, 3) * 0.15,
        l = 0.5 + hash(i, 4) * 0.7;
      return [
        [Math.cos(a) * 0.1265, 0.09 - l * 0.026, Math.sin(a) * 0.1265],
        [0, 0, 0],
        [1, l, 1],
      ];
    }),
  );
  const dollop = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.012, 0.001],
      [0.0125, 0.005],
      [0.01, 0.01],
      [0.006, 0.0145],
      [0.0025, 0.018],
      [0, 0.021],
    ].map((p) => new THREE.Vector2(...p)),
    16,
  );
  g.add(
    scatter(dollop, cream, 48, (i) => {
      // piped along the top edge and around the foot
      const top = i % 2,
        a = (i / 48) * TAU,
        r = top ? 0.112 : 0.136,
        k = top ? 1 : 1.15;
      return [
        [Math.cos(a) * r, top ? 0.098 : 0.006, Math.sin(a) * r],
        [0, 0, 0],
        [k, k, k],
      ];
    }),
  );
  const flames = [];
  for (let i = 0; i < candles; i++) {
    const [x, z] = spot(i, candles),
      stick = printed(stripes('#fdf8ec', wax[i % wax.length], 2, 2.6), 0.4),
      lean = [hash(i, 8) * 8 - 4, 0, hash(i, 9) * 8 - 4],
      c = new THREE.Group();
    c.add(
      mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.062, 16), stick, { pos: [0, 0.031, 0] }),
      mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.009, 6), plain('#17120e'), { pos: [0, 0.066, 0] }),
    );
    const flame = mesh(
      lathe(
        [
          [0.0002, 0],
          [0.0035, 0.004],
          [0.0045, 0.01],
          [0.0028, 0.02],
          [0.0002, 0.031],
        ],
        { fillet: 0.003, segments: 20 },
      ),
      new THREE.MeshBasicMaterial({ color: '#fff' }),
      { pos: [0, 0.068, 0], cast: false },
    );
    c.add(flame);
    c.position.set(x, 0.097, z);
    c.rotation.set(...lean.map((d) => (d * Math.PI) / 180));
    g.add(c);
    flames.push(flame);
  }
  return Object.assign(g, { flames });
}

/** One birthday: the same table, dressed with whatever was in the shops that year. */
export function birthday(o) {
  const g = new THREE.Group(),
    c = cake(o);
  g.add(c);
  o.hats.forEach(([a, b, x, z, lying, turn = 0], i) => {
    const h = partyHat(a, b, i);
    h.position.set(x, lying ? 0.05 : 0, z);
    h.rotation.set(lying ? 1.92 : 0, turn, 0, 'YXZ');
    g.add(h);
  });
  o.cups.forEach(([a, b, s, x, z, turn]) => {
    const k = cup(a, b, s);
    k.position.set(x, 0, z);
    k.rotation.y = turn;
    g.add(k);
  });
  o.gifts.forEach(([a, b, x, z, turn, k = 1]) => {
    const p = gift(a, b);
    p.position.set(x, 0, z);
    p.rotation.y = turn;
    p.scale.setScalar(k);
    g.add(p);
  });
  ['#e8c02a', '#2f7fd0', '#d8352c', '#39a35a', '#f2efe6'].forEach((color, k) =>
    g.add(
      scatter(new THREE.CircleGeometry(0.005, 10), plain(color), 18, (j) => {
        const i = j * 5 + k,
          a = hash(i, 21) * TAU,
          r = 0.18 + hash(i, 22) * 0.36; // confetti, thrown by somebody
        return [
          [Math.cos(a) * r, 0.0015, Math.sin(a) * r],
          [-90 + hash(i, 24) * 16 - 8, 0, 0],
        ];
      }),
    ),
  );
  return Object.assign(g, { flames: c.flames });
}

/**
 * What was on the table each year. The candles come from timeline.js.
 * hats: [paper, stripe, x, z, fallen over?, turn]   cups: [paper, stripe, straw, x, z, turn]   gifts: [paper, ribbon, x, z, turn, size]
 */
// prettier-ignore
export const PARTY = {
  four: {
    icing: '#f0c93e', trim: '#fff6e2', wax: ['#2f7fd0', '#d8352c'],
    hats: [['#2f7fd0', '#f6e9c8', -0.27, -0.12, false, 0.4], ['#d8352c', '#f6e9c8', 0.33, -0.2, false, 1]],
    cups: [['#fbf7ee', '#d8352c', '#d8352c', 0.27, 0.12, 0.6]],
    gifts: [['#2a6fb5', '#f3d24a', -0.34, 0.16, 0.5, 1]],
  },
  five: {
    icing: '#5a2f1b', trim: '#f7e7c8', wax: ['#e8c02a', '#39a35a'],
    hats: [['#39a35a', '#f7e27a', 0.27, 0.08, true, 0.9]],
    cups: [['#fbf7ee', '#39a35a', '#39a35a', -0.26, 0.1, 2.4], ['#fbf7ee', '#39a35a', '#e8c02a', -0.32, -0.12, 1]],
    gifts: [['#c53a2c', '#f6efe0', 0.3, -0.26, -0.4, 1.1]],
  },
  six: {
    icing: '#f4f1ea', trim: '#4d9bd6', wax: ['#d8352c', '#2f7fd0'],
    hats: [['#e8792b', '#fff2d0', -0.3, 0.02, false, 0.3], ['#2f7fd0', '#ffe26a', 0.3, -0.1, true, 2.2]],
    cups: [['#fbf7ee', '#2f7fd0', '#d8352c', 0.24, 0.2, 1.2], ['#fbf7ee', '#2f7fd0', '#2f7fd0', -0.12, -0.3, 0.2]],
    gifts: [['#3a8f58', '#f3d24a', -0.26, -0.28, 0.2, 1]],
  },
  seven: {
    icing: '#e9849b', trim: '#fff4ea', wax: ['#8a4fc0', '#e8c02a'],
    hats: [['#8a4fc0', '#ffe26a', -0.3, 0.06, false, 0.9], ['#d9a72c', '#b5322a', 0.31, 0.0, true, 0.7]],
    cups: [['#fbf7ee', '#8a4fc0', '#e8c02a', 0.22, 0.2, 0.9], ['#fbf7ee', '#8a4fc0', '#d8352c', -0.2, 0.26, 2.2]],
    gifts: [['#2a6fb5', '#f3d24a', -0.32, -0.24, 0.5, 1.1], ['#c53a2c', '#f6efe0', 0.34, -0.26, -0.2, 0.9]],
  },
};

/** Table, chairs, wall, curtains and window. `mirrored` things are added by the film, because they change every year. */
export function room() {
  const g = new THREE.Group(),
    cloth = printed(checks(), 0.9);
  const top = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.012, 96), cloth, { pos: [0, -0.006, 0] });
  g.add(top);
  const wood = plain('#5a2f17', 0.35);
  for (const [x, turn] of [
    [-0.42, 0.25],
    [0.46, -0.3],
  ]) {
    // two chairs, pushed back
    const chair = new THREE.Group();
    for (const y of [0.05, 0.16, 0.27]) chair.add(mesh(box(0.36, 0.05, 0.018, 0.006), wood, { pos: [0, y, 0] }));
    for (const s of [-1, 1]) chair.add(mesh(box(0.03, 0.75, 0.026, 0.01), wood, { pos: [s * 0.185, 0, 0] }));
    chair.position.set(x, 0, -0.68);
    chair.rotation.y = turn;
    g.add(chair);
  }
  const paper = canvasTexture(1024, 1024, (x) => {
    // wallpaper: sprigs on a stripe
    x.fillStyle = '#c9b68c';
    x.fillRect(0, 0, 1024, 1024);
    x.fillStyle = 'rgba(160,128,78,.35)';
    for (let i = 0; i < 8; i++) x.fillRect(i * 128, 0, 58, 1024);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        x.fillStyle = '#8e4a3a';
        x.beginPath();
        x.arc(i * 128 + 92, j * 128 + 40 + (i % 2) * 64, 9, 0, TAU);
        x.fill();
        x.fillStyle = '#5d6b3d';
        x.fillRect(i * 128 + 90, j * 128 + 50 + (i % 2) * 64, 4, 26);
      }
  });
  const wall = printed(paper, 0.95);
  const W = 0.47,
    B = -0.02,
    T = 1.12; // half the width of the window, its sill and its top
  for (const s of [-1, 1])
    g.add(mesh(new THREE.PlaneGeometry(1.2, 2.6), wall, { pos: [s * (W + 0.6), 0.5, PANE - 0.02], cast: false }));
  g.add(
    mesh(new THREE.PlaneGeometry(W * 2, 0.8), wall, { pos: [0, B - 0.4, PANE - 0.02] }),
    mesh(new THREE.PlaneGeometry(W * 2, 0.8), wall, { pos: [0, T + 0.4, PANE - 0.02] }),
  );
  const paint = plain('#d9d2c0', 0.4);
  for (const s of [-1, 1]) g.add(mesh(box(0.05, T - B + 0.1, 0.05, 0.008), paint, { pos: [s * W, (T + B) / 2, PANE] }));
  g.add(
    mesh(box(W * 2 + 0.16, 0.04, 0.12, 0.01), paint, { pos: [0, B, PANE + 0.03] }),
    mesh(box(W * 2 + 0.1, 0.05, 0.05, 0.008), paint, { pos: [0, T, PANE] }),
  );
  g.add(
    mesh(box(0.02, T - B, 0.025, 0.004), paint, { pos: [-0.185, (T + B) / 2, PANE + 0.01] }),
    mesh(box(W * 2, 0.02, 0.025, 0.004), paint, { pos: [0, 0.735, PANE + 0.01] }),
  ); // glazing bars
  // glass keeps about half of what falls on it
  const pane = new THREE.MeshBasicMaterial({ color: '#03050a', transparent: true, opacity: 0.55, depthWrite: false });
  g.add(
    mesh(new THREE.PlaneGeometry(W * 2, T - B), pane, { pos: [0, (T + B) / 2, PANE], cast: false, receive: false }),
  );
  const net = plain('#b4552e', 0.95); // curtains, drawn aside
  for (const s of [-1, 1]) {
    const f = new THREE.PlaneGeometry(0.34, 1.5, 60, 1),
      p = f.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setZ(i, Math.sin(p.getX(i) * 95 + s) * 0.022 + noise(p.getX(i) * 20 + 9 * s) * 0.012);
    f.computeVertexNormals();
    const m = mesh(f, net, { pos: [s * 0.41, 0.62, PANE + 0.09] });
    m.material.side = THREE.DoubleSide;
    g.add(m);
  }
  g.traverse((m) => {
    m.castShadow = m.material === paint || m.material === wall; // what the rest would shade, a tape never shows
  });
  return g;
}
