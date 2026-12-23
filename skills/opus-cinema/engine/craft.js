// Hand-made 2D: ink, paper, cut-outs. Canvas 2D with imperfect lines that redraw on twos.
import { rng, hash, noise, onTwos, clamp, lerp } from './motion.js';

/** Fibre-and-tooth paper as a canvas. Draw it once, then reuse. */
export function paper(w, h, { color = [243, 237, 225], tooth = 10, fibres = 500, seed = 1 } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    x = c.getContext('2d'),
    d = x.createImageData(w, h),
    r = rng(seed);
  for (let i = 0; i < w * h; i++) {
    const px = i % w,
      py = (i / w) | 0,
      n =
        (r() - 0.5) * tooth +
        noise(px / 90 + 7.7 * noise(py / 140, seed + 2), seed) * 3 +
        noise(py / 110, seed + 1) * 3;
    for (let k = 0; k < 3; k++) d.data[i * 4 + k] = color[k] + n;
    d.data[i * 4 + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  x.lineWidth = 0.7;
  for (let i = 0; i < fibres; i++) {
    const a = r() * 6.28,
      l = r.range(4, 22),
      px = r() * w,
      py = r() * h;
    x.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '90,70,50'},${r.range(0.05, 0.16)})`;
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(
      px + Math.cos(a) * l * 0.5 + r.range(-3, 3),
      py + Math.sin(a) * l * 0.5 + r.range(-3, 3),
      px + Math.cos(a) * l,
      py + Math.sin(a) * l,
    );
    x.stroke();
  }
  return c;
}
/** Pen line through points: pressure varies, the line overshoots a little and boils between drawings. k draws it on. */
export function ink(
  ctx,
  pts,
  { t = 0, width = 5, color = '#1d1a17', wobble = 1.6, seed = 1, k = 1, close = false, fill = null } = {},
) {
  const fr = Math.round(onTwos(t, 24, 3) * 24),
    src = close ? [...pts, pts[0]] : pts,
    dense = [];
  for (let i = 0; i < src.length - 1; i++) {
    const [a, b] = [src[i], src[i + 1]],
      n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
    for (let j = i ? 1 : 0; j <= n; j++) dense.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]);
  }
  const P = dense.map(([x, y], i) => [
    x + wobble * noise(i * 0.23, seed + fr * 13),
    y + wobble * noise(i * 0.23 + 50, seed + fr * 13),
  ]);
  if (fill && k >= 1) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    P.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.closePath();
    ctx.fill();
  }
  const end = Math.floor((P.length - 1) * clamp(k));
  ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (let i = 0; i < end; i++) {
    const u = i / P.length;
    ctx.lineWidth = width * (0.72 + 0.28 * noise(i * 0.05, seed + 5) + 0.25 * Math.sin(Math.PI * u));
    ctx.beginPath();
    ctx.moveTo(...P[i]);
    ctx.lineTo(...P[i + 1]);
    ctx.stroke();
  }
}
export const circle = (cx, cy, r, n = 48, ry = r) =>
  [...Array(n)].map((_, i) => {
    const a = (i / n) * 6.28318;
    return [cx + r * Math.cos(a), cy + ry * Math.sin(a)];
  });
/** Scissor-cut shape with a soft contact shadow: lift 0 = glued down, 1 = held above the page. */
export function cutout(ctx, pts, { color = '#e4572e', lift = 0.3, jitter = 2, seed = 1, texture = null } = {}) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => {
    const a = [x + jitter * (hash(i, seed) * 2 - 1), y + jitter * (hash(i, seed + 1) * 2 - 1)];
    i ? p.lineTo(...a) : p.moveTo(...a);
  });
  p.closePath();
  ctx.save();
  ctx.shadowColor = `rgba(20,12,6,${0.42 - 0.18 * lift})`;
  ctx.shadowBlur = 5 + 34 * lift;
  ctx.shadowOffsetX = 3 + 16 * lift;
  ctx.shadowOffsetY = 4 + 24 * lift;
  ctx.fillStyle = color;
  ctx.fill(p);
  ctx.restore();
  if (texture) {
    ctx.save();
    ctx.clip(p);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(texture, 0, 0);
    ctx.restore();
  }
  ctx.save();
  ctx.clip(p);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,255,255,.28)';
  ctx.translate(1.2, 1.4);
  ctx.stroke(p);
  ctx.restore();
  return p;
}
/** Marker or crayon fill made of strokes, for areas that should look coloured in by hand. */
export function hatch(
  ctx,
  path,
  [x, y, w, h],
  { color = '#1d1a17', gap = 9, angle = -38, width = 3, seed = 1, k = 1 } = {},
) {
  ctx.save();
  ctx.clip(path);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.strokeStyle = color;
  const R = Math.hypot(w, h) / 2,
    n = Math.ceil((2 * R) / gap);
  for (let i = 0; i < n * clamp(k); i++) {
    const yy = -R + i * gap + 3 * (hash(i, seed) - 0.5);
    ctx.lineWidth = width * (0.7 + 0.6 * hash(i, seed + 1));
    ctx.beginPath();
    ctx.moveTo(-R, yy);
    ctx.quadraticCurveTo(0, yy + 6 * (hash(i, seed + 2) - 0.5), R, yy + 4 * (hash(i, seed + 3) - 0.5));
    ctx.stroke();
  }
  ctx.restore();
}
