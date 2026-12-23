// The room around the board: a hood with a tube in it, a wall, a polished floor that mirrors everything, and luggage.
import { THREE, mesh, block, slab, canvasTexture } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { rng } from 'opus';

export const FLOOR = -10.8; // how far the floor lies below the middle of the board

/** The hood: painted steel, a lit name along the front, and the tube that lights the letters from above. */
function hood(width, top) {
  const g = new THREE.Group(),
    w = width + 0.5,
    paint = mat.metal('#22352f', { rough: 0.5, wear: 0.5, seed: 6 });
  paint.metalness = 0.15;
  const sign = canvasTexture(2048, 420, (x, W, H) => {
    x.fillStyle = '#050706';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#f3ead2';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '600 300px "Barlow Semi Condensed"';
    x.letterSpacing = '22px';
    x.fillText('DEPARTURES', W / 2 + 11, H / 2 + 14);
  });
  g.add(mesh(block(w, 1.15, 1.5, 0.05), paint, { pos: [0, top + 0.72, 0.42] }));
  const name = mat.screen(sign),
    tube = mat.glow('#fff1d6');
  g.add(
    mesh(new THREE.PlaneGeometry(w - 0.3, (w - 0.3) * (420 / 2048)), name, { pos: [0, top + 0.73, 1.18], cast: false }),
  );
  g.add(
    mesh(new THREE.CylinderGeometry(0.06, 0.06, width - 0.2, 20), tube, {
      pos: [0, top + 0.1, 0.86],
      rot: [0, 0, 90],
      cast: false,
    }),
  );
  for (const x of [-1.5, 1.5])
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 14, 16), paint, { pos: [x, top + 8.2, 0.2] }));
  const power = (on) => {
    name.emissiveIntensity = on ? 0.95 : 0;
    tube.emissiveIntensity = on ? 9 : 0;
  };
  return { group: g, power };
}

/** An old suitcase standing on its long side. The origin is on the floor under its middle. */
export function suitcase({ w = 2.5, h = 1.75, d = 0.72, hide = '#6b3d22', strap = '#2c170d', seed = 5 } = {}) {
  const g = new THREE.Group(),
    skin = mat.leather(hide, { seed, scale: 5 }),
    dark = mat.leather(strap, { seed: seed + 3 }),
    brass = mat.metal('brass', { rough: 0.34 });
  g.add(
    mesh(block(w, h, d, 0.13), skin, { pos: [0, h / 2, 0] }),
    mesh(block(w + 0.025, h + 0.025, 0.05, 0.02), dark, { pos: [0, h / 2, 0.05] }),
  ); // body, and the seam where it opens
  for (const x of [-w * 0.28, w * 0.28]) {
    g.add(mesh(block(0.17, h + 0.05, d + 0.05, 0.02), dark, { pos: [x, h / 2, 0] }));
    g.add(mesh(slab(0.25, 0.2, 0.03, 0.03, 0.008), brass, { pos: [x, h * 0.66, d / 2 + 0.035] }));
  }
  for (const x of [-1, 1])
    // corners
    for (const y of [0, 1])
      g.add(mesh(block(0.3, 0.3, d + 0.03, 0.12), dark, { pos: [x * (w / 2 - 0.13), y ? h - 0.13 : 0.13, 0] }));
  const grip = new THREE.CatmullRomCurve3(
    [
      [-0.36, h, 0],
      [-0.33, h + 0.17, 0],
      [0, h + 0.24, 0],
      [0.33, h + 0.17, 0],
      [0.36, h, 0],
    ].map((p) => new THREE.Vector3(...p)),
  );
  g.add(mesh(new THREE.TubeGeometry(grip, 40, 0.05, 14), dark));
  return g;
}

/** Glazed tiles, green up to shoulder height and grey above. Each one took the glaze a little differently. */
function tiles() {
  const r = rng(21),
    nx = 34,
    ny = 80,
    W = 2040,
    H = 2400,
    w = W / nx,
    h = H / ny;
  const paint = (joint, tint) =>
    canvasTexture(W, H, (x) => {
      x.fillStyle = joint;
      x.fillRect(0, 0, W, H);
      for (let j = 0; j < ny; j++)
        for (let i = -1; i < nx; i++) {
          x.fillStyle = tint(j, r());
          x.fillRect((i + (j % 2) / 2) * w + 1.5, j * h + 1.5, w - 3, h - 3);
        }
    });
  const colour = paint('#0c0e0e', (j, k) =>
    j > ny - 14 ? `hsl(158 26% ${11 + k * 5}%)` : j === ny - 14 ? '#0b0d0c' : `hsl(80 5% ${33 + k * 7}%)`,
  );
  const relief = paint('#000', () => '#fff');
  relief.colorSpace = THREE.NoColorSpace;
  return new THREE.MeshPhysicalMaterial({
    map: colour,
    bumpMap: relief,
    bumpScale: 1.5,
    roughness: 0.34,
    specularIntensity: 0.6,
  });
}

/** Wall, floor and hood around a board of this size. `mirror` holds an upside-down copy of what stands on the floor. */
export function build({ width, height }) {
  const g = new THREE.Group(),
    top = height / 2,
    over = hood(width, top);
  const floor = mat.stone({ seed: 12, repeat: [9, 9], wet: 0.7, dark: '#15181a', light: '#2b3032' });
  Object.assign(floor, { transparent: true, opacity: 0.8 }); // what shows through is the mirrored copy underneath
  g.add(over.group, mesh(new THREE.PlaneGeometry(34, 40), tiles(), { pos: [0, FLOOR + 20, -0.9], cast: false }));
  g.add(mesh(block(60, 0.7, 0.16, 0.03), mat.gloss('#101413'), { pos: [0, FLOOR + 0.35, -0.8] })); // skirting
  g.add(mesh(new THREE.PlaneGeometry(60, 40), floor, { pos: [0, FLOOR, 19], rot: [-90, 0, 0], cast: false }));
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  mirror.position.y = 2 * FLOOR;
  mirror.add(over.group.clone());
  g.add(mirror);
  return { group: g, mirror, power: over.power };
}
