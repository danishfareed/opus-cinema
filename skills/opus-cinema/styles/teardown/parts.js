// The Dunnock P4, an invented pocket radio, one function per part. Ten times life size: 1 unit is 10 cm.
// Every part is built round the middle of its own underside, so moving it is one number.
import { THREE, canvasTexture, lathe } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { Pile, box, post, roundRect, sheet, disc, print } from './kit.js';

export const BODY = { w: 0.86, l: 1.06, r: 0.13 };
export const CORNERS = [
  [-0.355, 0.455],
  [0.355, 0.455],
  [0.355, -0.455],
  [-0.355, -0.455],
]; // where the screws go (x, z)
/** Outline of each part seen from above, for the hairlines to point at: [x, z, half width, half length, height, round?] */
export const OUTLINES = {
  shell: [0, 0, 0.42, 0.52, 0.06],
  board: [0, 0, 0.37, 0.47, 0.008],
  battery: [0, 0.2, 0.275, 0.14, 0.07],
  speaker: [0, 0.2, 0.31, 0.31, 0.153],
  dial: [0.17, -0.265, 0.268, 0.268, 0.015, true],
};
const DIAL = { x: 0.17, z: -0.265, r: 0.272 };
const FONT = '"Familjen Grotesk"',
  INK = '#26282b',
  RED = '#e4502e';

const aluminium = () => mat.metal('aluminium', { rough: 0.36, wear: 0.25, brushed: true, seed: 4 });
const steel = mat.metal('steel', { rough: 0.3 });
const sage = mat.plastic('#a9c7ae', { rough: 0.42 });

/** A machine screw with a real slot and a real thread: the thread is what lets you see it turn. */
export function makeScrew() {
  const pile = new Pile(),
    brass = mat.metal('brass', { rough: 0.2, wear: 0.35 });
  const R = 0.036,
    slot = 0.0055;
  for (const k of [1, -1]) {
    // two half moons with a gap between them
    const a = Math.asin(slot / R),
      half = new THREE.Shape();
    half.absarc(0, 0, R, a, Math.PI - a, false);
    pile.add(brass, sheet(half, 0.016, { bevel: 0.0025, steps: 3, curve: 40 }), [0, 0, 0], [0, k > 0 ? 0 : 180, 0]);
  }
  pile.add(brass, post(R * 0.99, 0.006, 60)).add(brass, post(0.017, 0.02, 40, R * 0.99).translate(0, -0.02, 0));
  const LENGTH = 0.15,
    thread = new THREE.CylinderGeometry(1, 1, LENGTH, 48, 130, true),
    p = thread.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)),
      y = p.getY(i),
      taper = Math.min(1, (y + LENGTH / 2) / 0.02 + 0.25);
    const crest = Math.abs(((((y / PITCH - a / (2 * Math.PI)) % 1) + 1) % 1) * 2 - 1),
      rad = (0.0135 + 0.0065 * crest) * taper;
    p.setXYZ(i, Math.sin(a) * rad, y, Math.cos(a) * rad);
  }
  thread.computeVertexNormals();
  pile.add(brass, thread, [0, -0.018 - LENGTH / 2, 0]);
  return pile.glue();
}
export const PITCH = 0.014; // how far one turn lifts the screw

/** Front: one sheet of brushed aluminium. Holes in the order a sunflower would choose. */
export function makeShell() {
  const pile = new Pile(),
    metal = aluminium(),
    face = roundRect(BODY.w, BODY.l, BODY.r);
  for (const [x, z] of CORNERS) face.holes.push(disc(x, -z, 0.037));
  for (let i = 0; i < 260; i++) {
    const d = 0.0192 * Math.sqrt(i + 0.6),
      a = i * 2.399963;
    face.holes.push(disc(d * Math.cos(a), -0.2 + d * Math.sin(a), 0.0088 + 0.002 * (d / 0.31)));
  }
  const slot = new THREE.Path(),
    from = -0.12,
    to = Math.PI + 0.12; // the dial shows through an arch
  slot.absarc(DIAL.x, -DIAL.z, 0.232, from, to, false);
  slot.absarc(DIAL.x - 0.187 * Math.cos(0.12), -DIAL.z - 0.187 * Math.sin(0.12), 0.045, to, to + Math.PI, false);
  slot.absarc(DIAL.x, -DIAL.z, 0.142, to, from, true);
  slot.absarc(
    DIAL.x + 0.187 * Math.cos(0.12),
    -DIAL.z - 0.187 * Math.sin(0.12),
    0.045,
    Math.PI + from,
    from + Math.PI * 2,
    false,
  );
  face.holes.push(slot);
  pile.add(metal, sheet(face, 0.024, { bevel: 0.0014, steps: 2, curve: 14 }), [0, 0.1, 0]);
  const rim = roundRect(BODY.w, BODY.l, BODY.r);
  rim.holes.push(roundRect(BODY.w - 0.036, BODY.l - 0.036, BODY.r - 0.018, THREE.Path));
  pile.add(metal, sheet(rim, 0.106, { bevel: 0.002 }));
  pile.add(mat.gloss(RED), box(0.008, 0.004, 0.1, 0.0015), [DIAL.x, 0.115, DIAL.z - 0.187]); // the pointer, fixed: the dial does the moving
  pile.add(mat.fabric('#0c0d0e', { scale: 5, sheen: 0 }), post(0.32, 0.003, 80), [0, 0.094, 0.2]); // cloth behind the holes
  const shell = pile.glue();
  const name = print(
    0.34,
    0.11,
    canvasTexture(1360, 440, (x) => {
      x.fillStyle = INK;
      x.font = `600 190px ${FONT}`;
      x.letterSpacing = '-4px';
      x.fillText('Dunnock', 20, 190);
      x.font = `500 74px ${FONT}`;
      x.letterSpacing = '2px';
      x.fillText('P4 pocket receiver', 28, 320);
    }),
  );
  name.position.set(-0.2, 0.1246, -0.33);
  shell.add(name);
  return shell;
}

