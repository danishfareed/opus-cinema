// The swift, seen from above, as a pen would draw it: a list of strokes with pressure, in drawing order.
// Units: wingspan = 1, x to the bird's right, y towards its tail. Everything else in the film scales this.
import { path, lerp, clamp, inv, track, noise, hash, ease } from 'opus';
import { THREE, mesh } from 'opus/props.js';
import { cues } from './timeline.js';

export const SPAN = 1.2; // wingspan in scene units (1 unit = 10 cm of paper)
const BOX = { x: 0.55, top: -0.2, bottom: 0.3 }; // the part of the drawing the canvas covers
const PX = 3600; // canvas pixels per wingspan: the macro shot needs them

const curve = (pts, n = 60) => [...Array(n + 1)].map((_, i) => path(pts, i / n));
const LEAD = [
  [0.028, -0.088],
  [0.072, -0.117],
  [0.128, -0.13],
  [0.195, -0.115],
  [0.285, -0.068],
  [0.372, -0.002],
  [0.45, 0.07],
  [0.506, 0.138],
];
const TRAIL = [
  [0.033, 0.03],
  [0.07, 0.012],
  [0.125, -0.008],
  [0.2, -0.012],
  [0.28, 0.01],
  [0.36, 0.046],
  [0.44, 0.092],
  [0.506, 0.138],
];
const FLANK = [
  [0, -0.163],
  [0.013, -0.157],
  [0.026, -0.136],
  [0.03, -0.112],
  [0.028, -0.088],
];
const TAIL = [
  [0.033, 0.03],
  [0.031, 0.085],
  [0.024, 0.135],
  [0.027, 0.172],
  [0.04, 0.212],
  [0.054, 0.264],
  [0.03, 0.226],
  [0, 0.206],
];
/** A point on the wing: u runs from shoulder to tip, v from the leading edge to the trailing edge. */
const wing = (u, v) => {
  const a = path(LEAD, u);
  const b = path(TRAIL, u);
  return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)];
};
const mirror = (pts, seed) =>
  pts.map(([x, y], i) => [-x + 0.0016 * noise(i * 0.3, seed), y + 0.0022 * noise(i * 0.22, seed + 1)]);

const feather = (i, n) => {
  const k = i / (n - 1);
  const u0 = lerp(0.2, 0.72, k);
  const u1 = lerp(0.3, 0.93, k);
  return curve([wing(u0, 0.34), wing(lerp(u0, u1, 0.5), 0.62), wing(u1, 0.97)], 16);
};
const covert = (i, n) => {
  const u = lerp(0.07, 0.6, i / (n - 1));
  const s = 0.028;
  return curve([wing(u, 0.3), wing(u + s, 0.44), wing(u + 2 * s, 0.31)], 8);
};
const barb = (i, n) => {
  const u = lerp(0.03, 0.66, i / (n - 1)) + 0.006 * hash(i, 4);
  const l = lerp(0.1, 0.2, hash(i, 5));
  return curve([wing(u, 0.03), wing(u + 0.012, l)], 3);
};
const half = (side) => {
  const flip = side < 0 ? (p, s) => mirror(p, s) : (p) => p;
  const F = 9;
  const out = [];
  out.push(
    { pts: flip(curve(FLANK, 24), 3), w: 1 },
    { pts: flip(curve(TRAIL, 70).reverse(), 5), w: 1 },
    { pts: flip(curve(TAIL, 50), 7), w: 1.05 },
  );
  for (let i = 0; i < 9; i++) out.push({ pts: flip(covert(i, 9), 20 + i), w: 0.5 });
  for (let i = 0; i < 34; i++) out.push({ pts: flip(barb(i, 34), 60 + i), w: 0.42 });
  for (let i = 0; i < F; i++) out.push({ pts: flip(feather(i, F), 40 + i), w: 0.6, feather: i });
  out.push({ pts: flip(curve(LEAD, 90), 9), w: 1.35, lead: true });
  return out;
};
const back = [...Array(26)].map((_, i) => {
  const k = i / 25;
  const y = lerp(-0.14, 0.185, k);
  const x = (hash(i, 8) - 0.5) * 0.034;
  return {
    pts: curve(
      [
        [x, y],
        [x * 1.1, y + 0.014],
        [x * 0.9, y + 0.026],
      ],
      3,
    ),
    w: 0.45,
  };
});
const eyes = [-1, 1].map((s) => ({
  pts: curve(
    [
      [0.021 * s, -0.137],
      [0.024 * s, -0.133],
      [0.021 * s, -0.131],
    ],
    5,
  ),
  w: 1.5,
}));

