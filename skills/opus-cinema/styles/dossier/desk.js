// Paper and the things that touch it. A sheet lies flat on the desk (x to the right, z towards us); one unit is ten centimetres.
// Everything on a sheet is drawn in page coordinates: 0, 0 is its top left corner.
import { THREE, mesh, block, lathe, canvasTexture } from 'opus/props.js';
import { mat, bump, maps, tileFbm } from 'opus/materials.js';
import { rng, hash, noise, clamp, lerp } from 'opus';

/** 512 px of paper surface, light on top and dark in the valleys, that repeats without a seam. */
function grainTile(seed) {
  const n = 512,
    c = Object.assign(document.createElement('canvas'), { width: n, height: n }),
    x = c.getContext('2d'),
    im = x.createImageData(n, n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = j / n,
        h =
          0.5 * tileFbm(u, v, { freq: 70, oct: 2, seed }) +
          0.5 * tileFbm(u, v, { freq: 24, oct: 3, seed: seed + 4, stretch: 2 });
      const g = 150 + 105 * clamp(h * 1.6 - 0.3);
      im.data.set([g, g, g, 255], (j * n + i) * 4);
    }
  x.putImageData(im, 0, 0);
  return c;
}
/** A smooth curve through points, as a list of n + 1 points. */
export function curve(points, n = 120) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, 0, y)));
  return c.getPoints(n).map((p) => [p.x, p.z]);
}
/** A ring drawn by a hand in a hurry: it does not close, it overshoots. */
export const ring = (x, y, rx, ry, seed = 1) =>
  curve(
    [...Array(15)].map((_, i) => {
      const a = -2.2 + (i / 12) * Math.PI * 2,
        r = 1 + 0.05 * noise(i * 0.8, seed) + 0.012 * i;
      return [x + rx * r * Math.cos(a), y + ry * r * Math.sin(a)];
    }),
    160,
  );

export class Sheet {
  /** w, h in units. detail: pixels per unit. bend(x, y): how far the paper stands off the desk at a point of the page. */
  constructor(w, h, { detail = 1500, bend = () => 0.012, color = '#d9cdb2', seed = 1, thick = 0.004 } = {}) {
    Object.assign(this, { w, h, detail, bend, color, seed, chars: [], timed: [], group: new THREE.Group() });
    const make = () =>
      Object.assign(document.createElement('canvas'), {
        width: Math.round(w * detail),
        height: Math.round(h * detail),
      }).getContext('2d');
    this.ink = make();
    this.dent = make();
    this.dent.fillStyle = '#fff';
    this.dent.fillRect(0, 0, 1e5, 1e5);
    this.thick = thick;
  }
  /** Typewriter: every letter on its own square, a little off, struck a little harder or softer. times: when each one lands. */
  type(text, x, y, size, { times = null, font = 'Special Elite', color = '#0d0b0c', pitch = 0.62 } = {}) {
    [...text].forEach((ch, i) => {
      if (ch === ' ') return;
      const n = this.chars.length + this.timed.length + 1,
        j = (k) => hash(n * 7 + k, this.seed) - 0.5,
        d = this.detail;
      const cx = x + (i + 0.5) * size * pitch,
        cy = y;
      for (const [c, dent] of [
        [this.ink, false],
        [this.dent, true],
      ]) {
        if (dent && times) continue;
        c.save();
        c.translate(cx * d, (cy + j(1) * size * 0.035) * d);
        c.rotate(j(2) * 0.035);
        c.font = `${size * d}px "${font}"`;
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        if (dent) c.filter = `blur(${size * d * 0.02}px)`;
        c.globalAlpha = dent ? 0.6 : 0.88 + 0.12 * hash(n, 3);
        c.fillStyle = dent ? '#000' : color;
        c.fillText(ch, 0, 0);
        if (!dent) {
          c.globalAlpha = 0.5;
          c.fillText(ch, size * d * 0.014, size * d * 0.01);
        }
        c.restore();
      }
      // a letter with a time of its own may not show any part of its neighbour, so its patch is exactly one square wide
      const wide = size * (times ? pitch : 0.9);
      (times ? this.timed : this.chars).push({
        x: cx - wide / 2,
        y: cy - size,
        s: wide,
        h: size * 1.35,
        t: times?.[i] ?? -1,
      });
    });
    return this;
  }
  /** Anything else that is on the page from the start: rules, prints, boxes. area: the part of the page it covers. */
  draw(fn, [x, y, s, h] = [0, 0, this.w, this.h]) {
    const c = this.ink;
    c.save();
    c.scale(this.detail, this.detail);
    fn(c);
    c.restore();
    this.chars.push({ x, y, s, h, t: -1 });
    return this;
  }

