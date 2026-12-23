// The town on the lid: terraces, houses, a church, a line that goes round and comes back.
import { THREE, lathe, canvasTexture } from 'opus/props.js';
import { mat, bump, maps } from 'opus/materials.js';
import { rng, hash, lerp } from 'opus';
import { Kit, at, frame, box, gable, fir, scatter, person } from './kit.js';

export const TRACK = 1.12; // radius of the line
export const HALT = -20; // bearing of the station
// the side of the hill, from the top out to the rim: [radius, height]
const HILL = [
  [0, 0.62],
  [0.2, 0.61],
  [0.25, 0.58],
  [0.31, 0.46],
  [0.46, 0.43],
  [0.5, 0.4],
  [0.57, 0.25],
  [0.74, 0.22],
  [0.79, 0.19],
  [0.88, 0.03],
  [0.98, 0.012],
  [1.36, 0.01],
];
const ground = (r) => {
  const i = Math.max(
    1,
    HILL.findIndex(([edge]) => edge >= r),
  );
  const [a, b] = [HILL[i - 1], HILL[i]];
  return lerp(a[1], b[1], (r - a[0]) / (b[0] - a[0]));
};

const paint = (color, seed = 1) => mat.paper(color, { seed });
export const paints = {
  walls: ['#d9c7a4', '#b9654a', '#8fa3a0', '#cfa35c', '#e6ddcb'].map(paint),
  roofs: ['#4a2f2a', '#3a4048', '#6d3a2c'].map((c, i) => mat.fabric(c, { seed: 4 + i, scale: 3, sheen: 0.1 })),
  timber: mat.paper('#3a2a20'),
  card: mat.paper('#c9b48c'),
  stone: mat.paper('#8d8a84'),
  brass: mat.metal('brass', { rough: 0.3 }),
  skin: mat.plastic('#d9a582'),
  green: mat.plastic('#1f5d46'),
  red: mat.plastic('#a3271f'),
  blue: mat.plastic('#2c3f6b'),
  dark: mat.plastic('#1b1a1c'),
  cream: mat.plastic('#efe3c4'),
};

/** Lit windows: one instanced sheet of paper-backed panes, each with its own brightness and its own bedtime. */
class Panes {
  list = [];
  add(where, pos, w, h, { turn = 0, warm = 1 } = {}) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)),
      new THREE.Vector3(w, h, 1),
    );
    this.list.push({ m: where.clone().multiply(local), warm });
  }
  build(parent) {
    const pane = canvasTexture(96, 128, (x, w, h) => {
      const g = x.createRadialGradient(w * 0.55, h * 0.35, 4, w / 2, h / 2, h * 0.75);
      g.addColorStop(0, '#fff0c4');
      g.addColorStop(0.45, '#ffb95e');
      g.addColorStop(1, '#b4541a');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(150,60,20,.45)';
      x.fillRect(0, 0, 17, h);
      x.fillRect(w - 17, 0, 17, h); // curtains
      x.fillStyle = '#1c120c';
      x.fillRect(w / 2 - 4, 0, 8, h);
      x.fillRect(0, h * 0.42, w, 8);
      x.lineWidth = 12;
      x.strokeStyle = '#1c120c';
      x.strokeRect(0, 0, w, h);
    });
    this.mesh = scatter(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: pane }),
      this.list.length,
      (i) => this.list[i].m,
      parent,
      { cast: false },
    );
    this.light(1, 0);
  }
  /** power 0..1 from the spring; night: seconds since the town began to go to bed */
  light(power, night) {
    const c = new THREE.Color();
    this.list.forEach(({ warm }, i) => {
      const asleep = night > 0.62 * hash(i, 9) || hash(i, 4) < 0.16,
        v = asleep ? 0.012 : warm * power * lerp(1.5, 3.4, hash(i, 2));
      this.mesh.setColorAt(i, c.setRGB(v, v * lerp(0.72, 0.95, hash(i, 3)), v * lerp(0.5, 0.85, hash(i, 5))));
    });
    this.mesh.instanceColor.needsUpdate = true;
  }
}