/** The tuning wheel: a printed disc that lights from behind, with a milled edge that pokes out of the case. */
export function makeDial() {
  const pile = new Pile(),
    wheel = new THREE.Shape(),
    teeth = 132;
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2,
      d = DIAL.r - (i % 2 ? 0.007 : 0);
    if (i) wheel.lineTo(d * Math.cos(a), d * Math.sin(a));
    else wheel.moveTo(d, 0);
  }
  pile.add(mat.plastic('#f4efe2', { rough: 0.4 }), sheet(wheel, 0.03, { bevel: 0.003 }));
  pile
    .add(steel, post(0.05, 0.012, 48), [0, 0.03, 0])
    .add(steel, post(0.018, 0.085, 32), [0, -0.05, 0])
    .add(mat.metal('brass'), post(0.03, 0.03, 40), [0, -0.03, 0]);
  const wheelGroup = pile.glue();
  const scale = (ink, rim, hub) =>
    canvasTexture(1600, 1600, (x, w) => {
      const c = w / 2,
        ring = (k) => (k * c) / DIAL.r,
        paper = x.createRadialGradient(c, c, ring(0.13), c, c, ring(0.24));
      paper.addColorStop(0, hub);
      paper.addColorStop(1, rim);
      x.fillStyle = paper;
      x.fillRect(0, 0, w, w);
      x.translate(c, c);
      x.fillStyle = ink;
      x.textAlign = 'center';
      x.font = `600 118px ${FONT}`;
      for (let i = 0; i < 120; i++) {
        // a full circle of stations, so there is something to read wherever it stops
        x.save();
        x.rotate((i / 120) * Math.PI * 2);
        const long = i % 10 === 0,
          mid = i % 5 === 0;
        x.fillRect(-(long ? 5 : 3), -ring(0.226), long ? 10 : 6, ring(long ? 0.034 : mid ? 0.026 : 0.017));
        if (long) x.fillText(String(86 + (i / 10) * 2), 0, -ring(0.152));
        x.restore();
      }
    });
  const lit = new THREE.MeshPhysicalMaterial({
    map: scale(INK, '#fbf6e8', '#fbf6e8'),
    emissiveMap: scale('#000', '#ff6a0a', '#ffb648'),
    emissive: '#fff',
    emissiveIntensity: 0,
    roughness: 0.5,
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(DIAL.r - 0.012, 120).rotateX(-Math.PI / 2), lit);
  face.position.y = 0.0306;
  face.receiveShadow = true;
  wheelGroup.add(face);
  const dial = new THREE.Group();
  dial.add(wheelGroup);
  wheelGroup.position.set(DIAL.x, 0, DIAL.z);
  dial.userData = {
    turn: (degrees) => {
      wheelGroup.rotation.y = (degrees * Math.PI) / 180;
    },
    light: (k) => {
      lit.emissiveIntensity = 0.62 * k;
      lit.color.setScalar(1 - 0.88 * k);
    },
  };
  return dial;
}

