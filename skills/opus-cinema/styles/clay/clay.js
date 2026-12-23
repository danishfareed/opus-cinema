// Plasticine: a surface that remembers fingers, and shapes you can squash, bend and roll.
// Everything is posed from a rest shape, so any drawing can be asked for in any order.
import { THREE } from 'opus/props.js';
import { hash } from 'opus';

// Each cell of space may hold one press of a finger: a shallow dent with ridges around it.
// Only some presses change from one drawing to the next, because an animator only touches some of the clay.
const PRESS = /* glsl */ `
  varying vec3 vRest;
  uniform float uDrawing, uCell, uRidge, uDepth;
  uniform vec3 uStain;
  uniform mat3 normalMatrix;
  float h1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 h3(vec3 p){ return vec3(h1(p), h1(p + 17.3), h1(p + 41.9)); }
  float soft(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
    return mix(mix(mix(h1(i), h1(i+vec3(1,0,0)), f.x), mix(h1(i+vec3(0,1,0)), h1(i+vec3(1,1,0)), f.x), f.y),
      mix(mix(h1(i+vec3(0,0,1)), h1(i+vec3(1,0,1)), f.x), mix(h1(i+vec3(0,1,1)), h1(i+vec3(1,1,1)), f.x), f.y), f.z);
  }
  // height of one press at q, measured from its own centre
  float finger(vec3 q, vec3 r){
    vec3 axis = normalize(r - .5 + .001), side = normalize(cross(axis, vec3(.3, 1., .2)));
    float a = dot(q, axis), b = dot(q, side), c = dot(q, cross(axis, side));
    float d = length(vec3(a * .72, b, c)), m = smoothstep(.55, .12, d);
    float loop = length(vec2(a * .55 + .16 + .05 * sin(b * 9. + r.x * 6.), b)) + .3 * c;
    return m * (-.5 + d * .6) + uRidge * m * sin(loop * 128.) * .011;
  }
  float clayHeight(vec3 p, vec3 mid, vec3 r, float on){
    return on * finger(p - mid, r) + .16 * soft(p.yzx * 1.3 + p * .7 + 9.) + .05 * soft(p * 4.1 + p.zxy * 2.);
  }
  vec4 clay(vec3 rest){                                   // xyz: slope, w: height
    vec3 p = rest / uCell, base = floor(p), mid = base, r = vec3(0.); float best = 9., next = 9., on = 0.;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 c = base + vec3(x, y, z); float hold = 2. + floor(5. * h1(c + 3.1));
      vec3 k = h3(c + 7.7 * floor((uDrawing + 11. * h1(c)) / hold)), m = c + .2 + .6 * k; float d = distance(p, m);
      if (d < best) { next = best; best = d; mid = m; r = k; on = step(.3, k.z); } else next = min(next, d);
    }
    on *= smoothstep(0., .22, next - best);               // a mark fades out before the next one begins
    vec2 e = vec2(.012, 0.); float h = clayHeight(p, mid, r, on);
    return vec4(vec3(clayHeight(p + e.xyy, mid, r, on), clayHeight(p + e.yxy, mid, r, on),
      clayHeight(p + e.yyx, mid, r, on)) - h, h * e.x) / e.x;
  }
  vec4 press;`;