function house(kit, panes, where, r, { w, h, d, chimney = true }) {
  const wall = r.pick(paints.walls),
    roof = r.pick(paints.roofs),
    rise = w * r.range(0.42, 0.62),
    slope = Math.hypot(w / 2, rise),
    tilt = (Math.atan2(rise, w / 2) * 180) / Math.PI;
  kit
    .add(wall, box(w, h + 0.1, d), where, [0, h / 2 - 0.05, 0])
    .add(wall, gable(w * 0.985, rise, d * 0.985), where, [0, h, 0]);
  for (const k of [-1, 1])
    kit.add(
      roof,
      box(slope + 0.028, 0.012, d + 0.036),
      where,
      [k * (w / 4 + 0.006), h + rise / 2 + 0.002, 0],
      [0, 0, -k * tilt],
    );
  kit.add(paints.timber, box(w + 0.01, 0.012, d + 0.01), where, [0, h * 0.02, 0]);
  if (chimney) kit.add(paints.stone, box(0.032, 0.09, 0.032), where, [w * 0.24, h + rise * 0.82, d * 0.12]);
  const floors = h > 0.2 ? 2 : 1,
    across = w > 0.19 ? 3 : 2;
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < across; i++) {
      // the ground floor keeps a gap for the door
      if (!f && i === 1) {
        kit.add(paints.timber, box(0.034, 0.066, 0.008), where, [across === 3 ? 0 : w / 4, 0.033, d / 2 + 0.002]);
        continue;
      }
      panes.add(
        where,
        [(i - (across - 1) / 2) * (w / across), h * (floors === 2 ? 0.28 + 0.46 * f : 0.5), d / 2 + 0.0025],
        0.034,
        0.046,
      );
    }
  panes.add(where, [0, h + rise * 0.3, d / 2 + 0.0005], 0.024, 0.03);
  for (const k of [-1, 1])
    panes.add(where, [k * (w / 2 + 0.0025), h * 0.62, 0], 0.03, 0.042, { turn: (k * Math.PI) / 2 });
}

export function makeTown(parent) {
  const kit = new Kit(),
    panes = new Panes(),
    r = rng(12);
  const flock = new THREE.MeshPhysicalMaterial({
    color: '#46583a',
    roughness: 1,
    normalMap: bump(maps.grain(5), { strength: 2.2, repeat: [22, 6] }),
  });
  const hill = new THREE.Mesh(lathe(HILL.map(([a, b]) => [a, b]).reverse(), { fillet: 0.03 }), flock);
  hill.receiveShadow = hill.castShadow = true;
  parent.add(hill);

  // three streets of houses, facing out, none of them quite straight. The gap at the front belongs to the station
  for (const [radius, n, off] of [
    [0.84, 15, 8],
    [0.62, 10, 20],
    [0.38, 6, 50],
  ])
    for (let i = 0; i < n; i++) {
      const bearing = off + (i * 360) / n + r.range(-4, 4);
      if (radius > 0.8 && Math.abs(bearing - 360 - HALT) < 20) continue;
      const w = r.range(0.16, 0.23),
        h = r.range(0.15, 0.27),
        y = ground(radius + 0.06);
      house(kit, panes, frame(at(radius, bearing, y), bearing + r.range(-9, 9)), r, { w, h, d: r.range(0.13, 0.17) });
    }
  // church: the one thing taller than the trees
  const church = frame([0.02, 0.6, -0.02], 24);
  house(kit, panes, church, rng(5), { w: 0.2, h: 0.16, d: 0.3, chimney: false });
  kit
    .add(paints.walls[4], box(0.13, 0.5, 0.13), church, [0, 0.22, 0.2])
    .add(paints.roofs[1], new THREE.ConeGeometry(0.108, 0.34, 4).rotateY(Math.PI / 4), church, [0, 0.64, 0.2]);
  kit.add(paints.brass, new THREE.SphereGeometry(0.012, 16, 12), church, [0, 0.815, 0.2]);
  for (const t of [0, 90, 270]) {
    const m = church.clone().multiply(frame([0, 0, 0.2], t));
    panes.add(m, [0, 0.4, 0.0665], 0.07, 0.07, { warm: 1.2 });
    panes.add(m, [0, 0.2, 0.0665], 0.028, 0.07);
  }

  line(kit, parent, r);
  const halt = station(kit, panes, parent);
  plant(parent, r);
  kit.glue(parent);
  panes.build(parent);
  return { panes, halt };
}

