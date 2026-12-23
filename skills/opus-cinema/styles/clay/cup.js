// The actor. One cup, two eyes, one arm (it is the handle), and a pose made of a few plain numbers.
import { THREE } from 'opus/props.js';
import { clamp, lerp, mix } from 'opus';
import { clayMaterial, sculpt, roll } from './clay.js';

export const COLOURS = { cup: '#ff6a35', lid: '#e2491f', coffee: '#4a2413', eye: '#fff6e6', dark: '#20120f' };

const PROFILE = [
  [0, 0],
  [0.2, 0],
  [0.31, 0.012],
  [0.36, 0.06],
  [0.405, 0.3],
  [0.435, 0.65],
  [0.452, 0.94],
  [0.44, 0.995],
  [0.415, 1.005],
  [0.392, 0.96],
  [0.375, 0.7],
  [0.34, 0.3],
  [0.2, 0.2],
  [0, 0.19],
];
export const HANDLE = [
  [0.4, 0.76, 0],
  [0.6, 0.84, 0.03],
  [0.76, 0.68, 0.05],
  [0.72, 0.4, 0.04],
  [0.56, 0.24, 0.02],
  [0.38, 0.27, 0],
];

const length = (pts) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(...p.map((v, a) => v - pts[i][a])), 0);

export function makeCup() {
  const g = new THREE.Group(),
    body = clayMaterial(COLOURS.cup, { cell: 0.2, stain: '#c63a1c' });
  const spline = new THREE.SplineCurve(PROFILE.map((p) => new THREE.Vector2(...p)));
  const cup = sculpt(new THREE.LatheGeometry(spline.getSpacedPoints(110), 120).rotateY(Math.PI), body, { seed: 3 });
  const coffee = sculpt(
    new THREE.SphereGeometry(0.385, 60, 24).scale(1, 0.16, 1).translate(0, 0.86, 0),
    clayMaterial(COLOURS.coffee, { cell: 0.16, gloss: 0.22, depth: 0.35 }),
    { seed: 8, boil: 0.006 },
  );
  const blob = sculpt(new THREE.SphereGeometry(0.09, 32, 20), coffee.material, { seed: 5, boil: 0.01 });
  const arm = roll(HANDLE, 0.07, body, { rings: 60, seed: 4 });
  g.add(cup, coffee, blob, arm);

  const white = clayMaterial(COLOURS.eye, { cell: 0.14, depth: 0.12, gloss: 0.2, ridge: 0.5 });
  const dark = clayMaterial(COLOURS.dark, { cell: 0.1, depth: 0.2, gloss: 0.22 }),
    skin = clayMaterial(COLOURS.lid, { cell: 0.15 });
  const eyes = [
    [-0.18, 0.168],
    [0.178, 0.152],
  ].map(([x, r], i) => {
    // never two identical eyes
    const e = new THREE.Group(),
      ball = sculpt(new THREE.SphereGeometry(r, 40, 28), white, { seed: 20 + i, lumps: 0.004 });
    const pupil = sculpt(new THREE.SphereGeometry(0.062, 28, 18), dark, { seed: 24 + i, lumps: 0.003 });
    const lid = new THREE.Group(),
      R = r * 1.09;
    lid.add(
      sculpt(new THREE.SphereGeometry(R, 44, 20, 0, Math.PI * 2, 0, Math.PI / 2), skin, { seed: 30 + i, lumps: 0.005 }),
    );
    const rim = [...Array(12)].map((_, k) => [R * Math.cos((k / 12) * 6.2832), 0, R * Math.sin((k / 12) * 6.2832)]);
    lid.add(roll(rim, 0.017, skin, { closed: true, rings: 48, sides: 10, seed: 33 + i }));
    const bag = roll(
      [
        [-r, -r * 0.55, r * 0.5],
        [0, -r * 1.02, r * 0.72],
        [r, -r * 0.55, r * 0.5],
      ],
      0.024,
      body,
      { rings: 24, sides: 12, seed: 36 + i },
    );
    const brow = roll(
      [
        [-0.12, 0, 0],
        [0, 0.025, 0.01],
        [0.12, 0, 0],
      ],
      0.033,
      clayMaterial('#7a2413', { cell: 0.12 }),
      { rings: 24, sides: 12, seed: 38 + i },
    );
    e.add(ball, pupil, lid, bag, brow);
    g.add(e);
    return { e, ball, pupil, lid, bag, brow, x, r };
  });
  const inside = clayMaterial(COLOURS.dark, { cell: 1.6, depth: 0.05, gloss: 0.4 }); // the mouth is a unit ball, scaled per pose
  const mouth = sculpt(new THREE.SphereGeometry(1, 36, 20), inside, { seed: 50, lumps: 0.03, boil: 0.01 });
  g.add(mouth);

  /** h: height of the body, 1 = upright (width follows, so the volume stays). sag: weight in the hips.
   *  lean, nod: bend sideways and forwards. lids: 0 open .. 1 shut. look: [x, y]. brows: [lift, tilt, lift, tilt].
   *  reach: 0 the arm is a handle .. 1 it follows `arm`. pin: size of the pupils. splash: height of the coffee drop. */
  const pose = (
    { h, sag, lean, nod, lids, look, brows, mouth: [mw, mh, my], reach, arm: path, pin, splash = 0 },
    drawing,
  ) => {
    const k = 1 / Math.sqrt(h);
    const bend = ([x, y, z]) => {
      const w = k * (1 + sag * (1 - clamp(y)) ** 2),
        X = x * w,
        Z = z * w,
        Y = y * h,
        a = lean * y,
        n = nod * y;
      return [
        X * Math.cos(a) + Y * Math.sin(a / 2),
        Y * Math.cos(a / 2) - X * Math.sin(a) - Z * Math.sin(n),
        Z * Math.cos(n) + Y * Math.sin(n / 2),
      ];
    };
    cup.pose(bend, drawing);
    coffee.pose(bend, drawing);
    blob.visible = splash > 0;
    blob.position.set(...bend([0.08, 0.85, 0.1]));
    blob.position.y += splash;
    blob.scale.set(0.9, 1.25, 0.9);
    const pts = HANDLE.map((p, i) => mix(bend(p), path[i], reach)),
      thin = Math.sqrt(1.35 / Math.max(1.35, length(pts))); // longer is thinner
    arm.set(pts, drawing, (q) => 0.07 * thin + 0.05 * reach * clamp((q - 0.82) / 0.1));
    for (const [i, { e, ball, pupil, lid, bag, brow, x, r }] of eyes.entries()) {
      const turn = new THREE.Euler(nod * 0.6, x * 1.1, -lean * 0.62);
      e.position.set(...bend([x, 0.66, 0.35]));
      e.rotation.copy(turn);
      ball.pose(null, drawing);
      const [lx, ly] = [look[0] * 0.75 - x * 0.5, look[1] * 0.75];
      pupil.position.set(
        Math.sin(lx) * Math.cos(ly) * r * 0.9,
        Math.sin(ly) * r * 0.9,
        Math.cos(lx) * Math.cos(ly) * r * 0.9,
      );
      pupil.rotation.set(-ly, lx, 0, 'YXZ');
      pupil.scale.set(pin, pin, 0.42);
      pupil.pose(null, drawing);
      lid.rotation.x = (lerp(-38, 84, lids[i]) * Math.PI) / 180;
      lid.children.forEach((c) => c.pose?.(null, drawing));
      const lift = brows[i * 2],
        tilt = brows[i * 2 + 1];
      brow.position.set(0, r * 1.18 + 0.03 + lift, r * 0.72);
      brow.rotation.z = tilt;
    }
    mouth.position.set(...bend([0.01, 0.26 + my, 0.395]));
    mouth.rotation.set(nod * 0.4 - 0.08, 0, -lean * 0.4);
    mouth.scale.set(mw, mh, 0.035);
    mouth.pose(null, drawing);
    return bend;
  };
  return { group: g, pose };
}
