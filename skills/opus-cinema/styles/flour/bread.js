// The bakery. Every loaf is one closed skin, pushed in and out by the things that really shape bread:
// oven spring, blisters, the baker's blade, the way a cut bursts open. 1 unit = 10 cm.
// Each vertex also carries how baked it is, how much flour sits on it and how much crumb is showing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, lerp } from 'opus';
import { skin } from 'opus/props.js';

// ------------------------------------------------------------------ noise in three dimensions
const H = (() => {
  const r = rng(77),
    a = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) a[i] = r();
  return a;
})();
const h3 = (x, y, z) => H[(x * 73 + y * 971 + z * 2801 + ((x * z) ^ (y * 31))) & 4095];
export function n3(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let f = x - i,
    g = y - j,
    h = z - k;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  h = h * h * (3 - 2 * h);
  const a = h3(i, j, k),
    b = h3(i + 1, j, k),
    c = h3(i, j + 1, k),
    d = h3(i + 1, j + 1, k);
  const e = h3(i, j, k + 1),
    l = h3(i + 1, j, k + 1),
    m = h3(i, j + 1, k + 1),
    o = h3(i + 1, j + 1, k + 1);
  return lerp(lerp(lerp(a, b, f), lerp(c, d, f), g), lerp(lerp(e, l, f), lerp(m, o, f), g), h);
}
const s3 = (x, y, z) => n3(x, y, z) * 2 - 1;
const step = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};

// ------------------------------------------------------------------ a closed skin
/** base(u, v) → [x,y,z]; push(p, n, u, v) → { d, bake, flour, cut }. What would sink into the counter is flattened by it. */
function loaf(base, push, size) {
  const g = skin(
      base,
      (p, n, u, v) => {
        const r = push(p, n, u, v);
        return { d: r.d, coat: [r.bake, r.flour, r.cut] };
      },
      size,
    ),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < 0.004) P.setY(i, 0.004);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ the blade
/** cuts: [{ a:[x,z], b:[x,z], w, bend, ear }] → how deep, how raised, how bare at (x, z) */
function blade(cuts, x, z, seed) {
  let best = { d: 0, bake: 0, cut: 0 },
    inside = 0;
  for (const [i, c] of cuts.entries()) {
    const dx = c.b[0] - c.a[0],
      dz = c.b[1] - c.a[1],
      L = Math.hypot(dx, dz);
    let s = ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / (L * L);
    let side = ((x - c.a[0]) * -dz + (z - c.a[1]) * dx) / L;
    side -= (c.bend ?? 0) * (1 - (2 * s - 1) ** 2);
    side += 0.035 * s3(x * 9 + i * 7, seed, z * 9) * (c.w / 0.2);
    if (s < -0.15 || s > 1.15) continue;
    const taper = Math.sqrt(Math.max(0, 1 - Math.abs(2 * s - 1) ** 2.6)),
      w = c.w * taper + 1e-4;
    const e = Math.abs(side) / w;
    if (taper <= 0 || e > 2.4) continue;
    const open = step(1.0, 0.8, e);
    // stretched crumb: threads that run across the opening
    const pull = s3(s * L * 16, seed + i, (side / w) * 2.2) * 0.5 + s3(s * L * 42, seed + 3, (side / w) * 5) * 0.3;
    const depth = open * (-c.w * 0.95 + c.w * 0.62 * (1 - e * e) + c.w * 0.2 * pull);
    const lift = (c.ear ?? 0.5) * (side > 0 ? 1.5 : 0.6);
    const lip =
      Math.exp(-(((e - 1.14) / 0.2) ** 2)) * c.w * 0.55 * lift * taper * (0.75 + 0.5 * n3(s * L * 7, seed, 3));
    if (open >= inside) {
      inside = open;
      best.cut = Math.max(best.cut, open * (1.02 - 0.55 * e * e + 0.4 * pull));
    }
    best.d = open > 0.02 ? Math.min(best.d, depth) : best.d;
    if (inside < 0.05) best.d = Math.max(best.d, lip);
    best.bake = Math.max(best.bake, Math.exp(-(((e - 1.1) / 0.2) ** 2)) * taper * (0.3 + 0.28 * lift));
  }
  return best;
}
const blisters = (p, k) => {
  const b = Math.max(0, n3(p[0] * k, p[1] * k, p[2] * k) - 0.62) * 2.6;
  return b * b;
};