/** Track: cork ballast, stained sleepers, two brass-topped rails. */
function line(kit, parent, r) {
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  const cork = new THREE.IcosahedronGeometry(0.0085, 0);
  scatter(
    cork,
    new THREE.MeshPhysicalMaterial({ color: '#8a7864', roughness: 1 }),
    5200,
    () => {
      const a = r() * 360,
        d = TRACK + (r() + r() - 1) * 0.105,
        s = r.range(0.5, 1.3);
      return m.compose(
        new THREE.Vector3(...at(d, a, 0.012 + 0.012 * (1 - Math.abs(d - TRACK) / 0.105))),
        q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)),
        new THREE.Vector3(s, s, s),
      );
    },
    parent,
    { cast: false }, // five thousand crumbs whose shadows nobody would miss
  );
  for (let a = 0; a < 360; a += 2.4)
    kit.add(paints.timber, box(0.022, 0.012, 0.155), frame(at(TRACK, a, 0.026), a), [0, 0, 0], [0, r.range(-2, 2), 0]);
  const rail = (d) =>
    new THREE.LatheGeometry(
      [
        [d - 0.005, 0.03],
        [d - 0.005, 0.046],
        [d + 0.005, 0.046],
        [d + 0.005, 0.03],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      220,
    );
  for (const k of [-0.044, 0.044]) kit.add(mat.metal('steel', { rough: 0.25 }), rail(TRACK + k));
}

