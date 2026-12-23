// The set: wall, table, a sign on one nail, and an alarm clock that will not see lunch.
import { THREE } from 'opus/props.js';
import { cues } from './timeline.js';
import { clayMaterial, sculpt, roll, slabOf } from './clay.js';

export const PIVOT = [0.02, 1.98, -0.56]; // the nail
const LETTERS = {
  M: [
    [-0.17, -0.17],
    [-0.165, 0],
    [-0.15, 0.165],
    [-0.13, 0.17],
    [-0.07, 0.04],
    [-0.01, -0.1],
    [0.01, -0.1],
    [0.07, 0.04],
    [0.13, 0.17],
    [0.15, 0.165],
    [0.165, 0],
    [0.17, -0.17],
  ],
  O: [...Array(10)].map((_, i) => [0.155 * Math.cos((i / 10) * 6.2832), 0.17 * Math.sin((i / 10) * 6.2832)]),
  N: [
    [-0.13, -0.17],
    [-0.13, 0],
    [-0.125, 0.165],
    [-0.105, 0.165],
    [0, 0],
    [0.105, -0.165],
    [0.125, -0.165],
    [0.13, 0],
    [0.13, 0.17],
  ],
};
export const LETTER_M = LETTERS.M.map(([x, y]) => [x, y, 0]);