// ------------------------------------------------------------------ shapes
/** A round loaf. R radius, h height, rings = flour rings left by the proofing basket. */
export function boule({
  R = 0.9,
  h = 0.86,
  cuts = [],
  rings = 0,
  dust = 0.5,
  seed = 1,
  oval = 1,
  nu = 300,
  nv = 420,
  bake = 0,
} = {}) {
  const o = seed * 13.7;
  return loaf(
    (u, v) => {
      const th = u * Math.PI,
        ph = v * Math.PI * 2,
        lump = 1 + 0.035 * Math.sin(ph * 2 + o) + 0.025 * Math.sin(ph * 3 + o * 2);
      const r = R * Math.sin(th) ** 0.82 * lump,
        c = Math.cos(th),
        y = c > 0 ? h * R * c ** 0.92 : 0.36 * R * c;
      return [r * Math.cos(ph) * oval, Math.max(0, y + 0.23 * R), -r * Math.sin(ph)];
    },
    (p, n) => {
      const q = p.map((v) => v / R + o),
        top = clamp((p[1] / R - 0.35) / 0.8),
        k = blade(cuts, p[0], p[2], o);
      const big = s3(q[0] * 1.3, q[1] * 1.3, q[2] * 1.3),
        mid = s3(q[0] * 4, q[1] * 4, q[2] * 4);
      const skinny = 1 - clamp(k.cut * 1.4);
      const d =
        R * (0.05 * big + 0.012 * mid + skinny * (0.02 * blisters(q, 13) + 0.012 * blisters(q, 27))) +
        k.d * step(0.0, 0.25, n[1]);
      const rr = Math.hypot(p[0] / oval, p[2]) / R,
        wob = 0.05 * s3(q[0] * 3, q[1], q[2] * 3);
      let flour = dust * (0.55 + 0.5 * mid) * step(-0.1, 0.7, n[1]);
      if (rings)
        flour = Math.max(
          flour * 0.5,
          0.95 *
            step(0.35, 0.95, Math.sin((rr + wob * 0.6) * rings * 6.283) * 0.5 + 0.5 + 0.1 * mid) *
            step(1.02, 0.8, rr) *
            step(0.1, 0.2, rr) *
            (0.45 + 0.75 * n3(q[0] * 2.2, q[1] * 2.2, q[2] * 2.2)),
        );
      return {
        d: d + (rings ? R * 0.012 * Math.sin(rr * rings * 6.283) * skinny * step(1, 0.7, rr) : 0),
        bake: 0.42 + bake + 0.2 * top + 0.3 * mid * 0.6 + 0.2 * big + k.bake * 0.6 - 0.25 * step(0.35, 0.05, p[1] / R),
        flour: flour * (1 - clamp(k.cut * 1.2)) * (1 - 0.5 * k.bake),
        cut: k.cut,
      };
    },
    { nu, nv },
  );
}

/** A long loaf lying along x: batard, baguette, little roll. */
export function long({
  L = 2.4,
  r = 0.55,
  h = 0.86,
  blunt = 2.6,
  cuts = [],
  dust = 0.5,
  seed = 1,
  nu = 420,
  nv = 300,
  bake = 0,
  bow = 0,
} = {}) {
  const o = seed * 9.1;
  return loaf(
    (u, v) => {
      const s = -Math.cos(u * Math.PI),
        a = v * Math.PI * 2,
        w = r * (1 - Math.abs(s) ** blunt) ** 0.55 * (1 + 0.05 * Math.sin(s * 5 + o));
      const c = Math.cos(a),
        y = c > 0 ? h * w * 1.25 * c ** 0.95 : 0.4 * w * c;
      return [(s * L) / 2, Math.max(0, y + 0.36 * w), w * Math.sin(a) + bow * (1 - s * s)];
    },
    (p, n) => {
      const q = p.map((v) => v / 0.7 + o),
        top = clamp((p[1] / r - 0.35) / 0.9),
        k = blade(cuts, p[0], p[2], o);
      const big = s3(q[0] * 1.3, q[1] * 1.3, q[2] * 1.3),
        mid = s3(q[0] * 4, q[1] * 4, q[2] * 4),
        skinny = 1 - clamp(k.cut * 1.4);
      return {
        d:
          r * (0.05 * big + 0.016 * mid + skinny * (0.026 * blisters(q, 12) + 0.016 * blisters(q, 25))) +
          k.d * step(0.0, 0.25, n[1]),
        bake:
          0.42 +
          bake +
          0.2 * top +
          0.18 * mid +
          0.2 * big +
          k.bake * 0.6 +
          0.25 * step(0.8, 1, Math.abs(p[0]) / (L / 2)) -
          0.25 * step(0.35, 0.05, p[1] / r),
        flour: dust * (0.55 + 0.5 * mid) * step(-0.1, 0.7, n[1]) * (1 - clamp(k.cut * 1.2)) * (1 - 0.5 * k.bake),
        cut: k.cut,
      };
    },
    { nu, nv },
  );
}