/** Loudspeaker, face up: a steel basket, a paper cone, and a dust cap in the only colour it was allowed. */
export function makeSpeaker() {
  const fixed = new Pile(),
    moving = new Pile(),
    R = 0.3;
  const magnet = lathe(
    [
      [0, 0],
      [0.13, 0],
      [0.13, 0.045],
      [0.1, 0.05],
      [0.1, 0.062],
      [0, 0.062],
    ],
    { fillet: 0.005, segments: 90 },
  );
  fixed.add(mat.metal('gunmetal', { rough: 0.4 }), magnet).add(steel, post(0.085, 0.03, 60), [0, 0.06, 0]);
  const frame = roundRect(R * 2 + 0.05, R * 2 + 0.05, 0.16);
  frame.holes.push(disc(0, 0, R - 0.012));
  for (const x of [-1, 1]) for (const y of [-1, 1]) frame.holes.push(disc(x * 0.258, y * 0.258, 0.016));
  fixed.add(steel, sheet(frame, 0.014, { bevel: 0.003, curve: 60 }), [0, 0.146, 0]);
  for (let i = 0; i < 6; i++) {
    // legs from the magnet up to the ring
    const a = i * 60 + 30,
      c = Math.cos(a / 57.3),
      s = Math.sin(a / 57.3);
    fixed.add(steel, box(0.225, 0.008, 0.05, 0.003), [0.195 * c, 0.108, -0.195 * s], [0, a, 24]);
  }
  const paper = mat.paper('#e9dfc8'),
    edge = mat.rubber('#2c2d30');
  const cone = lathe(
    [
      [0.07, 0.085],
      [0.15, 0.122],
      [0.21, 0.139],
      [0.262, 0.147],
    ],
    { fillet: 0.03, segments: 140 },
  );
  paper.side = edge.side = THREE.DoubleSide;
  moving
    .add(paper, cone)
    .add(
      mat.gloss(RED),
      new THREE.SphereGeometry(0.085, 60, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1),
      [0, 0.087, 0],
    );
  for (const d of [0.12, 0.155, 0.19])
    moving.add(paper, new THREE.TorusGeometry(d, 0.0022, 8, 120).rotateX(Math.PI / 2), [
      0,
      0.108 + (d - 0.12) * 0.38,
      0,
    ]); // pressed ribs
  fixed.add(edge, new THREE.TorusGeometry(0.276, 0.0145, 14, 140).rotateX(Math.PI / 2).scale(1, 0.8, 1), [0, 0.151, 0]);
  const group = fixed.glue(),
    voice = moving.glue();
  group.add(voice);
  group.children.forEach((m) => m.position.setZ(0.2)); // it sits below the dial
  group.userData = {
    speak: (y) => {
      voice.position.y = y;
    },
  };
  return group;
}

/** Battery: a block with an opinion printed on it. */
export function makeBattery() {
  const pile = new Pile(),
    W = 0.56,
    L = 0.29,
    H = 0.15;
  pile
    .add(mat.gloss(RED), box(W, H, L, 0.02), [0, H / 2, 0])
    .add(steel, box(0.03, H * 0.96, L * 0.96, 0.012), [W / 2, H / 2, 0]);
  pile
    .add(steel, post(0.034, 0.022, 40), [W / 2 + 0.014, H / 2, -0.07], [0, 0, -90])
    .add(steel, post(0.026, 0.026, 6), [W / 2 + 0.014, H / 2, 0.07], [0, 0, -90]);
  const battery = pile.glue();
  const label = print(
    W * 0.86,
    L * 0.8,
    canvasTexture(1440, 700, (x, w, h) => {
      x.fillStyle = '#fff3e2';
      x.font = `700 330px ${FONT}`;
      x.letterSpacing = '-14px';
      x.fillText('9 V', 40, 330);
      x.font = `500 104px ${FONT}`;
      x.letterSpacing = '0px';
      x.fillText('Good for one long', 48, 520);
      x.fillText('summer.', 48, 636);
      x.font = `700 300px ${FONT}`;
      x.fillText('+', w - 230, 300);
      x.fillText('−', w - 230, h - 90);
    }),
  );
  label.position.y = H + 0.0008;
  battery.add(label);
  battery.position.set(0, 0, 0.2);
  const holder = new THREE.Group();
  holder.add(battery);
  return holder;
}

/** Back: a moulded tray with ribs, four threaded posts and a bay for the battery. */
export function makeTray() {
  const pile = new Pile(),
    wall = roundRect(BODY.w - 0.004, BODY.l - 0.004, BODY.r);
  wall.holes.push(roundRect(BODY.w - 0.05, BODY.l - 0.05, BODY.r - 0.023, THREE.Path));
  pile
    .add(sage, sheet(roundRect(BODY.w - 0.004, BODY.l - 0.004, BODY.r), 0.024, { bevel: 0.008, steps: 4 }))
    .add(sage, sheet(wall, 0.17, { bevel: 0.004 }), [0, 0.01, 0]);
  for (const [x, z] of CORNERS) {
    const tube = new THREE.Shape().absarc(0, 0, 0.036, 0, Math.PI * 2);
    tube.holes.push(disc(0, 0, 0.018));
    pile
      .add(sage, sheet(tube, 0.13, { bevel: 0.003 }), [x, 0.02, z])
      .add(mat.metal('brass'), new THREE.CylinderGeometry(0.02, 0.02, 0.012, 32, 1, true), [x, 0.144, z]);
  }
  for (const z of [0.03, 0.37]) pile.add(sage, box(0.6, 0.07, 0.014), [0, 0.05, z]);
  for (let i = 0; i < 7; i++) pile.add(sage, box(0.012, 0.03, 0.3), [-0.24 + i * 0.08, 0.03, -0.26]);
  for (const [x, z] of [
    [-0.3, 0.4],
    [0.3, 0.4],
    [0.3, -0.4],
    [-0.3, -0.4],
  ])
    pile.add(mat.rubber('#2c2d30'), post(0.045, 0.012), [x, -0.01, z]);
  return pile.glue();
}
