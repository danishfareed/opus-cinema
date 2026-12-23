// The chart as a place. One unit up is one billion people, one unit across is forty years, and nothing is ever rescaled:
// only the camera moves. Every numeral is exactly one billion tall and stands on the billion before it, so the numerals
// are the value axis.
import { THREE, canvasTexture } from 'opus/props.js';
import { clamp, inv, lerp } from 'opus';
import { REACHED } from './timeline.js';

export const INK = '#10281f';
export const PAPER = '#dce9d6';
export const BAND = '#cadcc6';
export const RED = '#cf2f1e';
const YEARS_PER_UNIT = 40;
export const X = (year) => (year - REACHED[0]) / YEARS_PER_UNIT;
const POINTS = REACHED.map((year, i) => [X(year), i + 1]);

/** Where the line is at a given year: straight between two milestones, because that is all the source tells us. */
export function lineAt(year) {
  const i = clamp(
    REACHED.findLastIndex((y) => y <= year),
    0,
    REACHED.length - 2,
  );
  return [X(year), i + 1 + inv(REACHED[i], REACHED[i + 1], year)];
}

const flat = (color, extra = {}) =>
  new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, side: THREE.DoubleSide, ...extra });
/** A rectangle on the page. order decides what is printed over what. */
function box(x0, y0, x1, y1, color, order, opacity = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), flat(color, { opacity }));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
  m.renderOrder = order;
  return m;
}
/** Type printed on the page. height: how tall a figure is, in units. The left (or right) end of its baseline sits at x, y. */
function print(text, font, x, y, height, { color = INK, order = 4, align = 'left' } = {}) {
  const PX = Math.min(1400, 260 + 1100 * height);
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `1000px "${font}"`;
  const size = (1000 * PX) / probe.measureText('1').actualBoundingBoxAscent;
  probe.font = `${size}px "${font}"`;
  const box = probe.measureText(text);
  const pad = PX * 0.06;
  const w = Math.ceil(box.actualBoundingBoxLeft + box.actualBoundingBoxRight + 2 * pad);
  const h = Math.ceil(PX * 1.34);
  const alphaMap = canvasTexture(w, h, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.font = probe.font;
    c.fillText(text, pad + box.actualBoundingBoxLeft, PX * 1.08);
  });
  const k = height / PX;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * k, h * k), flat(color, { alphaMap }));
  const left = align === 'right' ? x - (w - pad) * k : x - pad * k;
  m.position.set(left + (w * k) / 2, y + PX * 1.08 * k - (h * k) / 2, 0);
  m.renderOrder = order;
  return m;
}

/** A line of constant thickness on screen: a strip whose corners are mitred again whenever its width changes. */
function strip(color, order, max) {
  const g = new THREE.BufferGeometry();
  const idx = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 6), 3));
  for (let i = 0; i < max - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  g.setIndex(idx);
  const m = new THREE.Mesh(g, flat(color));
  m.renderOrder = order;
  m.frustumCulled = false;
  m.set = (pts, w) => {
    const p = g.attributes.position;
    m.visible = pts.length > 1;
    pts.forEach(([x, y], i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dir = (u, v) => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
        return [(v[0] - u[0]) / l, (v[1] - u[1]) / l];
      };
      const d0 = i ? dir(a, [x, y]) : dir([x, y], b);
      const d1 = i < pts.length - 1 ? dir([x, y], b) : d0;
      const n = [-(d0[1] + d1[1]), d0[0] + d1[0]];
      const l = Math.hypot(...n);
      const k = w / 2 / l / Math.max(0.4, (n[0] * -d0[1] + n[1] * d0[0]) / l);
      p.setXYZ(2 * i, x + n[0] * k, y + n[1] * k, 0);
      p.setXYZ(2 * i + 1, x - n[0] * k, y - n[1] * k, 0);
    });
    g.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
    p.needsUpdate = true;
  };
  return m;
}

export function chart(set) {
  const add = (m) => set.add(m);
  const west = X(1740);
  const east = X(2130);
  for (let b = 0; b < 12; b += 2) add(box(west, b, east, b + 1, BAND, 0)); // ledger paper: every second billion is tinted
  for (let year = 1740; year <= 2130; year += 10) {
    const w = year % 50 ? 0.0035 : 0.007;
    add(box(X(year) - w, -0.06, X(year) + w, 12, INK, 1, year % 50 ? 0.22 : 0.34));
  }
  add(box(west, -0.012, east, 0.012, INK, 2));

  const decades = [];
  for (let y = 1800; y <= 2020; y += 10)
    if (y % 50) decades.push(add(print(String(y), 'Bodoni Moda', X(y) + 0.02, -0.17, 0.075)));
  for (let y = 1800; y <= 2000; y += 50) add(print(String(y), 'Bodoni Moda', X(y) + 0.03, -0.31, 0.19));
  const numerals = REACHED.map((year, i) => add(print(String(i + 1), 'Abril Fatface', X(year), i, 1, { order: 3 })));
  const years = REACHED.slice(1).map((year, k) =>
    add(print(String(year), 'Bodoni Moda', X(year) - 0.06, k + 2.07, 0.115, { align: 'right' })),
  );

  const [, birth] = REACHED;
  const last = REACHED.at(-1); // the two ends of one life, in red
  const ends = [
    print(String(birth), 'Bodoni Moda', X(birth) - 0.12, 2.12, 0.2, { align: 'right', color: RED }),
    print(String(last), 'Bodoni Moda', X(last) + 0.05, 2.18, 0.2, { align: 'right', color: RED }),
  ].map(add);

  const line = add(strip(INK, 6, 10));
  const life = add(strip(RED, 7, 2));
  const dot = (color, order) => {
    const m = add(new THREE.Mesh(new THREE.CircleGeometry(1, 48), flat(color)));
    m.renderOrder = order;
    return m;
  };
  const points = POINTS.map(([x, y]) => {
    const m = dot(INK, 8);
    m.position.set(x, y, 0);
    return m;
  });
  const born = dot(RED, 9);
  const end = dot(RED, 9);
  born.position.set(...POINTS[1], 0);

  /** year: how far history has come. pen: the width of the line in units. lived: how far the red line has come. */
  return {
    numerals,
    pose({ year, pen, lived, pulse, detail }) {
      line.set([...POINTS.filter((_, i) => REACHED[i] < year), lineAt(year)], pen);
      points.forEach((m, i) => {
        m.visible = year >= REACHED[i] && i !== 1;
        m.scale.setScalar(pen * 1.15);
      });
      years.forEach((m, k) => {
        m.visible = year >= REACHED[k + 1];
        m.material.opacity = detail;
      });
      decades.forEach((m) => {
        m.material.opacity = detail;
      });
      ends[0].material.opacity = inv(0, 0.1, lived);
      ends[1].material.opacity = inv(0.9, 1, lived);
      born.visible = year >= REACHED[1];
      born.scale.setScalar(pen * (1.9 + 1.1 * pulse));
      end.visible = lived >= 1;
      end.scale.setScalar(pen * 1.7);
      end.position.set(X(REACHED.at(-1)), POINTS[1][1], 0);
      life.set(lived > 0 ? [POINTS[1], [lerp(POINTS[1][0], X(REACHED.at(-1)), lived), POINTS[1][1]]] : [], pen);
    },
  };
}
