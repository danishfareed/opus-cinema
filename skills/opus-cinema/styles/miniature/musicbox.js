// What the town stands on: a walnut drum, a comb and a pinned cylinder behind a window, and the key that is not a windmill.
import { THREE, lathe } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { rng } from 'opus';
import { Kit, at, frame, box, scatter } from './kit.js';

export const DEPTH = 1.16; // how far the box goes down below the grass
const RADIUS = 1.36;
const KEY = 50; // bearing of the key: from the street it stands at the end of the line
const RAD = Math.PI / 180;

/** pins: [degrees, tooth 0..1] of every note, so the cylinder really does carry the tune */
export function makeBox(parent, pins) {
  const kit = new Kit(),
    walnut = mat.wood({ seed: 9, dark: '#2b150b', light: '#b8703c', varnish: 0.6, rough: 0.45 });
  walnut.map.center.set(0.5, 0.5);
  walnut.map.rotation = Math.PI / 2;
  walnut.map.repeat.set(0.35, 2); // grain runs round the drum
  const brass = mat.metal('brass', { rough: 0.24, wear: 0.5 }),
    steel = mat.metal('gunmetal', { rough: 0.34 }),
    felt = mat.fabric('#3a1520', { scale: 8 }),
    dark = mat.plastic('#120c0a');
  const wall = (y0, y1, from, sweep, r = RADIUS) =>
    new THREE.CylinderGeometry(r, r, y1 - y0, 180, 1, true, from * RAD, sweep * RAD).translate(0, (y0 + y1) / 2, 0);
  const GAP = 24,
    lo = -0.9,
    hi = -0.26;
  kit
    .add(walnut, wall(hi, 0, 0, 360))
    .add(walnut, wall(-DEPTH, lo, 0, 360))
    .add(walnut, wall(lo, hi, GAP, 360 - 2 * GAP));
  const hoop = (r, y, tube) => new THREE.TorusGeometry(r, tube, 14, 220).rotateX(Math.PI / 2).translate(0, y, 0);
  kit.add(brass, hoop(RADIUS, -0.005, 0.022)).add(brass, hoop(RADIUS, -DEPTH + 0.015, 0.024));
  const trim = (y) =>
    new THREE.TorusGeometry(RADIUS, 0.012, 10, 80, 2 * GAP * RAD)
      .rotateX(Math.PI / 2)
      .rotateY((90 + GAP) * RAD - Math.PI)
      .translate(0, y, 0);
  for (const y of [lo, hi]) kit.add(brass, trim(y));
  for (const k of [-GAP, GAP])
    kit.add(brass, new THREE.CylinderGeometry(0.012, 0.012, hi - lo, 14), frame(at(RADIUS, k, (lo + hi) / 2)));
  kit.add(
    walnut,
    lathe(
      [
        [0, 0],
        [1.46, 0],
        [1.46, 0.05],
        [1.4, 0.085],
        [0, 0.085],
      ],
      { fillet: 0.014 },
    ).translate(0, -DEPTH - 0.07, 0),
  );
  // inside
  kit
    .add(felt, wall(lo, hi, 0, 360, 0.82))
    .add(felt, new THREE.RingGeometry(0.8, RADIUS - 0.01, 80).rotateX(-Math.PI / 2).translate(0, lo, 0))
    .add(dark, new THREE.RingGeometry(0.8, RADIUS - 0.01, 80).rotateX(Math.PI / 2).translate(0, hi, 0));
  for (const k of [-0.5, 0.5]) kit.add(brass, box(0.03, 0.4, 0.34), undefined, [k * 0.98, -0.69, 1.0]);
  const TEETH = 30,
    Z = 1.0,
    Y = -0.52,
    R = 0.19;
  kit.add(steel, box(0.9, 0.035, 0.09), undefined, [0, Y - 0.13, Z + 0.29]);
  for (let i = 0; i < TEETH; i++)
    kit.add(
      steel,
      box(0.019, 0.008, 0.12, 0.002),
      undefined,
      [(i / (TEETH - 1) - 0.5) * 0.86, Y - 0.085, Z + 0.225],
      [14, 0, 0],
    );
  for (const x of [-0.36, 0, 0.36])
    kit.add(brass, new THREE.CylinderGeometry(0.02, 0.02, 0.014, 20), undefined, [x, Y - 0.107, Z + 0.3]);
  kit.glue(parent);

  const drum = new THREE.Group();
  drum.position.set(0, Y, Z);
  parent.add(drum);
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, 0.94, 90).rotateZ(Math.PI / 2),
    mat.metal('brass', { rough: 0.2, wear: 0.6 }),
  );
  body.castShadow = body.receiveShadow = true;
  drum.add(body);
  const r = rng(3),
    q = new THREE.Quaternion(),
    all = [...pins, ...[...Array(150)].map(() => [r() * 360, r()])]; // the rest belong to the other tunes
  scatter(
    new THREE.CylinderGeometry(0.0055, 0.0065, 0.03, 8),
    steel,
    all.length,
    (i) => {
      const a = all[i][0] * RAD,
        n = new THREE.Vector3(0, Math.sin(a), Math.cos(a));
      return new THREE.Matrix4().compose(
        n
          .clone()
          .multiplyScalar(R + 0.008)
          .setX((Math.round(all[i][1] * (TEETH - 1)) / (TEETH - 1) - 0.5) * 0.86),
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n),
        new THREE.Vector3(1, 1, 1),
      );
    },
    drum,
  );

  // the key, and the collar it goes into
  const key = new THREE.Group(),
    shaft = new THREE.Group();
  key.add(shaft);
  parent.add(key);
  key.position.set(...at(RADIUS, KEY, -0.22));
  key.rotation.y = KEY * RAD;
  const bow = new Kit(),
    ring = new THREE.TorusGeometry(0.27, 0.05, 20, 90).scale(1.15, 1, 0.62);
  bow
    .add(brass, new THREE.CylinderGeometry(0.05, 0.05, 0.4, 32).rotateX(Math.PI / 2), undefined, [0, 0, 0.18])
    .add(brass, box(0.2, 0.17, 0.07, 0.03), undefined, [0, 0, 0.36]);
  for (const k of [-0.37, 0.37]) bow.add(brass, ring, undefined, [k, 0, 0.36]);
  bow.glue(shaft);
  return {
    pose(degrees) {
      drum.rotation.x = -degrees * RAD;
      shaft.rotation.z = (degrees * 0.5 + 70) * RAD;
    },
  };
}
