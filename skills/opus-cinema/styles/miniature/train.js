// The last train: a tank engine, two coaches, cotton for smoke. It is built around bearing 0 and turned as one piece.
import { THREE, lathe, canvasTexture } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { rng } from 'opus';
import { Kit, at, frame, box } from './kit.js';
import { TRACK, paints as P } from './town.js';

const WHEEL = 0.024,
  RAIL = 0.046,
  COACHES = [16.5, 32]; // degrees behind the engine

export function makeTrain(parent) {
  const g = new THREE.Group(),
    kit = new Kit(),
    wheels = [],
    rods = [];
  parent.add(g);
  const brass = P.brass,
    steel = mat.metal('steel', { rough: 0.3 }),
    shell = mat.gloss('#7d1f1c'),
    black = mat.gloss('#17181b'),
    cream = mat.gloss('#ead9b4'),
    roof = mat.plastic('#33363b');
  const tyre = new THREE.CylinderGeometry(WHEEL, WHEEL, 0.007, 36).rotateX(Math.PI / 2),
    hub = new THREE.CylinderGeometry(0.004, 0.004, 0.012, 12).rotateX(Math.PI / 2);
  const axle = (where, x) => {
    for (const k of [-1, 1]) {
      const w = new THREE.Group();
      w.add(new THREE.Mesh(tyre, steel), new THREE.Mesh(hub, brass));
      w.children[1].position.set(0.012, 0, k * 0.004);
      const spokes = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.017, 6, 1), black);
      spokes.position.z = k * 0.0037;
      spokes.rotation.y = k < 0 ? Math.PI : 0;
      w.add(spokes);
      w.position.set(x, RAIL + WHEEL, k * 0.044).applyMatrix4(where);
      w.rotation.setFromRotationMatrix(where);
      w.userData.turn = w.rotation.y;
      w.traverse((m) => {
        m.castShadow = true;
      });
      g.add(w);
      wheels.push(w);
    }
  };

  // engine, nose towards -x
  const e = frame(at(TRACK, 0), 0),
    tube = (r, l) => new THREE.CylinderGeometry(r, r, l, 40).rotateZ(Math.PI / 2);
  kit
    .add(black, box(0.25, 0.018, 0.09), e, [0, 0.074, 0])
    .add(shell, tube(0.041, 0.15), e, [-0.035, 0.132, 0])
    .add(black, tube(0.043, 0.02), e, [-0.112, 0.132, 0]);
  for (const x of [-0.07, -0.02, 0.03]) kit.add(brass, tube(0.0422, 0.004), e, [x, 0.132, 0]);
  for (const k of [-1, 1])
    kit
      .add(shell, box(0.12, 0.05, 0.026, 0.004), e, [-0.02, 0.107, k * 0.04])
      .add(brass, box(0.05, 0.012, 0.002), e, [-0.02, 0.112, k * 0.054]);
  kit
    .add(shell, box(0.085, 0.065, 0.1), e, [0.083, 0.115, 0])
    .add(shell, box(0.012, 0.055, 0.1), e, [0.047, 0.17, 0])
    .add(shell, box(0.012, 0.055, 0.1), e, [0.119, 0.17, 0]);
  kit
    .add(roof, box(0.108, 0.01, 0.116, 0.004), e, [0.083, 0.2, 0])
    .add(P.red, box(0.012, 0.026, 0.1), e, [-0.128, 0.076, 0]);
  for (const k of [-1, 1]) kit.add(steel, tube(0.009, 0.012), e, [-0.14, 0.078, k * 0.03]);
  const stack = lathe(
    [
      [0.012, 0],
      [0.012, 0.045],
      [0.018, 0.056],
      [0.018, 0.064],
      [0.012, 0.064],
      [0.01, 0.02],
      [0, 0.02],
    ],
    { segments: 36, fillet: 0.002 },
  );
  kit.add(black, stack, e, [-0.092, 0.166, 0]).add(
    brass,
    lathe(
      [
        [0.017, 0],
        [0.016, 0.012],
        [0.01, 0.022],
        [0, 0.025],
      ],
      { segments: 36, fillet: 0.004 },
    ),
    e,
    [-0.03, 0.17, 0],
  );
  kit.add(brass, tube(0.012, 0.014), e, [-0.126, 0.185, 0]);
  const lampGlass = new THREE.Mesh(new THREE.CircleGeometry(0.01, 24), new THREE.MeshBasicMaterial());
  lampGlass.position.set(-0.1335, 0.185, 0).applyMatrix4(e);
  lampGlass.rotation.y = -Math.PI / 2;
  g.add(lampGlass);
  for (const x of [-0.07, -0.01, 0.05]) axle(e, x);
  for (const k of [-1, 1]) {
    const rod = new THREE.Mesh(box(0.132, 0.006, 0.003), steel);
    rod.castShadow = true;
    g.add(rod);
    rods.push([rod, k, e]);
  }

  const sides = COACHES.map((_, i) => canvasTexture(2000, 430, coachSide)),
    seats = COACHES.map((_, i) => canvasTexture(2000, 430, (x, w, h) => compartments(x, w, h, i)));
  const glass = COACHES.map((off, i) => {
    const c = frame(at(TRACK, off), off),
      m = new THREE.MeshBasicMaterial({ map: seats[i] }),
      card = new THREE.MeshPhysicalMaterial({ map: sides[i], alphaTest: 0.5, roughness: 0.5, clearcoat: 0.4 });
    kit
      .add(black, box(0.27, 0.014, 0.085), c, [0, 0.076, 0])
      .add(shell, box(0.276, 0.06, 0.104, 0.005), c, [0, 0.111, 0])
      .add(cream, box(0.27, 0.066, 0.06, 0.004), c, [0, 0.169, 0]);
    kit
      .add(roof, box(0.29, 0.022, 0.116, 0.01), c, [0, 0.206, 0])
      .add(brass, box(0.277, 0.003, 0.1055, 0.001), c, [0, 0.138, 0]);
    for (const x of [-0.08, 0, 0.08]) kit.add(roof, box(0.03, 0.012, 0.03), c, [x, 0.221, 0]);
    for (const x of [-0.137, 0.137]) kit.add(cream, box(0.004, 0.064, 0.1, 0.001), c, [x, 0.169, 0]);
    for (const k of [-1, 1])
      for (const [material, z] of [
        [m, 0.0315],
        [card, 0.0508],
      ]) {
        // people on card, a gap, then the wall with its windows cut out
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.274, 0.062), material);
        s.applyMatrix4(
          c.clone().multiply(new THREE.Matrix4().makeRotationY(k > 0 ? 0 : Math.PI).setPosition(0, 0.169, k * z)),
        );
        g.add(s);
      }
    for (const x of [-0.1, -0.055, 0.055, 0.1]) axle(c, x);
    return m;
  });
  kit.glue(g);
  g.add(cotton(e));

  return {
    group: g,
    headlight: new THREE.Vector3(-0.2, 0.17, 0).applyMatrix4(e),
    /** bearing of the engine in degrees; power 0..1 for the lamps */
    pose(bearing, power) {
      g.rotation.y = (bearing * Math.PI) / 180;
      const roll = (((-bearing * Math.PI) / 180) * TRACK) / WHEEL;
      for (const w of wheels) w.rotation.set(0, w.userData.turn, -roll, 'YXZ');
      for (const [rod, k, where] of rods)
        rod.position
          .set(-0.01 + 0.012 * Math.cos(-roll), RAIL + WHEEL + 0.012 * Math.sin(-roll), k * 0.053)
          .applyMatrix4(where);
      glass.forEach((m) => m.color.setScalar(0.1 + 1.35 * power));
      lampGlass.material.color.setRGB(14 * power + 0.1, 10.5 * power + 0.1, 6 * power + 0.1);
    },
  };
}

