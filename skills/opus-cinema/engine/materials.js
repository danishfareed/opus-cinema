// Surfaces with believable numbers. Real things are never uniform: every preset takes `wear`, which feeds a
// roughness map of smudges and fine scratches. Perfectly even roughness is the fastest way to look computer-made.
import * as THREE from 'three';
import { hash, lerp, clamp, hex } from './motion.js';

const P = 256; // tileable value-noise lattice
function tileNoise(x, y, period, seed) {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  const h = (a, b) => hash((((a % period) + period) % period) + (((b % period) + period) % period) * 4096, seed);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
export function tileFbm(u, v, { freq = 4, oct = 5, seed = 1, stretch = 1 } = {}) {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let o = 0; o < oct; o++) {
    const f = freq * 2 ** o;
    s += a * tileNoise(u * f, v * Math.max(1, Math.round(f * stretch)), Math.max(1, stretch < 1 ? f : f), seed + o);
    n += a;
    a *= 0.5;
  }
  return s / n;
}
/** Bake a function (u,v) → value or [r,g,b] in 0..1 into a repeating texture. */
export function bake(fn, { size = P * 2, repeat = [1, 1], srgb = false } = {}) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const c = fn(x / size, y / size),
        o = (y * size + x) * 4;
      if (Array.isArray(c)) {
        d[o] = clamp(c[0]) * 255;
        d[o + 1] = clamp(c[1]) * 255;
        d[o + 2] = clamp(c[2]) * 255;
      } else d[o] = d[o + 1] = d[o + 2] = clamp(c) * 255;
      d[o + 3] = 255;
    }
  const t = new THREE.DataTexture(d, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
const baked = new Map();
/** The same surface is baked once, however many things wear it. Each gets its own copy to repeat and turn. */
function once(key, make) {
  if (!baked.has(key)) baked.set(key, make());
  const copy = baked.get(key).clone();
  copy.needsUpdate = true;
  return copy;
}
/** Height function → tangent-space normal map. Give it a `key` when many objects share it, and it's baked only once. */
export function bump(fn, { size = 512, strength = 2, repeat = [1, 1], key } = {}) {
  if (key) {
    const t = once(`bump ${key} ${size} ${strength}`, () => bump(fn, { size, strength }));
    t.repeat.set(...repeat);
    return t;
  }
  const e = 1 / size;
  return bake(
    (u, v) => {
      const dx = (fn(u + e, v) - fn(u - e, v)) * strength * 8,
        dy = (fn(u, v + e) - fn(u, v - e)) * strength * 8,
        l = Math.hypot(dx, dy, 1);
      return [0.5 - dx / l / 2, 0.5 - dy / l / 2, 0.5 + 0.5 / l];
    },
    { size, repeat },
  );
}
export const maps = {
  smudge: (seed = 1, amount = 0.35) =>
    bake((u, v) => {
      const a = tileFbm(u, v, { freq: 3, seed }),
        b = tileFbm(u, v, { freq: 24, oct: 3, seed: seed + 9 });
      return 1 - amount + amount * clamp((a - 0.3) * 1.9) * (0.7 + 0.6 * b);
    }),
  brushed: (seed = 2, amount = 0.4) =>
    bake(
      (u, v) =>
        1 - amount * tileNoise(u * 2, v * 512, 512, seed) * (0.6 + 0.4 * tileNoise(u * 7, v * 160, 512, seed + 1)),
      { size: 1024 },
    ),
  grain:
    (seed = 3) =>
    (u, v) =>
      tileFbm(u, v, { freq: 48, oct: 3, seed }),
  leather:
    (seed = 4) =>
    (u, v) => {
      let d = 9;
      const s = 34,
        x = u * s,
        y = v * s,
        i = Math.floor(x),
        j = Math.floor(y);
      let e = 9;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const p = (((i + a) % s) + s) % s,
            q = (((j + b) % s) + s) % s,
            k = p + q * 97,
            dx = i + a + hash(k, seed) - x,
            dy = j + b + hash(k, seed + 1) - y,
            r = Math.hypot(dx, dy);
          if (r < d) {
            e = d;
            d = r;
          } else if (r < e) e = r;
        }
      return clamp((e - d) * 2.2) ** 0.5;
    },
  wood: (seed = 5, dark = '#4a2a15', light = '#a9713e') =>
    bake(
      (u, v) => {
        const w = tileFbm(u, v, { freq: 2, seed }) * 0.35,
          r = Math.abs(((u * 7 + w * 5 + 0.15 * tileNoise(u * 4, v * 2, 4, seed + 3)) % 1) * 2 - 1),
          f = tileNoise(u * 220, v * 6, 220, seed + 1),
          k = clamp(0.62 * r + 0.38 * f),
          a = hex(dark),
          b = hex(light);
        return a.map((c, i) => lerp(c, b[i], k));
      },
      { size: 1024, srgb: true },
    ),
  marble: (seed = 6, base = '#efece6', vein = '#6d6a66') =>
    bake(
      (u, v) => {
        const w = tileFbm(u, v, { freq: 3, oct: 6, seed }),
          x = Math.abs(tileFbm(u + w * 0.25, v + w * 0.2, { freq: 3, oct: 6, seed: seed + 20 }) - 0.5) * 2,
          k = clamp(1 - x * 9) ** 1.6 * 0.75 + 0.12 * clamp(w - 0.4),
          a = hex(base),
          b = hex(vein);
        return a.map((c, i) => lerp(c, b[i], k));
      },
      { size: 1024, srgb: true },
    ),
  stone: (seed = 7, dark = '#2a2a2c', light = '#6f6c69') =>
    bake(
      (u, v) => {
        const k = clamp(tileFbm(u, v, { freq: 5, oct: 6, seed }) * 1.5 - 0.25),
          a = hex(dark),
          b = hex(light);
        return a.map((c, i) => lerp(c, b[i], k));
      },
      { size: 1024, srgb: true },
    ),
};
for (const kind of ['smudge', 'brushed', 'wood', 'marble', 'stone']) {
  const make = maps[kind];
  maps[kind] = (...how) => once(`${kind} ${JSON.stringify(how)}`, () => make(...how));
}