/** The halt, inside the curve: platform, shelter, name board, one lamp, two people. */
function station(kit, panes, parent) {
  const on = (bearing, r = 0.9, y = 0.05) => frame(at(r, bearing, y), bearing),
    P = paints;
  for (let a = HALT - 24; a <= HALT + 12; a += 1.5)
    kit.add(P.card, box(0.0255, 0.05, 0.16, 0.002), frame(at(0.945, a, 0.028), a));
  const hut = on(HALT - 17.5, 0.87);
  kit
    .add(P.red, box(0.17, 0.16, 0.09), hut, [0, 0.08, 0])
    .add(P.roofs[1], box(0.21, 0.014, 0.17), hut, [0, 0.168, 0.02], [7, 0, 0]);
  for (const x of [-0.05, 0.05]) {
    panes.add(hut, [x, 0.09, 0.0475], 0.042, 0.056, { warm: 1.1 });
    kit.add(P.cream, box(0.006, 0.15, 0.006), hut, [x * 1.8, 0.075, 0.095]);
  }
  // the name board: printed, trimmed with a knife, glued to two pins
  const board = canvasTexture(1024, 256, (x, w, h) => {
    x.fillStyle = '#f0e6cd';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#16305c';
    x.fillRect(18, 18, w - 36, h - 36);
    x.fillStyle = '#f4ecd8';
    x.font = '700 150px "Josefin Sans"';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.letterSpacing = '26px';
    x.fillText('UNWIND', w / 2 + 13, h / 2 + 12);
  });
  const sign = on(HALT - 2.5, 0.885);
  for (const x of [-0.1, 0.1]) kit.add(P.cream, box(0.008, 0.21, 0.008), sign, [x, 0.105, 0]);
  kit.add(P.cream, box(0.252, 0.068, 0.008, 0.002), sign, [0, 0.175, 0.006]);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.244, 0.061),
    new THREE.MeshPhysicalMaterial({ map: board, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  );
  face.applyMatrix4(sign.clone().multiply(new THREE.Matrix4().setPosition(0, 0.175, 0.0106)));
  face.receiveShadow = true;
  parent.add(face);
  // a grain-of-wheat bulb on a bent wire
  const lamp = on(HALT + 6.5, 0.9),
    wire = new THREE.CatmullRomCurve3(
      [
        [0, 0, 0],
        [0, 0.2, 0],
        [0, 0.265, 0.004],
        [0, 0.29, 0.03],
        [0, 0.285, 0.06],
      ].map((p) => new THREE.Vector3(...p)),
    );
  kit
    .add(P.dark, new THREE.TubeGeometry(wire, 40, 0.0035, 10), lamp)
    .add(P.dark, new THREE.ConeGeometry(0.026, 0.016, 28, 1, true), lamp, [0, 0.284, 0.06]);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.0085, 20, 14),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 11.5, 6.5) }),
  );
  bulb.position.set(0, 0.272, 0.06).applyMatrix4(lamp);
  parent.add(bulb);
  const stand = (bearing, d, turn) => frame(at(d, bearing, 0.053), bearing + turn);
  const maker = { skin: P.skin, base: P.dark };
  person(kit, stand(HALT + 1, 0.985, 40), P.green, maker);
  person(kit, stand(HALT - 9, 0.96, -30), P.blue, { ...maker, height: 0.08, hat: P.red });
  const bag = stand(HALT - 0.6, 0.985, 12);
  kit.add(P.red, box(0.026, 0.02, 0.01), bag, [0, 0.01, 0]).add(P.brass, box(0.008, 0.003, 0.004), bag, [0, 0.0215, 0]);
  return {
    light: bulb.position
      .clone()
      .add(new THREE.Vector3(0, -0.012, 0))
      .toArray(),
  };
}

/** Firs on every slope the houses left free, and static grass between them. */
function plant(parent, r) {
  const green = new THREE.MeshPhysicalMaterial({
    color: '#3f6b54',
    roughness: 1,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const spots = [];
  for (let i = 0; i < 74; i++) {
    const d = r.pick([0.27, 0.51, 0.73, 0.745, 0.93, 1.29, 1.3]);
    spots.push([d + r.range(-0.015, 0.015), r() * 360, r.range(0.45, 1.05) * (d > 1.2 ? 0.55 : 1)]);
  }
  const clear = spots.filter(([d, a]) => d < 0.8 || Math.abs(((a - HALT + 540) % 360) - 180) > 30);
  for (const kind of [0, 1, 2]) {
    const mine = clear.filter((_, i) => i % 3 === kind);
    scatter(
      fir({ seed: 3 + kind, bristles: 1700 }),
      green,
      mine.length,
      (i) => {
        const [d, a, s] = mine[i];
        return frame(at(d, a, ground(d) - 0.03), a * 7, s);
      },
      parent,
    );
  }
  const blade = new THREE.ConeGeometry(0.0016, 0.024, 3, 1, true).translate(0, 0.012, 0),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  scatter(
    blade,
    new THREE.MeshPhysicalMaterial({ color: '#6b7f4a', roughness: 1 }),
    16000,
    () => {
      const outer = r() < 0.55,
        d = outer ? r.range(1.215, 1.34) : r.range(0.28, 0.93),
        s = r.range(0.6, 1.25);
      return m.compose(
        new THREE.Vector3(...at(d, r() * 360, ground(d))),
        q.setFromEuler(e.set(r.range(-0.4, 0.4), 0, r.range(-0.4, 0.4))),
        new THREE.Vector3(1, s, 1),
      );
    },
    parent,
    { cast: false },
  );
}
