// Geometry with the detail light needs. Hard 90° edges do not exist: every edge here is rounded so it can catch a highlight.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat } from './materials.js';

export const mesh = (geo, material, { pos = [0, 0, 0], rot = [0, 0, 0], cast = true, receive = true } = {}) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.rotation.set(...rot.map((d) => (d * Math.PI) / 180));
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
};
export const block = (w, h, d, r = Math.min(w, h, d) * 0.06) => new RoundedBoxGeometry(w, h, d, 8, r);

/** Turned object from a profile of [radius, height, fillet?] points, bottom to top. Corners are filleted. */
export function lathe(profile, { segments = 160, fillet = 0.004 } = {}) {
  const pts = [],
    P = profile.map(([x, y, f]) => ({ v: new THREE.Vector2(x, y), f: f ?? fillet }));
  P.forEach((p, i) => {
    const a = P[i - 1],
      b = P[i + 1];
    if (!a || !b || p.f <= 0 || p.v.x < 1e-6) return pts.push(p.v.clone());
    const u = a.v.clone().sub(p.v),
      w = b.v.clone().sub(p.v),
      r = Math.min(p.f, u.length() * 0.49, w.length() * 0.49);
    u.setLength(r);
    w.setLength(r);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      pts.push(
        p.v
          .clone()
          .add(u.clone().multiplyScalar((1 - t) ** 2))
          .add(w.clone().multiplyScalar(t * t)),
      );
    }
  });
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * A closed skin for things that grew, rose or were kneaded: bread, fruit, stones, bodies.
 *  base(u, v) → [x, y, z]: u runs from pole to pole, v once round. Start from a ball, a roll, an egg.
 *  push(p, n, u, v) → metres along the normal, or { d, coat: [a, b, c] }. coat arrives in your shader as `attribute vec3 coat`: how baked, how dusty, how wet.
 * The outside is always the outside, so cuts go in and lumps go out.
 */
export function skin(base, push = null, { nu = 160, nv = 220 } = {}) {
  const N = (nu + 1) * nv,
    pos = new Float32Array(N * 3),
    coat = new Float32Array(N * 3),
    idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) pos.set(base(i / nu, j / nv), (i * nv + j) * 3);
  let volume = 0;
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * nv + j,
        b = i * nv + ((j + 1) % nv),
        c = a + nv,
        d = b + nv;
      idx.push(a, b, c, b, d, c);
    }
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    volume +=
      pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) +
      pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) +
      pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  if (volume < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('coat', new THREE.BufferAttribute(coat, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (push) {
    const nor = g.attributes.normal.array.slice(),
      was = pos.slice();
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j < nv; j++) {
        const q = (i * nv + j) * 3,
          n = [nor[q], nor[q + 1], nor[q + 2]],
          r = push([was[q], was[q + 1], was[q + 2]], n, i / nu, j / nv),
          d = typeof r === 'number' ? r : (r.d ?? 0);
        for (let k = 0; k < 3; k++) pos[q + k] = was[q + k] + n[k] * d;
        if (r.coat) coat.set(r.coat, q);
      }
    g.computeVertexNormals();
  }
  g.computeBoundingSphere();
  return g;
}

/** Shadows from lamps and the sun only. For arms, branches and wires: against the few sky samples of a frame, thin things leave a stack of faint polygons. */
export function lampShadow(m) {
  let was = Infinity;
  m.onBeforeShadow = (r, o, c, light) => {
    if (!light.isOrthographicCamera) return;
    was = m.geometry.drawRange.count;
    m.geometry.setDrawRange(0, 0);
  };
  m.onAfterShadow = (r, o, c, light) => {
    if (light.isOrthographicCamera) m.geometry.setDrawRange(0, was);
  };
  return m;
}

/** Rounded-rectangle outline extruded along z with a soft bevel: phones, cards, buttons, badges. */
export function slab(w, h, d, r, bevel = Math.min(d * 0.3, 0.004)) {
  const s = new THREE.Shape(),
    x = w / 2 - bevel,
    y = h / 2 - bevel,
    q = Math.max(0.0001, r - bevel);
  s.moveTo(-x + q, -y);
  s.lineTo(x - q, -y);
  s.absarc(x - q, -y + q, q, -Math.PI / 2, 0);
  s.lineTo(x, y - q);
  s.absarc(x - q, y - q, q, 0, Math.PI / 2);
  s.lineTo(-x + q, y);
  s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + q);
  s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 32,
  });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}