const pane = (i) => 70 + i * 376; // left edge of window i on the 2000 px print

/** The outside of a coach: cream paint, a gold line round each opening. The openings are left empty. */
function coachSide(x, w, h) {
  x.fillStyle = '#e8d8b2';
  x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(120,80,40,.10)';
  for (let i = 0; i < 6; i++) x.fillRect(pane(i) - 36, 0, 3, h); // panel joints
  for (let i = 0; i < 5; i++) {
    const shape = () => {
      x.beginPath();
      x.roundRect(pane(i), 52, 310, 300, 40);
    };
    shape();
    x.strokeStyle = '#a8782e';
    x.lineWidth = 20;
    x.stroke();
    shape();
    x.fillStyle = '#000';
    x.globalCompositeOperation = 'destination-out';
    x.fill();
    x.globalCompositeOperation = 'source-over';
  }
}

/** Inside: lamp light, a luggage rack, and whoever caught the last train. Painted flat on card, as modellers do. */
function compartments(x, w, h, coach) {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#ffe9b8');
  g.addColorStop(0.5, '#f7b45c');
  g.addColorStop(1, '#a55a22');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#8a4a1e';
  x.fillRect(0, 92, w, 7);
  for (let i = 0; i < 5; i++) {
    x.fillStyle = '#7b2f1d';
    x.fillRect(pane(i) - 40, 262, 390, 168);
    x.fillStyle = '#5a2015';
    x.fillRect(pane(i) - 34, 130, 26, 300);
  } // rack, seats, partitions
  const dot = (cx, cy, rx, ry, c, turn = 0) => {
    x.fillStyle = c;
    x.beginPath();
    x.ellipse(cx, cy, rx, ry, turn, 0, 7);
    x.fill();
  };
  const who = [
    (c) => {
      dot(c, 385, 92, 118, '#29405f');
      dot(c, 222, 45, 52, '#d49a72');
      x.fillStyle = '#1d2a3d';
      x.fillRect(c - 68, 184, 136, 13);
      x.fillRect(c - 42, 134, 84, 56); // the paper is upside down
      x.fillStyle = '#efe6d2';
      x.fillRect(c - 118, 268, 236, 120);
      x.fillStyle = '#9b907c';
      for (let r = 0; r < 4; r++)
        for (const l of [-104, 8]) x.fillRect(c + l, 284 + r * 22, 94 - (r === 3 ? 38 : 0), 8);
    },
    (c) => {
      dot(c, 390, 84, 118, '#8c2f3a');
      dot(c - 6, 226, 43, 52, '#c98a62');
      dot(c + 4, 196, 52, 36, '#3a1d12');
      dot(c + 40, 168, 25, 25, '#3a1d12');
    },
    (c) => {
      dot(c - 10, 320, 60, 84, '#6b4527');
      dot(c - 20, 236, 50, 42, '#7d5330');
      dot(c - 62, 250, 30, 20, '#a37a50');
      dot(c - 86, 243, 9, 8, '#1a0f0a');
      dot(c + 16, 246, 15, 42, '#4d2f19', 0.25);
      dot(c - 32, 226, 6, 6, '#1a0f0a');
    }, // a dog, travelling alone
    (c) => {
      dot(c + 34, 395, 88, 112, '#5b6b45');
      dot(c + 86, 252, 45, 51, '#d8a27c', 0.5);
      dot(c + 104, 218, 46, 28, '#c9c4ba', 0.6);
    }, // asleep against the glass
  ];
  [
    [0, 3, null, 1, 2],
    [1, null, 0, null, 3],
  ][coach].forEach((k, i) => {
    if (k !== null) who[k](pane(i) + 155);
  });
}