const METAL = {
  gold: '#f3c56b',
  brass: '#d9b56a',
  copper: '#f0a383',
  bronze: '#a97a4c',
  silver: '#f4f2ec',
  steel: '#c4c6c8',
  titanium: '#8f8a84',
  aluminium: '#e2e4e6',
  chrome: '#d5d8da',
  gunmetal: '#3c4046',
};
const M = (o) => new THREE.MeshPhysicalMaterial(o);
const worn = (rough, wear, seed, map) =>
  wear > 0
    ? { roughness: Math.min(1, rough * (1 + wear)), roughnessMap: map ?? maps.smudge(seed, 0.35 + wear * 0.4) }
    : { roughness: rough };

export const mat = {
  metal: (kind = 'steel', { rough = 0.22, wear = 0.4, brushed = false, seed = 1 } = {}) =>
    M({
      color: METAL[kind] ?? kind,
      metalness: 1,
      ...worn(rough, wear, seed, brushed ? maps.brushed(seed) : null),
      ...(brushed ? { anisotropy: 0.7 } : {}),
    }),
  /** Solid glass. thickness is for the fast camera; the path tracer uses the real geometry. */
  glass: ({ color = '#ffffff', ior = 1.52, rough = 0, tint = '#ffffff', depth = 1, thickness = 0.2 } = {}) =>
    M({
      color,
      transmission: 1,
      ior,
      roughness: rough,
      thickness,
      attenuationColor: tint,
      attenuationDistance: depth,
      specularIntensity: 1,
    }),
  liquid: ({ color = '#e8a23c', depth = 0.05, ior = 1.36 } = {}) =>
    M({
      color: '#ffffff',
      transmission: 1,
      ior,
      roughness: 0,
      thickness: 0.1,
      attenuationColor: color,
      attenuationDistance: depth,
    }),
  plastic: (color = '#e9e9ea', { rough = 0.38, wear = 0.25, seed = 2 } = {}) =>
    M({ color, metalness: 0, ior: 1.46, ...worn(rough, wear, seed) }),
  gloss: (color = '#0d0d0f', { wear = 0.15, seed = 3 } = {}) =>
    M({ color, metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04 + wear * 0.12 }),
  rubber: (color = '#191a1c', { seed = 4 } = {}) =>
    M({
      color,
      roughness: 0.82,
      specularIntensity: 0.5,
      normalMap: bump(maps.grain(seed), { strength: 0.35, repeat: [6, 6], key: `grain ${seed}` }),
    }),
  ceramic: (color = '#f2efe9', { rough = 0.18 } = {}) =>
    M({ color, roughness: 0.55, clearcoat: 0.9, clearcoatRoughness: rough }),
  leather: (color = '#5b3620', { seed = 5, scale = 3 } = {}) =>
    M({
      color,
      ...worn(0.52, 0.3, seed),
      normalMap: bump(maps.leather(seed), { strength: 0.5, repeat: [scale, scale], key: `leather ${seed}` }),
    }),
  fabric: (color = '#3a3f4a', { sheen = 0.6, seed = 6, scale = 12 } = {}) =>
    M({
      color,
      roughness: 0.95,
      sheen,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.4),
      normalMap: bump(
        (u, v) => 0.5 + 0.25 * Math.sin(u * 6.2832 * 32) * Math.cos(v * 6.2832 * 32) + 0.2 * maps.grain(seed)(u, v),
        { strength: 0.4, repeat: [scale, scale], key: `weave ${seed}` },
      ),
    }),
  wood: ({ seed = 7, rough = 0.5, repeat = [1, 1], dark, light, varnish = 0.2 } = {}) => {
    const map = maps.wood(seed, dark, light);
    map.repeat.set(...repeat);
    return M({ map, roughness: rough, clearcoat: varnish, clearcoatRoughness: 0.25 });
  },
  marble: ({ seed = 8, repeat = [1, 1], base, vein } = {}) => {
    const map = maps.marble(seed, base, vein);
    map.repeat.set(...repeat);
    return M({ map, roughness: 0.16, clearcoat: 0.4, clearcoatRoughness: 0.08 });
  },
  stone: ({ seed = 9, repeat = [1, 1], wet = 0, dark, light } = {}) => {
    const map = maps.stone(seed, dark, light);
    map.repeat.set(...repeat);
    return M({
      map,
      ...worn(lerp(0.88, 0.22, wet), 0.5, seed),
      normalMap: bump((u, v) => tileFbm(u, v, { freq: 10, oct: 5, seed }), {
        strength: lerp(1.4, 0.5, wet),
        repeat,
        key: `rock ${seed}`,
      }),
    });
  },
  paper: (color = '#f3eee3', { seed = 10 } = {}) =>
    M({
      color,
      roughness: 0.96,
      specularIntensity: 0.25,
      normalMap: bump(maps.grain(seed), { strength: 0.15, repeat: [4, 4], key: `grain ${seed}` }),
    }),
  wax: (color = '#f1e4c8') =>
    M({
      color,
      roughness: 0.42,
      transmission: 0.15,
      thickness: 0.4,
      attenuationColor: '#e9a65c',
      attenuationDistance: 0.25,
    }),
  screen: (texture, { nits = 1.6 } = {}) =>
    new THREE.MeshPhysicalMaterial({
      color: '#000',
      roughness: 0.12,
      specularIntensity: 0.3,
      emissive: '#fff',
      emissiveMap: texture,
      emissiveIntensity: nits,
    }),
  glow: (color = '#ffffff', power = 6) =>
    new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: power }),
};