  /** Turn the drawings into paper. After this only strokes and pose() may be used. */
  build() {
    const { w, h, detail, group } = this,
      r = rng(this.seed),
      W = this.ink.canvas.width,
      H = this.ink.canvas.height;
    this.ink.globalCompositeOperation = 'destination-out'; // a ribbon that has seen some use
    for (let i = 0; i < w * h * 9000; i++) {
      this.ink.fillStyle = `rgba(0,0,0,${r.range(0.1, 0.6)})`;
      const s = (r.range(0.4, 1.5) * detail) / 1000;
      this.ink.fillRect(r() * W, r() * H, s * r.range(1, 3), s);
    }
    const tooth = this.dent;
    tooth.globalAlpha = 1;
    tooth.save();
    tooth.scale(detail / 1500, detail / 1500);
    tooth.globalCompositeOperation = 'multiply'; // tooth, for a light that comes in low
    tooth.fillStyle = tooth.createPattern(grainTile(this.seed), 'repeat');
    tooth.fillRect(0, 0, w * 1500, h * 1500);
    tooth.restore();
    const flat = (c, srgb) => {
      const t = new THREE.CanvasTexture(c.canvas);
      t.anisotropy = 16;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };
    const stock = canvasTexture(512, 512, (x) => {
      x.fillStyle = this.color;
      x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 160; i++) {
        const s = r.range(20, 120),
          a = r() * 512,
          b = r() * 512,
          g = x.createRadialGradient(a, b, 0, a, b, s);
        g.addColorStop(0, `rgba(120,86,40,${r.range(0.01, 0.045)})`);
        g.addColorStop(1, 'rgba(120,86,40,0)');
        x.fillStyle = g;
        x.fillRect(a - s, b - s, 2 * s, 2 * s);
      }
    });
    const paper = new THREE.MeshPhysicalMaterial({
      map: stock,
      bumpMap: flat(tooth),
      bumpScale: 1.6,
      roughness: 0.93,
      specularIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    group.add(mesh(this.patch(0, 0, w, h, 60, 0), paper));
    const wet = new THREE.MeshPhysicalMaterial({
      map: flat(this.ink, true),
      transparent: true,
      roughness: 0.7,
      specularIntensity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const layer = (list) => {
      const m = mesh(this.patches(list), wet, { cast: false });
      m.renderOrder = 1;
      group.add(m);
      return m;
    };
    if (this.chars.length)
      layer([{ x: 0, y: 0, s: w, h }].slice(0, this.timed.length ? 0 : 1).concat(this.timed.length ? this.chars : []));
    if (this.timed.length) this.live = layer(this.timed);
    return this;
  }
  /** Part of the page as a mesh that follows the bend. */
  patch(x, y, w, h, n, lift = 0.0006) {
    const g = new THREE.PlaneGeometry(w, h, n, n),
      p = g.attributes.position,
      uv = g.attributes.uv;
    g.rotateX(-Math.PI / 2);
    for (let i = 0; i < p.count; i++) {
      const px = x + w / 2 + p.getX(i),
        py = y + h / 2 + p.getZ(i);
      uv.setXY(i, px / this.w, 1 - py / this.h);
      p.setXYZ(i, px, this.bend(px, py) + lift, py);
    }
    g.computeVertexNormals();
    return g;
  }
  patches(list) {
    const parts = list.map((c) => this.patch(c.x, c.y, c.s, c.h, list.length > 1 ? 1 : 60)),
      g = new THREE.BufferGeometry(),
      pos = [],
      uv = [],
      nor = [],
      idx = [];
    for (const p of parts) {
      const base = pos.length / 3;
      pos.push(...p.attributes.position.array);
      uv.push(...p.attributes.uv.array);
      nor.push(...p.attributes.normal.array);
      idx.push(...[...p.index.array].map((i) => i + base));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }
  /** A line that can be drawn on: wax, marker, ink. Returns { show(k), at(k) }, at() being the place where the tip is. */
  stroke(points, width, material, { lift = 0.0012, order = 2 } = {}) {
    const pos = [],
      uv = [],
      idx = [],
      nor = [];
    let run = 0;
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)],
        [bx, by] = points[Math.min(points.length - 1, i + 1)],
        l = Math.hypot(bx - ax, by - ay) || 1,
        nx = -(by - ay) / l,
        ny = (bx - ax) / l;
      if (i) run += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
      const half = (width / 2) * (0.82 + 0.18 * noise(i * 0.11, 5));
      for (const s of [-1, 1]) {
        pos.push(x + nx * half * s, this.bend(x, y) + lift, y + ny * half * s);
        uv.push(run / width / 4, (s + 1) / 2);
        nor.push(0, 1, 0);
      }
      if (i) {
        const k = i * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const m = mesh(g, material, { cast: false });
    m.renderOrder = order;
    this.group.add(m);
    const n = points.length - 1;
    return {
      mesh: m,
      show: (k) => g.setDrawRange(0, 6 * Math.round(clamp(k) * n)),
      at: (k) => {
        const u = clamp(k) * n,
          i = Math.min(n - 1, Math.floor(u));
        return [0, 1].map((a) => lerp(points[i][a], points[i + 1][a], u - i));
      },
    };
  }
  /** Page coordinates to the world, through wherever the sheet has been put. */
  world([x, y], up = 0) {
    this.group.updateMatrixWorld();
    return new THREE.Vector3(x, this.bend(x, y) + up, y).applyMatrix4(this.group.matrixWorld).toArray();
  }
  pose(t) {
    if (this.live) this.live.geometry.setDrawRange(0, 6 * this.timed.filter((c) => c.t <= t).length);
  }
}

/** Coloured pencil: wax that catches the tops of the paper and misses the valleys. */
export function wax(color = '#8c0604') {
  const r = rng(31),
    t = canvasTexture(1024, 128, (x) => {
      x.clearRect(0, 0, 1024, 128);
      const c = new THREE.Color(color).getStyle();
      for (let i = 0; i < 9000; i++) {
        const v = r(),
          y = 64 + (v - 0.5) * 118 * (0.6 + 0.4 * r());
        x.fillStyle = c;
        x.globalAlpha = r.range(0.25, 0.95) * (1 - Math.abs(y - 64) / 74);
        x.fillRect(r() * 1024, y, r.range(3, 22), r.range(1, 5));
      }
    });
  t.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshPhysicalMaterial({
    map: t,
    transparent: true,
    roughness: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
}
/** Felt marker: solid, with a dry edge and lines along the pull. */
export function felt() {
  const r = rng(12),
    t = canvasTexture(1024, 256, (x) => {
      x.fillStyle = '#0c0b0d';
      x.fillRect(0, 5, 1024, 246);
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 260; i++) {
        x.globalAlpha = r.range(0.01, 0.05);
        x.fillRect(r() * 1024, r() * 256, r.range(60, 400), r.range(1, 4));
      }
      for (let i = 0; i < 500; i++) {
        x.globalAlpha = r.range(0.2, 0.9);
        const top = r() > 0.5;
        x.fillRect(r() * 1024, top ? 0 : 246, r.range(4, 50), r.range(4, 11));
      }
    });
  t.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshPhysicalMaterial({
    map: t,
    transparent: true,
    roughness: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
  });
}
/** A pencil standing on its point; the origin is the tip. */
export function pencil(color = '#8f0f0c') {
  const g = new THREE.Group(),
    hex = (r0, r1, h, y, m) => mesh(new THREE.CylinderGeometry(r1, r0, h, 6), m, { pos: [0, y + h / 2, 0] });
  g.add(
    mesh(
      lathe(
        [
          [0.0001, 0],
          [0.004, 0.004],
          [0.011, 0.045],
        ],
        { fillet: 0.002 },
      ),
      mat.plastic('#c3231b', { rough: 0.6 }),
    ),
  );
  g.add(
    mesh(
      lathe(
        [
          [0.011, 0.044],
          [0.034, 0.2],
        ],
        { fillet: 0.001 },
      ),
      mat.wood({ light: '#d9a873', dark: '#b07c4c' }),
    ),
  );
  g.add(hex(0.037, 0.037, 1.5, 0.195, mat.gloss(color)));
  return g;
}
/** A marker, held upright: tip at the origin. */
export function marker() {
  const g = new THREE.Group(),
    black = mat.plastic('#17171a', { rough: 0.4 });
  g.add(
    mesh(block(0.035, 0.08, 0.1, 0.008), mat.fabric('#0b0b0c'), { pos: [0, 0.04, 0] }),
    mesh(
      lathe([
        [0.03, 0.07],
        [0.062, 0.12],
        [0.075, 0.26],
        [0.082, 0.3],
        [0.082, 1.4],
        [0, 1.4],
      ]),
      black,
    ),
  );
  return g;
}
/** A rubber stamp, face down: the origin is the middle of the rubber. */
export function stamper(w, d) {
  const g = new THREE.Group(),
    wood = mat.wood({ seed: 3, dark: '#3a1e0f', light: '#7d4a26', varnish: 0.6 });
  g.add(
    mesh(block(w, 0.05, d, 0.006), mat.rubber('#7c1a16'), { pos: [0, 0.025, 0] }),
    mesh(block(w + 0.03, 0.13, d + 0.03, 0.02), wood, { pos: [0, 0.115, 0] }),
  );
  g.add(
    mesh(
      lathe(
        [
          [0.0, 0.17],
          [0.075, 0.17],
          [0.05, 0.3],
          [0.06, 0.42],
          [0.12, 0.56],
          [0.13, 0.68],
          [0.09, 0.78],
          [0, 0.8],
        ],
        { fillet: 0.02 },
      ),
      wood,
    ),
  );
  return g;
}

/** A thumb, in chocolate. The scar is what gives it away. */
export function thumb(c, x, y, r, { color = '#3d1c0e', seed = 3 } = {}) {
  const n = 420,
    px = Object.assign(document.createElement('canvas'), { width: n, height: n }),
    p = px.getContext('2d'),
    im = p.createImageData(n, n),
    rgb = new THREE.Color(color).convertLinearToSRGB();
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (i / n - 0.5) * 2,
        v = (j / n - 0.5) * 2,
        e = Math.hypot(u / 0.74, v / 0.96),
        warp = 0.22 * noise(u * 1.7 + 3, seed) + 0.2 * noise(v * 1.9 + 7, seed + 1);
      const loop = Math.hypot(u * 1.15 + 0.1 * v, (v - 0.12) * (v > 0.12 ? 0.62 : 1)) + warp * 0.35,
        ridge = Math.sin(loop * 62),
        scar = Math.abs(u * 0.8 + v * 0.55 - 0.16 + 0.03 * Math.sin(v * 9));
      let a =
        clamp(ridge * 1.6 + 0.5) * clamp((1 - e) * 5) * (0.62 + 0.38 * noise(u * 5 + 9 * noise(v * 4, seed), seed + 5));
      if (scar < 0.035 && Math.abs(v) < 0.62) a = 0;
      im.data.set([rgb.r * 255, rgb.g * 255, rgb.b * 255, 255 * clamp(a)], (j * n + i) * 4);
    }
  p.putImageData(im, 0, 0);
  c.save();
  c.translate(x, y);
  c.rotate(0.22);
  c.drawImage(px, -r, -r, 2 * r, 2 * r);
  c.restore();
}
/** Clear tape with a torn end and a slight shine. */
export function tape(w, h) {
  const s = new THREE.Shape(),
    n = 14;
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  for (let i = 0; i <= n; i++) s.lineTo(w / 2 + (i % 2 ? 0.012 : 0), -h / 2 + (i / n) * h);
  for (let i = n; i >= 0; i--) s.lineTo(-w / 2 - (i % 2 ? 0.012 : 0), -h / 2 + (i / n) * h);
  const m = mesh(
    new THREE.ShapeGeometry(s),
    new THREE.MeshPhysicalMaterial({
      color: '#d8c48e',
      transparent: true,
      opacity: 0.5,
      roughness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      bumpMap: bump(maps.grain(4)),
      bumpScale: 0.3,
      depthWrite: false,
    }),
    { rot: [-90, 0, 0], cast: false },
  );
  m.renderOrder = 5;
  return m;
}