/** Smoke, as every modeller makes it: a pinch of cotton wool, pulled out along the wind. */
function cotton(where) {
  const r = rng(8),
    pos = [],
    nor = [],
    puffs = [
      [0, 0, 0.013],
      [0.012, 0.022, 0.02],
      [0.036, 0.046, 0.028],
      [0.072, 0.068, 0.034],
      [0.116, 0.084, 0.032],
      [0.158, 0.096, 0.022],
    ];
  const g = new THREE.Group(),
    white = new THREE.MeshPhysicalMaterial({
      color: '#e9e6e0',
      roughness: 1,
      side: THREE.DoubleSide,
      sheen: 1,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#ffffff'),
    });
  for (const [px, py, R] of puffs) {
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 0.72, 3), white);
    core.position.set(px, py, 0);
    core.castShadow = true;
    g.add(core);
    for (let i = 0; i < 420; i++) {
      // each fibre: a thin arc lying loosely on the puff
      const n = new THREE.Vector3(r.gauss(), r.gauss(), r.gauss()).normalize(),
        t = new THREE.Vector3(r.gauss(), r.gauss(), r.gauss()).cross(n).normalize(),
        len = R * r.range(0.6, 1.7),
        out = R * r.range(0.62, 1.08);
      let last = null;
      for (let s = 0; s <= 4; s++) {
        const u = s / 4 - 0.5,
          p = n
            .clone()
            .multiplyScalar(out - 0.35 * out * u * u * 4 * r.range(0.3, 1))
            .addScaledVector(t, len * u)
            .add(new THREE.Vector3(px, py, 0));
        if (last) {
          const side = t.clone().cross(n).multiplyScalar(0.0005);
          for (const q of [last.clone().add(side), last.clone().sub(side), p]) {
            pos.push(...q);
            nor.push(...n);
          }
        }
        last = p;
      }
    }
  }
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.add(new THREE.Mesh(f, white));
  g.applyMatrix4(where.clone().multiply(new THREE.Matrix4().setPosition(-0.092, 0.24, 0)));
  return g;
}