/** Flat face with 0..1 UVs, for screens and printed labels. */
export function face(w, h, r = 0) {
  if (!r) return new THREE.PlaneGeometry(w, h);
  const s = new THREE.Shape(),
    x = w / 2,
    y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ShapeGeometry(s, 24),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

/** Seamless studio sweep: floor that curves up into the wall. */
export function cyc({
  color = '#d9d6d0',
  width = 12,
  depth = 4,
  height = 6,
  radius = 1.6,
  back = 2.5,
  rough = 0.85,
  material = null,
} = {}) {
  const pts = [[depth, 0]];
  for (let i = 0; i <= 32; i++) {
    const a = ((i / 32) * Math.PI) / 2;
    pts.push([-back + radius - Math.sin(a) * radius, radius - Math.cos(a) * radius]);
  }
  pts.push([-back, height]);
  const pos = [],
    uv = [],
    idx = [];
  pts.forEach(([z, y], i) => {
    pos.push(-width / 2, y, z, width / 2, y, z);
    uv.push(0, i / pts.length, 1, i / pts.length);
    if (i) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(
    g,
    material ??
      new THREE.MeshPhysicalMaterial({ color, roughness: rough, side: THREE.DoubleSide, specularIntensity: 0.3 }),
    { cast: false },
  );
}

/** A light you can see: a disc or panel that glows, brighter in the middle. Backlights, halos, windows, signs.
 *  Path tracing lights the scene with it; for the fast camera, add a matching source to studio(). */
export function glowPanel({
  w = 1,
  h = w,
  round = true,
  color = '#ffb066',
  core = '#fff0d8',
  power = 6,
  falloff = 2.2,
  pos,
  rot,
} = {}) {
  const n = 256,
    px = new Uint16Array(n * n * 4),
    c0 = new THREE.Color(core),
    c1 = new THREE.Color(color),
    half = THREE.DataUtils.toHalfFloat; // half float: no banding in the dark
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++, i += 4) {
      const r = Math.min(1, Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2)),
        a = (1 - r) ** falloff * (1 - r * r),
        m = Math.min(1, r / 0.45);
      for (const [j, k] of ['r', 'g', 'b'].entries()) px[i + j] = half(a * (c0[k] + (c1[k] - c0[k]) * m));
      px[i + 3] = half(1);
    }
  const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return mesh(
    round ? new THREE.CircleGeometry(w / 2, 96) : new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      color: '#000',
      roughness: 1,
      emissive: '#fff',
      emissiveMap: t,
      emissiveIntensity: power,
      side: THREE.DoubleSide,
    }),
    { pos, rot, cast: false, receive: false },
  );
}

/** Generic modern phone, real-world size in metres × scale. `screen` is any texture (canvas, image, clip). */
export function phone({ screen, color = '#2b2c30', scale = 10, nits = 1.35 } = {}) {
  const g = new THREE.Group(),
    w = 0.0715,
    h = 0.1496,
    d = 0.0082,
    r = 0.0118;
  g.add(mesh(slab(w, h, d, r, 0.0011), mat.metal('titanium', { rough: 0.34, wear: 0.3 })));
  g.children[0].material.color.set(color);
  g.add(
    mesh(slab(w - 0.0016, h - 0.0016, 0.0004, r - 0.0008, 0.0001), mat.gloss('#050506'), {
      pos: [0, 0, d / 2 + 0.0001],
    }),
  );
  if (screen)
    g.add(
      mesh(face(w - 0.0046, h - 0.0046, r - 0.0023), mat.screen(screen, { nits }), {
        pos: [0, 0, d / 2 + 0.00042],
        cast: false,
      }),
    );
  g.add(
    mesh(slab(0.0195, 0.0058, 0.0002, 0.0029, 0.00005), mat.gloss('#000'), {
      pos: [0, h / 2 - 0.0085, d / 2 + 0.00052],
      cast: false,
    }),
  );
  for (const [y, l] of [
    [0.034, 0.0095],
    [0.02, 0.0095],
  ])
    g.add(mesh(block(0.0009, l, 0.0026, 0.0004), g.children[0].material, { pos: [-w / 2 - 0.0002, y, 0] }));
  g.add(mesh(block(0.0009, 0.0165, 0.0026, 0.0004), g.children[0].material, { pos: [w / 2 + 0.0002, 0.026, 0] }));
  g.scale.setScalar(scale);
  return g;
}

/** A closed hardback lying flat, spine at the back: boards that overhang the page block on three sides. */
export function book({ w = 0.15, h = 0.03, d = 0.21, cover = '#4b2020', seed = 1 } = {}) {
  const g = new THREE.Group(),
    b = Math.min(h * 0.1, 0.02 * d),
    cloth = mat.fabric(cover, { seed, scale: 14, sheen: 0.15 }),
    lip = 0.022 * d;
  g.add(
    mesh(block(w, b, d, b * 0.4), cloth, { pos: [0, b / 2, 0] }),
    mesh(block(w, b, d, b * 0.4), cloth, { pos: [0, h - b / 2, 0] }),
    mesh(block(w, h, b * 1.4, b * 0.6), cloth, { pos: [0, h / 2, -d / 2 + b * 0.7] }),
  );
  g.add(
    mesh(block(w - lip * 2, h - b * 2, d - lip - b, 0.002), mat.paper('#dccfb4', { seed }), {
      pos: [0, h / 2, -lip / 2 + b / 2],
    }),
  );
  return g;
}

/** Draw with Canvas 2D into a texture: labels, screens, packaging. redraw(fn) repaints it for the current time. */
export function canvasTexture(w, h, paint) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    x = c.getContext('2d'),
    t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  const run = (fn) => {
    x.save();
    fn(x, w, h);
    x.restore();
    t.needsUpdate = true;
  };
  if (paint) run(paint);
  return Object.assign(t, { redraw: run, ctx: x });
}
export { THREE };