/** A croissant: a tapering roll on an arc, wrapped in overlapping sheets that end in dark edges. */
export function croissant({
  arc = 104,
  R = 0.62,
  r = 0.5,
  wraps = 3.4,
  seed = 1,
  nu = 620,
  nv = 260,
  bake = 0,
  dust = 0,
} = {}) {
  const o = seed * 5.3,
    A = (arc * Math.PI) / 180;
  const wrap = (s, a) => {
    // distance from the middle, counted in sheets; edges lean, so they read as wound
    const x = Math.abs(s) * wraps + 0.5 + 0.3 * Math.cos(a) * (s < 0 ? 1 : 0.8) + 0.06 * s3(a * 2 + o, s * 3, 1);
    return { n: Math.floor(x), f: x - Math.floor(x) };
  };
  return loaf(
    (u, v) => {
      const s = u * 2 - 1,
        a = v * Math.PI * 2,
        w =
          r *
          (Math.cos((s * Math.PI) / 2) ** 0.8 * 0.93 + 0.07) *
          (Math.abs(s) > 0.985 ? Math.sqrt(Math.max(0, (1 - Math.abs(s)) / 0.015)) : 1);
      const t = s * A,
        c = Math.cos(a),
        out = Math.sin(a) * w,
        y = c > 0 ? 1.02 * w * c ** 0.95 : 0.55 * w * c;
      const rad = R + out + 0.12 * s * s;
      return [Math.sin(t) * rad, Math.max(0, y + 0.45 * w), -Math.cos(t) * rad + R * 0.55];
    },
    (p, n, u, v) => {
      const s = u * 2 - 1,
        a = v * Math.PI * 2,
        { n: sheet, f } = wrap(s, a),
        thick = r * (1.05 - 0.75 * Math.abs(s));
      const swell = 0.035 + 0.12 * step(0, 0.55, f) + 0.02 * f,
        edge = step(0.985, 0.93, f); // each sheet swells, then stops
      const line = s3(f * 13 + sheet * 5, a * 1.6 + o, sheet) * 0.5 + s3(f * 34 + sheet * 9, a * 3 + o, 2) * 0.5; // the leaves of butter dough
      const q = p.map((x) => x * 3 + o),
        mid = s3(...q);
      const torn = Math.max(0, s3(q[0] * 5, q[1] * 5, q[2] * 5) - 0.35);
      return {
        d: thick * (swell * edge + 0.02 * line * (0.4 + f) + 0.03 * mid + 0.05 * torn * f),
        bake:
          0.5 +
          bake +
          0.34 * step(0.45, 0.93, f) * edge +
          0.14 * line -
          0.3 * (1 - step(0, 0.3, f)) * edge -
          0.12 * (1 - edge) +
          0.18 * mid +
          0.18 * step(0.72, 1, Math.abs(s)) -
          0.2 * step(0.3, 0.05, p[1]),
        flour: dust * step(0.2, 0.9, n[1]) * (0.5 + 0.6 * mid),
        cut: 0.55 * (1 - step(0, 0.22, f)) * edge * (0.5 + 0.5 * line),
      };
    },
    { nu, nv },
  );
}