export function makeSet(stage) {
  const wall = sculpt(
    new THREE.PlaneGeometry(9, 9, 90, 90),
    clayMaterial('#4aa9cf', { cell: 0.42, depth: 0.3, stain: '#5fb4d6' }),
    { lumps: 0.03, seed: 2 },
  );
  wall.position.set(0, 3.2, -0.78);
  wall.castShadow = false;
  const table = sculpt(
    new THREE.PlaneGeometry(9, 6, 90, 60),
    clayMaterial('#f7c795', { cell: 0.36, depth: 0.3, stain: '#eeb27c' }),
    { lumps: 0.012, seed: 6 },
  );
  table.rotation.x = -Math.PI / 2;
  table.position.set(0, 0, 2.1);
  const joint = roll(
    [
      [-4, 0.02, -0.74],
      [-1.2, 0.03, -0.72],
      [0.8, 0.02, -0.73],
      [4, 0.03, -0.72],
    ],
    0.055,
    clayMaterial('#f7c795', { cell: 0.2 }),
    { rings: 90 },
  );
  stage.add(wall, table, joint);

  // sign: the plank hangs from a nail near its lower edge, so it would rather be the other way up
  const sign = new THREE.Group(),
    cream = clayMaterial('#fff0cf', { cell: 0.24, depth: 0.34, stain: '#f3d9a6' }),
    ink = clayMaterial('#24398f', { cell: 0.14, depth: 0.36 });
  const plank = sculpt(slabOf(1.52, 0.56, 0.12, 0.055), cream, { lumps: 0.02, seed: 11 });
  plank.position.y = 0.19;
  sign.add(plank);
  const letters = Object.entries(LETTERS).map(([c, pts], i) => {
    const m = roll(
      pts.map(([x, y]) => [x, y, 0.004 * Math.sin(y * 9)]),
      0.042,
      ink,
      { closed: c === 'O', rings: 80, seed: 12 + i },
    );
    m.position.set((i - 1) * 0.46, 0.21, 0.09);
    m.scale.z = 0.8;
    sign.add(m);
    return m;
  });
  const nail = sculpt(new THREE.SphereGeometry(0.045, 24, 16), clayMaterial('#ffc21f', { cell: 0.1 }), {
    seed: 15,
    lumps: 0.004,
  });
  nail.position.set(0, 0, 0.09);
  sign.add(nail);
  sign.position.set(...PIVOT);
  stage.add(sign);

  // clock
  const clock = new THREE.Group(),
    yellow = clayMaterial('#ffc21f', { cell: 0.18, stain: '#f2a50f' }),
    dark = clayMaterial('#20120f', { cell: 0.1, gloss: 0.3 });
  const shell = sculpt(new THREE.SphereGeometry(0.27, 60, 40).scale(1, 1, 0.55), yellow, { seed: 21 });
  shell.position.y = 0.33;
  const dial = sculpt(new THREE.SphereGeometry(0.205, 48, 24).scale(1, 1, 0.16), cream, { seed: 22, lumps: 0.006 });
  dial.position.set(0, 0.33, 0.135);
  const hands = [
    [
      [0, 0.325, 0.172],
      [0, 0.25, 0.175],
    ],
    [
      [0, 0.325, 0.176],
      [0, 0.48, 0.172],
    ],
  ].map((p, i) =>
    roll([p[0], [p[0][0] + 0.003, (p[0][1] + p[1][1]) / 2, 0.175], p[1]], 0.014, dark, {
      rings: 16,
      sides: 10,
      seed: 23 + i,
    }),
  );
  const bells = [-1, 1].map((k) => {
    const b = sculpt(new THREE.SphereGeometry(0.105, 32, 18), yellow, { seed: 26 + k });
    b.position.set(k * 0.15, 0.6, 0);
    b.rotation.z = -k * 0.5;
    b.scale.set(1, 0.72, 1);
    return b;
  });
  const feet = [-1, 1].map((k) =>
    roll(
      [
        [k * 0.12, 0.14, 0],
        [k * 0.16, 0.07, 0.02],
        [k * 0.19, 0.03, 0.04],
      ],
      0.035,
      yellow,
      { rings: 16, sides: 12, seed: 28 + k },
    ),
  );
  clock.add(shell, dial, ...hands, ...bells, ...feet);
  clock.position.set(0.66, 0, 0.12);
  stage.add(clock);

  // lines of noise: two sets of dashes, swapped every drawing
  const noise = [0, 1].map((set) => {
    const g = new THREE.Group();
    [-62, -28, 0, 28, 62].forEach((deg, i) => {
      const a = (deg * Math.PI) / 180,
        r0 = 0.46 + 0.05 * set,
        r1 = r0 + ((i + set) % 2 ? 0.1 : 0.16),
        at = (r) => [r * Math.sin(a), 0.42 + r * Math.cos(a), 0];
      g.add(roll([at(r0), at((r0 + r1) / 2), at(r1)], 0.022, yellow, { rings: 14, sides: 10, seed: 60 + i }));
    });
    clock.add(g);
    return g;
  });

  // the peg that was holding everything up, the letter once it is loose, and what it leaves behind
  const peg = sculpt(new THREE.CapsuleGeometry(0.035, 0.09, 8, 20).rotateX(Math.PI / 2), nail.material, {
    seed: 70,
    lumps: 0.004,
  });
  stage.add(peg);
  const loose = roll(LETTER_M, 0.042, ink, { rings: 80, seed: 12 });
  stage.add(loose);
  const scars = [
    [-0.17, -0.14],
    [0, -0.09],
    [0.17, -0.14],
  ].map(([x, y], i) => {
    const b = sculpt(new THREE.SphereGeometry(0.036, 20, 12).scale(1, 1.3, 0.35), ink, { seed: 80 + i, lumps: 0.01 });
    b.position.set(x - 0.46, y + 0.21, 0.062);
    sign.add(b);
    return b;
  });

  const pose = ({ T, n, angle, flat, pull }) => {
    const ringing = T >= cues.ring && T < cues.slap,
      odd = n % 2,
      gone = T >= cues.pluck;
    sign.rotation.z = (angle * Math.PI) / 180;
    plank.pose(null, Math.floor(n / 3));
    nail.pose(null, 0);
    letters[0].visible = !gone;
    for (const b of scars) b.visible = gone;
    // the free end follows the hand, the stuck end stays, the middle stretches
    letters[0].set(
      LETTERS.M.map(([x, y]) => {
        const k = ((y + 0.17) / 0.34) ** 1.4 * pull;
        return [x * (1 - 0.35 * k) - 0.1 * k, y + 0.26 * k, 0.3 * k];
      }),
      n,
      () => 0.042 * (1 - 0.22 * pull),
    );
    shell.pose(null, ringing || flat ? n : 0);
    clock.scale.set(1 + 0.72 * flat, 1 - 0.8 * flat, 1 + 0.9 * flat);
    clock.rotation.z = ringing ? (odd ? 0.13 : -0.13) : flat ? -0.03 : 0;
    clock.position.y = ringing && odd ? 0.035 : 0;
    noise.forEach((g, i) => {
      g.visible = ringing && i === odd;
    });
    const fall = Math.max(0, T - cues.peg),
      hit = 0.42,
      after = fall - hit; // peg: drops, bounces once, rolls
    peg.position.set(
      0.6 + 0.35 * Math.max(0, Math.min(after, 0.5)),
      fall < hit ? 1.93 - 1.87 * (fall / hit) ** 2 : 0.06 + Math.max(0, 1.3 * after - 4.2 * after * after),
      fall ? -0.42 : -0.5,
    );
    peg.rotation.set(fall * 9, Math.min(fall, 0.9) * 2, 0);
  };
  return { pose, loose };
}
