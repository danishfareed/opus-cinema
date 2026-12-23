// The theatre: where every piece is at film time T. build() runs once, and the function it returns runs for every sample.
//
// It is a real little machine. A shaft lies under the stage with one wheel for each strip of sea and one for the ship. The
// wheels sit off centre, and each pushes a stick up and lets it down. The same angle turns a wheel and moves its wave.
import { mesh, block } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { ease, inv, lerp, noise, spring, track } from 'opus';
import { cues, crank } from './timeline.js';
import { rough, lampSwing, surge, wall, raining, sunrise } from './weather.js';
import { cut, box } from './paper.js';
import * as made from './cutouts.js';

const RAD = Math.PI / 180;
const SHAFT = -1.5; // height of the shaft
const WHEEL = 0.2;
const SHIP_WHEEL = 0.36;

// Strips of sea, front to back. Paper far away is paler, like water far away. turn: how far its wheel is set from the first.
const SEA = [
  {
    z: 0.86,
    y: -0.42,
    floor: -0.45,
    w: 0.98,
    h: 0.2,
    curl: 0.55,
    seed: 2,
    turn: 0,
    color: '#2b6d8c',
    wheel: made.GOLD,
  },
  { z: 0.5, y: -0.26, w: 0.8, h: 0.19, curl: 0.6, seed: 5, turn: 1.9, color: '#3c8aa3', wheel: '#3c8aa3' },
  { z: -0.15, y: -0.04, w: 0.7, h: 0.18, curl: 0.6, seed: 8, turn: 3.8, color: '#58a5b3', wheel: made.GOLD },
  { z: -0.65, y: 0.12, w: 0.58, h: 0.15, curl: 0.6, seed: 11, turn: 5.7, color: '#82bfc0', wheel: '#3c8aa3' },
  { z: -1.15, y: 0.25, w: 0.46, h: 0.12, curl: 0.6, seed: 14, turn: 7.6, color: '#aed6cb', wheel: made.GOLD },
];
const STORM = [
  { z: 0.68, y: -0.28, w: 1.5, h: 0.6, from: -3.15, to: 2.85, seed: 21, color: '#2a5878' },
  { z: -0.38, y: 0.05, w: 1.25, h: 0.85, seed: 24, color: '#33668a' },
  { z: -0.9, y: 0.2, w: 1.05, h: 0.8, seed: 27, color: '#3d7899' },
];
const CLOUDS = [
  { z: -0.5, x: -0.55, y: 2.35, w: 2.3, h: 0.95, bites: 5, color: '#7a6c8c' },
  { z: -1.0, x: 0.75, y: 2.15, w: 2.4, h: 1.0, bites: 6, color: '#665a7a' },
  { z: -1.5, x: -0.2, y: 1.9, w: 3.4, h: 1.1, bites: 8, color: '#8d7f9a' },
];
const SHIP = { z: 0.16, y: 0.17, turn: 0.6 };
const BIG = { color: '#24506e', z: 0.32, w: 3.6, h: 3.1, curl: 1, from: -5.8, to: 5, floor: -4, seed: 31 };