/** Scatter seeds over the crown of a loaf. */
export function seeds(
  geo,
  { count = 220, size = 0.028, long: L = 1.8, color = [0.5, 0, 3], above = 0.72, seed = 1 } = {},
) {
  const r = rng(seed),
    P = geo.attributes.position,
    N = geo.attributes.normal,
    out = [],
    up = new THREE.Vector3(0, 1, 0);
  let guard = 0;
  while (out.length < count && guard++ < count * 400) {
    const i = Math.floor(r() * P.count);
    if (N.getY(i) < above - r() * 0.25 || P.getY(i) < 0.3) continue;
    const n = new THREE.Vector3().fromBufferAttribute(N, i),
      g = new THREE.SphereGeometry(size, 9, 7);
    g.scale(L, 0.62, 1);
    g.translate(0, size * 0.32, 0);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3().fromBufferAttribute(P, i),
      new THREE.Quaternion()
        .setFromUnitVectors(up, n)
        .multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * 6.28)),
      new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + 0.4 * r()),
    );
    g.applyMatrix4(m);
    g.deleteAttribute('uv');
    const c = new Float32Array(g.attributes.position.count * 3),
      b = (r() - 0.5) * 0.25;
    for (let k = 0; k < c.length; k += 3) {
      c[k] = color[0] + b;
      c[k + 1] = color[1];
      c[k + 2] = color[2];
    }
    g.setAttribute('coat', new THREE.BufferAttribute(c, 3));
    out.push(g);
  }
  return mergeGeometries([geo, ...out]);
}

// ------------------------------------------------------------------ crust
const GLSL = /* glsl */ `
float bh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float bn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(bh(i), bh(i+vec3(1,0,0)), f.x), mix(bh(i+vec3(0,1,0)), bh(i+vec3(1,1,0)), f.x), f.y), mix(mix(bh(i+vec3(0,0,1)), bh(i+vec3(1,0,1)), f.x), mix(bh(i+vec3(0,1,1)), bh(i+vec3(1,1,1)), f.x), f.y), f.z); }
float bf(vec3 p){ return bn(p)*.5 + bn(p*2.03+7.1)*.27 + bn(p*4.1+3.3)*.15 + bn(p*8.3)*.08; }
vec3 bump3(vec3 vp, vec3 n, float h){ vec3 sx = dFdx(vp), sy = dFdy(vp); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); det *= float(gl_FrontFacing) * 2. - 1.; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
`;
export { GLSL as BREAD_NOISE };
export function crust({ gloss = 0.15, warm = 0 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#fff',
    roughness: 0.6,
    clearcoat: gloss,
    clearcoatRoughness: 0.32,
    specularIntensity: 0.6,
    side: THREE.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 coat; varying vec3 vCoat, vLoaf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = coat; vLoaf = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vCoat, vLoaf; float cFlour, cBare, cH;\n${GLSL}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        { vec3 p = vLoaf; float b = clamp(vCoat.x, 0., 1.3), broad = bf(p*3.1), fine = bn(p*38.), grit = bn(p*95.), dots = smoothstep(.72, .84, bn(p*21.));
          b += (broad-.5)*.85 + (bn(p*9.)-.5)*.22 + (fine-.5)*.16; b += dots*.07; b = clamp(b, 0., 1.25);
          vec3 c = mix(vec3(.84,.58,.27), vec3(.66,.32,.075), smoothstep(.05,.40,b));
          c = mix(c, vec3(.36,.125,.024), smoothstep(.36,.78,b)); c = mix(c, vec3(.085,.027,.010), smoothstep(.76,1.2,b));
          cBare = smoothstep(.25,.7, vCoat.z + (fine-.5)*.5 + (broad-.5)*.3);
          vec3 crumb = mix(vec3(.86,.62,.32), vec3(.62,.30,.085), smoothstep(.35,.75, broad*.6 + fine*.4)); crumb = mix(vec3(.40,.15,.032), crumb, smoothstep(.45, .95, vCoat.z + (fine-.5)*.35)); c = mix(c, crumb, cBare*.92);
          cFlour = smoothstep(.36,.66, vCoat.y + (bn(p*17.)-.5)*.42 + (fine-.5)*.34 + (grit-.5)*.4) * step(.02, vCoat.y);
          c = mix(c, vec3(.83,.77,.68), cFlour*.86);
          if (vCoat.z > 2.) { c = vCoat.z > 4. ? vec3(.018,.02,.026) : mix(vec3(.70,.50,.26), vec3(.86,.72,.48), vCoat.x); cBare = .4; cFlour = 0.; }
                    cH = (fine*.5 + grit*.28*(1.+cFlour) + bn(p*210.)*.12) * mix(.008, .014, cBare) + cFlour*.004;
          diffuseColor.rgb *= c; }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(mix(.5, .72, bn(vLoaf*24.)), .95, max(cFlour, cBare*.7));',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n normal = bump3(-vViewPosition, normal, cH);',
      )
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\n clearcoatNormal = normal;\n#endif',
      )
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= (1. - cFlour) * (1. - cBare);\n#endif',
      );
  };
  m.customProgramCacheKey = () => 'crust';
  return m;
}