/** color: the lump it came from. cell: size of a finger in scene units. stain: colour picked up from the next lump. */
export function clayMaterial(color, { cell = 0.2, depth = 0.36, ridge = 1.3, stain = color, gloss = 0.5 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: gloss,
    specularIntensity: 0.55,
    side: THREE.DoubleSide,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.35),
  });
  const u = {
    uDrawing: { value: 0 },
    uCell: { value: cell },
    uDepth: { value: depth },
    uRidge: { value: ridge },
    uStain: { value: new THREE.Color(stain) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace(
      'void main() {',
      'attribute vec3 rest; varying vec3 vRest;\nvoid main() { vRest = rest;',
    );
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', PRESS + '\nvoid main() {')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        press = clay(vRest);
        diffuseColor.rgb *= 1. + .12 * clamp(press.w, -.6, .5);                       // oil and dirt sit in the dents
        diffuseColor.rgb = mix(diffuseColor.rgb, uStain, .5 * smoothstep(.8, .9, soft(vRest / uCell * 1.3 + 50.)));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 slope = normalMatrix * press.xyz * uDepth;
        normal = normalize(normal - (slope - dot(slope, normal) * normal));`,
      );
  };
  return Object.assign(m, { drawing: u.uDrawing });
}

/** A slab with thumbed-round edges and enough points to be bent. */
export function slabOf(w, h, d, r) {
  const g = new THREE.BoxGeometry(w, h, d, 60, 28, 10),
    P = g.attributes.position,
    half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)],
      core = p.map((v, a) => Math.max(-half[a], Math.min(half[a], v)));
    const out = p.map((v, a) => v - core[a]),
      l = Math.hypot(...out) || 1;
    P.setXYZ(i, ...core.map((v, a) => v + (out[a] / l) * r));
  }
  return g;
}

/** Slow lumps, so nothing is a perfect cylinder. Returns -1..1. */
const lump = (x, y, z, s) =>
  (Math.sin(x * 5.1 + s * 1.7) * Math.sin(y * 4.3 + s * 2.9 + 1) +
    Math.sin(z * 6.7 + s * 0.9 + 2) * Math.sin(x * 3.1 - y * 7.9 + s)) /
  2;

/** A mesh that keeps its rest shape. pose(fn, drawing) moves every point; the clay also shifts a little by itself. */
export function sculpt(geometry, material, { lumps = 0.012, boil = 0.0035, seed = 1 } = {}) {
  const rest = geometry.attributes.position.clone();
  for (let i = 0; i < rest.count; i++) {
    // hand-made first: push the ideal shape around once
    const [x, y, z] = [rest.getX(i), rest.getY(i), rest.getZ(i)];
    rest.setXYZ(
      i,
      x + lumps * lump(y, z, x, seed),
      y + lumps * 0.6 * lump(z, x, y, seed + 5),
      z + lumps * lump(x, y, z, seed + 9),
    );
  }
  geometry.setAttribute('rest', rest);
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  const P = geometry.attributes.position,
    p = [0, 0, 0];
  m.pose = (fn, drawing = 0) => {
    material.drawing.value = drawing;
    const s = seed + 13 * Math.floor(hash(drawing, seed) * 97);
    for (let i = 0; i < rest.count; i++) {
      const x = rest.getX(i),
        y = rest.getY(i),
        z = rest.getZ(i),
        b = boil * lump(x * 1.3, y * 1.3, z * 1.3, s);
      p[0] = x * (1 + b * 3) + b;
      p[1] = y * (1 + b * 2);
      p[2] = z * (1 + b * 3) + b;
      const q = fn ? fn(p) : p;
      P.setXYZ(i, q[0], q[1], q[2]);
    }
    P.needsUpdate = true;
    geometry.computeVertexNormals();
    return m;
  };
  return m.pose(null, 0);
}

/** A rolled sausage along points, thinner or fatter by `radius(k)`, with round ends. Pose it again with set(points). */
export function roll(points, radius, material, { rings = 44, sides = 18, seed = 1, closed = false } = {}) {
  const geo = new THREE.BufferGeometry(),
    n = (rings + 1) * (sides + 1),
    index = [],
    R = typeof radius === 'function' ? radius : () => radius;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  geo.setIndex(index);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.set = (pts, drawing = 0, width = R) => {
    material.drawing.value = drawing;
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(...p)),
      closed,
      'centripetal',
    );
    const len = curve.getLength(),
      P = geo.attributes.position,
      Q = geo.attributes.rest,
      up = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= rings; i++) {
      // rings crowd towards the ends, where the radius closes like a hemisphere
      const k = closed ? i / rings : (1 - Math.cos((i / rings) * Math.PI)) / 2,
        c = curve.getPointAt(k),
        t = curve.getTangentAt(k);
      const a = up.clone().cross(t).normalize(),
        b = t.clone().cross(a),
        r0 = width(k);
      const end = closed ? 1 : Math.sqrt(1 - (1 - Math.min(1, (Math.min(k, 1 - k) * len) / r0)) ** 2);
      for (let j = 0; j <= sides; j++) {
        const w = (j / sides) * Math.PI * 2,
          v = i * (sides + 1) + j,
          s = seed + (drawing % 7) * 3;
        const r =
          r0 *
          end *
          (1 +
            0.05 * lump(k * 4 * len, Math.cos(w), Math.sin(w), seed) +
            0.012 * lump(k * 9, Math.cos(w), Math.sin(w), s));
        P.setXYZ(
          v,
          c.x + r * (a.x * Math.cos(w) + b.x * Math.sin(w)),
          c.y + r * (a.y * Math.cos(w) + b.y * Math.sin(w)),
          c.z + r * (a.z * Math.cos(w) + b.z * Math.sin(w)),
        );
        Q.setXYZ(v, r0 * Math.cos(w) + seed, k * len, r0 * Math.sin(w)); // finger marks travel with the clay
      }
    }
    P.needsUpdate = Q.needsUpdate = true;
    geo.computeVertexNormals();
    return m;
  };
  return m.set(points, 0);
}