// When the film opens the bird is nearly finished: only these strokes are still to come. [film time, progress]
const left = half(-1);
const right = half(1);
const live = [
  {
    ...right.find((s) => s.feather === 7),
    when: [
      [-0.12, 0.3],
      [0.2, 1],
    ],
  },
  {
    ...right.find((s) => s.feather === 8),
    when: [
      [0.34, 0],
      [0.68, 1],
    ],
  },
  {
    ...right.find((s) => s.lead),
    when: [
      [0.9, 0],
      [1.18, 0.2, ease.soft],
      [1.32, 0.235, ease.linear],
      [2.0, 0.68, ease.linear],
      [cues.stop, 1, ease.soft],
    ],
  },
];
const done = [...left, ...back, ...eyes, ...right.filter((s) => !s.lead && !(s.feather >= 7))];

const X = (x) => (x + BOX.x) * PX;
const Y = (y) => (y - BOX.top) * PX;
/** Pressure: heavier where the hand slows, lighter as it leaves the paper, never even. */
const press = (s, k, i) =>
  s.w * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.15) ** 0.8) + 0.24 * noise(i * 0.21, s.pts.length));
function stroke(ctx, s, upTo = 1) {
  const n = (s.pts.length - 1) * clamp(upTo);
  for (let i = 0; i < n; i++) {
    const a = s.pts[i];
    const f = Math.min(1, n - i);
    const b = s.pts[i + 1];
    const e = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
    ctx.lineWidth = Math.max(3, 17 * press(s, i / s.pts.length, i));
    ctx.beginPath();
    ctx.moveTo(X(a[0]), Y(a[1]));
    ctx.lineTo(X(e[0]), Y(e[1]));
    ctx.stroke();
  }
}
/** Where the nib is at film time T, in bird units, and how far above the paper. */
export function nib(T) {
  const at = (s) => path(s.pts, track(T, s.when));
  for (let i = 0; i < live.length; i++) {
    const s = live[i];
    const t0 = s.when[0][0];
    const t1 = s.when.at(-1)[0];
    const next = live[i + 1];
    if (T < t0) return { p: s.pts[0], up: 0.02 };
    if (T <= t1 || !next) return { p: at(s), up: 0 };
    const k = inv(t1, next.when[0][0], T); // the hop between two strokes is an arc, not a line
    if (k < 1) {
      const a = s.pts.at(-1);
      const b = next.pts[0];
      const e = ease.glide(k);
      return { p: [lerp(a[0], b[0], e), lerp(a[1], b[1], e)], up: 0.05 * Math.sin(Math.PI * k) };
    }
  }
}

const canvas = (w, h) =>
  Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const texture = (c, data) => {
  const t = new THREE.CanvasTexture(c);
  if (!data) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};

/** Ink and silhouette textures. draw(T) redraws only the strokes that are still being made. */
export function inkedBird() {
  const w = 2 * BOX.x * PX;
  const h = (BOX.bottom - BOX.top) * PX;
  const still = canvas(w, h);
  const page = canvas(w, h);
  const x = page.getContext('2d');
  const s = still.getContext('2d');
  for (const c of [x, s]) {
    c.strokeStyle = '#14161c';
    c.lineCap = c.lineJoin = 'round';
  }
  done.forEach((d) => stroke(s, d));
  const map = texture(page);
  let last = null;
  const draw = (T) => {
    const pool = ease.arrive(inv(cues.stop, cues.lift, T));
    const key = live.map((l) => track(T, l.when).toFixed(4)).join() + pool; // ink gathers where a pen waits
    if (key === last) return;
    last = key;
    x.clearRect(0, 0, w, h);
    x.drawImage(still, 0, 0);
    live.forEach((l) => T > l.when[0][0] && stroke(x, l, track(T, l.when)));
    x.fillStyle = '#14161c';
    x.beginPath();
    x.ellipse(X(LEAD.at(-1)[0] - 0.004), Y(LEAD.at(-1)[1] - 0.003), 26 * pool, 15 * pool, 0.7, 0, 7);
    x.fill();
    map.needsUpdate = true;
  };
  // green: the exact shape (three.js reads alpha maps there).
  // red: the shape blurred, which tells the paint how near its edge it is
  const k = 0.25;
  const shape = canvas(w * k, h * k);
  const g = shape.getContext('2d');
  const o = new Path2D();
  const outline = [...curve(FLANK, 24), ...curve(LEAD, 60), ...curve(TRAIL, 60).reverse(), ...curve(TAIL, 40)];
  [...outline, ...outline.map(([a, b]) => [-a, b]).reverse()].forEach(([a, b], i) =>
    i ? o.lineTo(X(a) * k, Y(b) * k) : o.moveTo(X(a) * k, Y(b) * k),
  );
  g.fillStyle = '#000';
  g.fillRect(0, 0, shape.width, shape.height);
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = '#0f0';
  g.fill(o);
  g.filter = `blur(${0.008 * PX * k}px)`;
  g.fillStyle = '#f00';
  g.fill(o);
  return { map, shape: texture(shape, true), draw };
}

