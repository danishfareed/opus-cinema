// Footage, filmed sets and stills inside a film. Clips are frame folders made by `oc clip`, so every seek is exact.
import { clamp, lerp, track, ease } from './motion.js';

const img = (src) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('Missing media: ' + src));
    i.src = src;
  });

/** Draw `im` to cover w×h. focus = [x, y] in 0..1 is the point of interest; zoom 1 = cover. This is the reframing tool. */
export function cover(ctx, im, w, h, { focus = [0.5, 0.5], zoom = 1, roll = 0, flip = false } = {}) {
  const iw = im.naturalWidth || im.width,
    ih = im.naturalHeight || im.height,
    s = Math.max(w / iw, h / ih) * zoom,
    vw = w / s,
    vh = h / s;
  const x = clamp(focus[0] * iw - vw / 2, 0, iw - vw),
    y = clamp(focus[1] * ih - vh / 2, 0, ih - vh);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (roll) {
    ctx.rotate((roll * Math.PI) / 180);
    const g = 1 + Math.abs(Math.sin((roll * Math.PI) / 180)) * 1.8;
    ctx.scale(g, g);
  }
  if (flip) ctx.scale(-1, 1);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, x, y, vw, vh, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/**
 * const c = await clip('assets/clips/kitchen')
 * await c.draw(ctx, w, h, sourceTime, { focus: [[0,[.5,.4]],[2,[.6,.4]]], zoom, roll })
 */
export async function clip(dir) {
  const found = await fetch(`${dir}/clip.json`);
  if (!found.ok)
    throw Error(
      `No clip in ${dir} yet. Film it: oc draft (a rehearsal), oc shoot (the real thing), or oc clip <video> --name ${dir.split('/').pop()}`,
    );
  const meta = await found.json(),
    cache = new Map();
  const at = async (t) => {
    const n = clamp(Math.floor(t * meta.fps + 1e-4), 0, meta.frames - 1);
    if (!cache.has(n)) {
      cache.set(n, img(`${dir}/${String(n + 1).padStart(5, '0')}.jpg`));
      if (cache.size > 24) cache.delete(cache.keys().next().value);
    }
    return cache.get(n);
  };
  return {
    ...meta,
    at,
    async draw(ctx, w, h, t, o = {}) {
      const v = (x) => (Array.isArray(x) && Array.isArray(x[0]) ? track(t, x) : x);
      cover(ctx, await at(t), w, h, { ...o, focus: v(o.focus ?? [0.5, 0.5]), zoom: v(o.zoom ?? 1) });
    },
  };
}

/** Speed ramp: turn film time into source time. keys = [[filmT, speed], ...]; returns seconds of source used by film time t. */
export function ramp(t, keys, from = 0) {
  let s = from;
  const n = 60;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * t;
    s +=
      (track(
        u,
        keys.map(([a, b]) => [a, b, ease.glide]),
      ) *
        t) /
      n;
  }
  return s;
}

/** Play an edit list from `oc tighten`: const at = edit(tight.keep); at(t) → { source, piece, into }. */
export const edit = (keep) => (t) => {
  let i = keep.findLastIndex((k) => t >= k.at - 1e-6);
  if (i < 0) i = 0;
  const k = keep[i],
    into = clamp(t - k.at, 0, k.to - k.from - 1e-3);
  return { source: k.from + into, piece: i, into };
};

/** A still with real parallax: layers = [{ src, depth (0 far .. 1 near) }], returns draw(ctx, w, h, [x, y, push]) with the move in frame fractions. */
export async function parallax(layers) {
  const L = await Promise.all(layers.map(async (l) => ({ ...l, im: await img(l.src) })));
  return (ctx, w, h, [mx, my, push]) => {
    for (const l of L) {
      const k = lerp(0.15, 1, l.depth),
        z = 1.08 + push * k;
      ctx.save();
      ctx.translate(w / 2 + mx * w * k, h / 2 + my * h * k);
      ctx.scale(z, z);
      ctx.translate(-w / 2, -h / 2);
      cover(ctx, l.im, w, h);
      ctx.restore();
    }
  };
}
export { img as loadImage };
