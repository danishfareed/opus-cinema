// What was left lying on the workbench. A pencil says "this is small" faster than any camera move can.
import { THREE, mesh, lathe } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { Kit, frame, box, gable } from './kit.js';
import { DEPTH } from './musicbox.js';
import { paints } from './town.js';

const TOP = -DEPTH - 0.07; // the bench, below the foot of the box

export function makeBench(room) {
  const oak = mat.wood({ seed: 3, repeat: [5, 3], dark: '#1a0f0a', light: '#6a4226', varnish: 0.15, rough: 0.62 });
  room.add(mesh(new THREE.PlaneGeometry(30, 22), oak, { rot: [-90, 0, 0], pos: [0, TOP, -2] }));
  const kit = new Kit(),
    rod = (r0, r1, length, sides = 32) => new THREE.CylinderGeometry(r1, r0, length, sides).rotateZ(-Math.PI / 2);

  // a pencil, lying where the hand put it down
  const pencil = frame([-0.1, TOP + 0.036, 2.35], 17),
    lacquer = mat.gloss('#c98a1e'),
    cedar = mat.paper('#d8b083');
  kit.add(lacquer, rod(0.04, 0.04, 1.3, 6), pencil).add(cedar, rod(0.038, 0.011, 0.15), pencil, [0.725, 0, 0]);
  kit.add(paints.dark, rod(0.011, 0.001, 0.045), pencil, [0.82, 0, 0]);
  kit
    .add(paints.brass, rod(0.042, 0.042, 0.1), pencil, [-0.69, 0, 0])
    .add(paints.red, rod(0.038, 0.038, 0.09), pencil, [-0.78, 0, 0]);

  // one more house, still waiting for its paint and its windows
  const spare = frame([0.92, TOP, 1.95], -34);
  kit
    .add(paints.card, box(0.2, 0.2, 0.16), spare, [0, 0.1, 0])
    .add(paints.card, gable(0.197, 0.1, 0.157), spare, [0, 0.2, 0]);
  for (const x of [-0.055, 0.055]) kit.add(paints.dark, box(0.034, 0.046, 0.004, 0.001), spare, [x, 0.13, 0.08]);

  // the red of the roofs
  const tin = frame([-1.02, TOP, 1.72]);
  const wall = lathe(
    [
      [0, 0],
      [0.17, 0],
      [0.17, 0.19],
      [0.15, 0.2],
      [0.15, 0.16],
      [0, 0.16],
    ],
    { fillet: 0.006 },
  );
  kit
    .add(mat.metal('steel', { rough: 0.35 }), wall, tin)
    .add(mat.gloss('#8d231a'), new THREE.CircleGeometry(0.15, 48).rotateX(-Math.PI / 2), tin, [0, 0.168, 0]);
  kit.glue(room);
}