/** The bird's paint: soot and indigo let run together, darker where the wash dried at a feather's edge.
 *  The shape goes in as an alpha map so that the shadow is the whole bird and not only its lines.
 *  Animate material.userData.wet (the water spreading out from the body) and .dry (0 wet and shiny, 1 dry). */
export function birdPaint({ map, shape }) {
  const m = new THREE.MeshPhysicalMaterial({
    alphaMap: shape,
    roughness: 0.85,
    specularIntensity: 0.3,
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
  });
  const u = (m.userData = { wet: { value: 0 }, dry: { value: 0 } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWet: u.wet, uDry: u.dry, uPen: { value: map } });
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <alphamap_pars_fragment>',
        /* glsl */ `#include <alphamap_pars_fragment>
      uniform float uWet, uDry; uniform sampler2D uPen; float ocWet = 0.;
      float ocH(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
      float ocN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
        return mix(mix(ocH(i), ocH(i + vec2(1,0)), f.x), mix(ocH(i + vec2(0,1)), ocH(i + vec2(1,1)), f.x), f.y); }
      float ocF(vec2 p){ return .55*ocN(p) + .28*ocN(p*2.1 + 3.) + .17*ocN(p*4.7 + 8.); }`,
      )
      .replace(
        '#include <alphamap_fragment>',
        /* glsl */ `
      { vec2 at = vAlphaMapUv, q = (at - vec2(.5, .6))*vec2(2.2, 1.);
      vec4 pen = texture2D(uPen, at), sh = texture2D(alphaMap, at);
        float inside = smoothstep(.35, .65, sh.g), deep = smoothstep(.5, 1., sh.r), far = abs(q.x)*.62 + .62*ocF(q*4.5) - .08;
        float age = uWet*1.35 - far, on = inside*smoothstep(0., .025, age), front = exp(-max(age, 0.)*24.)*(1. - uDry);
          ocWet = on*(1. - uDry);
        float load = .60 + .66*ocF(q*vec2(6., 7.) + 4.) + .34*(1. - deep) + .4*front + .1*ocWet;
        vec3 soot = mix(vec3(.040, .026, .020), vec3(.014, .026, .052), smoothstep(.35, .65, ocF(q*3.4 + 1.)));
        float paint = on*clamp(load, 0., .975);
          diffuseColor = vec4(mix(soot, vec3(.006, .007, .010), pen.a), 1. - (1. - pen.a)*(1. - paint)); }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .16, ocWet);',
      );
  };
  return m;
}
/** The sheet of ink itself: a fine grid with no paper under it. */
export function birdMesh(material) {
  const w = 2 * BOX.x * SPAN;
  const h = (BOX.bottom - BOX.top) * SPAN;
  const g = new THREE.PlaneGeometry(w, h, 72, 22);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, ((BOX.top + BOX.bottom) / 2) * SPAN);
  g.userData.rest = g.attributes.position.array.slice();
  const m = mesh(g, material);
  m.renderOrder = 2;
  return m;
}
/** flap: wing angle in radians. bow: droop of the tips. tip: height of the right wing tip while the nib holds it. */
export function pose({ geometry: g }, { flap = 0, bow = 0, tip = 0 } = {}) {
  const p = g.attributes.position;
  const r = g.userData.rest;
  for (let i = 0; i < p.count; i++) {
    const x = r[i * 3];
    const z = r[i * 3 + 2];
    const d = Math.max(0, Math.abs(x) / SPAN - 0.03);
    const side = Math.sign(x);
    const a = flap * inv(0, 0.12, d) - bow * d * 2.4;
    const pull = x > 0 ? clamp((d - 0.12) / 0.356) ** 1.9 * tip : 0;
    p.setXYZ(
      i,
      side * (Math.min(Math.abs(x), 0.03 * SPAN) + d * SPAN * Math.cos(a)) - side * pull * 0.22,
      d * SPAN * Math.sin(a) + pull,
      z + Math.abs(a) * d * 0.12,
    );
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}