export function build(set) {
  const add = (piece, x = 0, y = 0, z = 0) => {
    set.add(piece);
    piece.position.set(x, y, z);
    return piece;
  };

  // on sticks
  const sea = SEA.map((o) => add(made.strip({ floor: -0.66, ...o }, { foot: SHAFT + WHEEL - o.y }), 0, o.y, o.z));
  const storm = STORM.map((o) =>
    add(made.strip({ floor: -1.4, curl: 1, ...o }, { depth: 0.08, crest: '#a9c3c2' }), 0, 0, o.z),
  );
  const big = add(made.strip(BIG, { depth: 0.24, crest: '#7fa3aa' }), 0, 0, BIG.z);
  const boat = add(made.ship(SHAFT + SHIP_WHEEL - SHIP.y), 0, 0, SHIP.z);
  const sun = add(made.paperSun(), 0, 0, -2.2);
  // on strings
  const clouds = CLOUDS.map((o) => add(made.hangingCloud(o), 0, 0, o.z));
  const smallShip = add(made.sign(['A small', 'ship']));
  const bigStorm = add(made.sign(['A big', 'storm']));
  const bolt = add(made.lightning());
  const drops = add(made.rain());
  drops.rotation.z = -0.11;
  // under the stage
  const wheels = SEA.map((o) => add(made.wheel(WHEEL, o.wheel), 0, SHAFT, o.z));
  const shipWheel = add(made.wheel(SHIP_WHEEL, made.RED), 0, SHAFT, SHIP.z);
  const handle = add(made.crankHandle(), 0, SHAFT, 1.56);
  // the box, the sky at the back of it, and the table
  add(made.front(), 0, 0, 1.5);
  add(cut(box(-3.4, -2.6, 3.4, 5), '#6fa0b4'), 0, 0, -2.4);
  const oak = mat.wood({ seed: 5, dark: '#24130b', light: '#4d2c18', varnish: 0.5, rough: 0.45, repeat: [3, 1.5] });
  add(mesh(block(14, 0.3, 9, 0.03), oak), 0, -2.62, 1.6);
  const bulb = add(made.bulb());

  // One lamp does the work. Footlights and a cellar light only keep the paper readable where the lamp cannot reach.
  const lamp = set.practical({ pos: [0, 2.2, 1.34], kelvin: 2900, watts: 9, size: 0.07 });
  const feet = [-0.7, 0.7].map((x) =>
    set.practical({ pos: [x, -0.46, 1.36], target: [x * 0.6, 1.4, -0.6], kelvin: 2700, size: 0.06, angle: 130 }),
  );
  const cellar = set.practical({
    pos: [1.4, -2.1, 1.45],
    target: [-0.3, -1.2, -0.6],
    kelvin: 3000,
    size: 0.08,
    angle: 130,
  });
  const dawn = set.practical({ pos: [0, 1.4, -1.9], target: [0, 0.6, 3], kelvin: 2900, size: 0.35, angle: 160 });
  const flash = set.practical({ pos: [0.7, 2.6, -0.1], target: [-0.1, 0, 0.3], kelvin: 9000, size: 0.1, angle: 150 });
  const wash = set.practical({
    pos: [0, -0.4, -1.75],
    target: [0, 0.2, -2.4],
    color: '#5fa3b8',
    size: 0.3,
    angle: 175,
    shadow: false,
  });
  const house = set.practical({ pos: [-2.4, 4.2, 6.2], target: [0, 0.8, 1.5], kelvin: 3100, size: 0.25, angle: 70 });
  // a lamp that is out must not cost a shadow map
  const power = (light, watts) => {
    light.intensity = watts;
    light.visible = watts > 0.01;
  };
  const move = (light, x, y, z) => light.moveTo([x, y, z]);

  /** Drop a piece in on its strings, let it bounce, and pull it up again. */
  function hang(piece, T, { from, to = 99, y, z, kick }) {
    const d = T - from;
    const up = ease.leave(inv(to, to + 0.3, T));
    piece.visible = d > 0 && up < 1;
    piece.position.set(0, lerp(y + 2.6, y, spring(Math.max(0, d), { freq: 1.7, damp: 0.5 })) + 2.8 * up, z);
    piece.rotation.z = RAD * (kick * Math.exp(-Math.max(0, d) * 1.5) * Math.sin(d * 7.5) + 0.8 * Math.sin(T * 1.8));
  }

  /** Everything that stands on a stick. */
  function machine(T) {
    const R = rough(T);
    const turn = crank(T);
    const swell = 0.035 + 0.11 * R;
    handle.rotation.z = -turn;
    SEA.forEach((o, i) => {
      const a = turn + o.turn;
      wheels[i].rotation.z = a;
      wheels[i].reach(swell);
      sea[i].position.set((0.07 + 0.2 * R) * Math.cos(a) * (i % 2 ? -1 : 1), o.y + swell * Math.sin(a), o.z);
      sea[i].rotation.z = (1.2 + 3.2 * R) * RAD * Math.sin(a * 0.5 + i);
    });
    const a = turn + SHIP.turn;
    const lift = 0.05 + 0.27 * R;
    shipWheel.rotation.z = a;
    shipWheel.reach(lift);
    boat.position.set(0.1 * Math.cos(a) + 0.16 * R * Math.sin(turn * 0.37), SHIP.y + lift * Math.sin(a), SHIP.z);
    boat.rotation.z = (2.5 + 21 * R) * RAD * Math.cos(a + 0.25);
    boat.flag.rotation.y = 0.5 * Math.sin(T * 9);
    const k = surge(T);
    STORM.forEach((o, i) => {
      const s = turn * 0.8 + i * 2.3;
      storm[i].visible = k > 0.001;
      storm[i].rotation.z = 5 * RAD * R * Math.sin(s * 0.6 + i);
      storm[i].position.set(0.42 * Math.cos(s) * (i % 2 ? 1 : -1), lerp(-1.75, o.y, k) + 0.2 * R * Math.sin(s), o.z);
    });
    const w = wall(T);
    big.visible = w > 0.001;
    big.position.set(lerp(1.1, 0, w), lerp(-4.4, 2.95, w), BIG.z);
    big.rotation.z = lerp(-9, 2, w) * RAD;
  }
  /** Everything that hangs from above. */
  function flies(T) {
    const R = rough(T);
    const away = ease.leave(inv(cues.shut + 0.2, cues.sun, T));
    CLOUDS.forEach((o, i) => {
      const d = T - (cues.slam - 0.16 + i * 0.09);
      const fall = d < 0 ? 0 : spring(d, { freq: 2.4, damp: 0.42 });
      const shudder = d > 0 ? 7 * Math.exp(-d * 1.6) * Math.sin(d * 9 + i) : 0;
      clouds[i].visible = away < 1;
      clouds[i].position.set(o.x + 0.1 * R * Math.sin(T * 2.3 + i * 2), lerp(4.3, o.y, fall) + 2.8 * away, o.z);
      clouds[i].rotation.z = RAD * (shudder + 1.5 * Math.sin(T * 1.7 + i));
    });
    if (T < cues.shut) hang(smallShip, T, { from: -3, to: cues.hurry - 0.1, y: 2.38, z: 0.4, kick: 1.5 });
    else hang(smallShip, T, { from: cues.sign - 0.25, y: 2.38, z: 0.4, kick: 5 });
    hang(bigStorm, T, { from: cues.slam + 0.06, to: cues.bolt - 0.2, y: 2.3, z: 0.4, kick: 13 });
    const up = track(T, [
      [cues.bolt - 0.1, 3.6],
      [cues.bolt, 0, ease.leave],
      [cues.bolt + 0.34, 0.03, ease.linear],
      [cues.bolt + 0.6, 3.6, ease.leave],
    ]);
    bolt.position.set(0.55, 1.35 + up, -0.72);
    bolt.visible = up < 3.5;
    drops.visible = raining(T);
    if (drops.visible) drops.fall(T);
  }
  function lights(T, out) {
    const q = lampSwing(T);
    const cord = 2.1;
    const x = cord * Math.sin(q);
    const y = 4.45 - cord * Math.cos(q);
    const up = sunrise(T);
    bulb.position.set(x, y, 1.34);
    bulb.rotation.z = q;
    move(lamp, x, y - 0.02, 1.34);
    const flicker = 1 - 0.12 * rough(T) * Math.max(0, noise(T * 13, 5));
    const dim =
      flicker *
      track(T, [
        [cues.hurry, 1],
        [cues.slam, 0.9],
        [cues.shut, 0.85],
        [cues.shut + 0.4, 0.4, ease.soft],
        [cues.sun, 0.25],
        [cues.sun + 1.8, 0.5, ease.soft],
      ]);
    power(lamp, 13 * dim);
    bulb.filament.emissiveIntensity = 9 * dim;
    feet.forEach((l) => power(l, 1.6 * dim));
    power(cellar, T > cues.hurry - 0.25 && T < cues.slam - 0.15 ? 7 : 0);
    const strike = (at, fade) => (T < at ? 0 : Math.exp((at - T) * fade));
    power(flash, 46 * strike(cues.bolt, 13) + 28 * strike(cues.bolt + 0.2, 9));
    const high = lerp(-0.9, 0.78, up);
    sun.position.y = high;
    move(dawn, 0, high, -1.75);
    power(dawn, 15 * ease.soft(inv(0.1, 0.8, up)));
    sun.tissue.emissiveIntensity = 0.4 + 5.5 * up;
    power(wash, lerp(2.4, 1.1, surge(T)) + 1.5 * up);
    power(house, 60 * out);
  }
  /** out: 0 inside the box, 1 when the camera has backed away and the room lamp shows the front. */
  return (T, out = 0) => {
    machine(T);
    flies(T);
    lights(T, out);
  };
}
