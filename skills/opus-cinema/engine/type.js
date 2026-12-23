// Kinetic typography. Split once in ready(), then drive every part from time.
import { ease, inv, lerp, stagger, spring, hash, clamp } from './motion.js';

/** Split an element into chars, words or lines. Returns spans; each has a .mask parent for clean rises. */
export function split(el, by = 'words') {
  if (typeof el === 'string') el = document.querySelector(el);
  const text = el.textContent;
  el.setAttribute('aria-label', text.trim());
  const rtl = /[\u0590-\u08ff]/.test(text);
  if (rtl && by === 'chars') by = 'words'; // joined scripts break if split by letter
  const words = [];
  const walk = (node, into) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === 3) {
        for (const tok of c.textContent.split(/(\s+)/)) {
          if (!tok) continue;
          if (/^\s+$/.test(tok)) {
            into.append(' ');
            continue;
          }
          const mask = span('oc-mask'),
            w = span('oc-part');
          w.textContent = tok;
          mask.append(w);
          into.append(mask);
          words.push(w);
        }
      } else if (c.nodeName === 'BR') into.append(c.cloneNode());
      else {
        const k = c.cloneNode(false);
        into.append(k);
        walk(c, k);
      }
    }
  };
  const frag = document.createDocumentFragment();
  walk(el, frag);
  el.replaceChildren(frag);
  if (by === 'words') return words;
  if (by === 'chars')
    return words.flatMap((w) => {
      const chars = [...new Intl.Segmenter().segment(w.textContent)].map((s) => {
        const c = span('oc-part');
        c.textContent = s.segment;
        return c;
      });
      w.replaceChildren(...chars);
      w.style.whiteSpace = 'nowrap';
      return chars;
    });
  const rows = []; // lines: group words that share a top edge
  for (const w of words) {
    const y = w.parentNode.offsetTop,
      r = rows.at(-1);
    r && Math.abs(r.y - y) < w.offsetHeight * 0.4 ? r.items.push(w) : rows.push({ y, items: [w] });
  }
  return rows.map((r) => r.items);
}
const span = (c) => {
  const s = document.createElement('span');
  s.className = c;
  s.style.cssText = 'display:inline-block;will-change:transform';
  return s;
};

const set = (el, { x = 0, y = 0, s = 1, r = 0, o = 1, blur = 0, clip, wght, skew = 0, unit = 'px' }) => {
  el.style.transform = `translate(${x}${unit},${y}${unit}) rotate(${r}deg) skewY(${skew}deg) scale(${s})`;
  el.style.opacity = o;
  el.style.filter = blur > 0.05 ? `blur(${blur}px)` : 'none';
  if (clip !== undefined) el.style.clipPath = clip;
  if (wght !== undefined) el.style.fontVariationSettings = `"wght" ${wght}`;
};

// Each move takes progress in seconds since that part's cue and returns a pose.
export const moves = {
  rise: (d) => {
    const k = ease.arrive(inv(0, 0.7, d));
    return { y: lerp(110, 0, k), unit: '%', masked: true };
  },
  fall: (d) => {
    const k = ease.arrive(inv(0, 0.7, d));
    return { y: lerp(-110, 0, k), unit: '%', masked: true };
  },
  slam: (d) => {
    const k = ease.snap(inv(0, 0.22, d));
    return { s: lerp(2.6, 1, k), o: inv(0, 0.08, d), blur: lerp(18, 0, k) };
  },
  pop: (d) => ({ s: spring(d, { freq: 3.2, damp: 0.55 }), o: inv(0, 0.05, d) }),
  focus: (d) => {
    const k = ease.soft(inv(0, 0.9, d));
    return { blur: lerp(24, 0, k), o: k, s: lerp(1.06, 1, k) };
  },
  drift: (d) => {
    const k = ease.arrive(inv(0, 1.1, d));
    return { y: lerp(28, 0, k), o: k };
  },
  type: (d) => ({ o: d >= 0 ? 1 : 0 }),
  swing: (d) => {
    const k = spring(d, { freq: 1.6, damp: 0.5 });
    return { r: lerp(-14, 0, k), y: lerp(60, 0, k), o: inv(0, 0.1, d) };
  },
  swell: (d) => {
    const k = ease.arrive(inv(0, 0.8, d));
    return { wght: Math.round(lerp(100, 800, k)), o: inv(0, 0.15, d) };
  }, // variable fonts
};

/**
 * reveal(parts, t, { at, move, each, from, out, outMove }): pose every part for time t.
 * parts may be nested (lines of words): the stagger then runs per line.
 */
export function reveal(
  parts,
  t,
  { at = 0, move = 'rise', each = 0.045, from = 'start', out = null, outDur = 0.35, seed = 1 } = {},
) {
  const fn = typeof move === 'function' ? move : moves[move];
  parts.forEach((p, i) => {
    const cue = at + stagger(i, parts.length, each, from, seed);
    for (const el of Array.isArray(p) ? p : [p]) {
      const pose = fn(t - cue, i, parts.length);
      let gone = false;
      if (out !== null && t > out) {
        const k = ease.leave(inv(out, out + outDur, t - stagger(i, parts.length, each * 0.5, from, seed)));
        gone = k >= 1;
        if (pose.masked) pose.y = lerp(pose.y, -110, k);
        else pose.o = (pose.o ?? 1) * (1 - k);
      }
      if (pose.masked) {
        const m = el.closest('.oc-mask');
        if (m)
          m.style.cssText =
            'display:inline-block;overflow:clip;overflow-clip-margin:0.02em;vertical-align:top;padding:0.12em 0.04em 0.2em;margin:-0.12em -0.04em -0.2em';
      }
      set(el, pose);
      el.style.visibility = t < cue || gone ? 'hidden' : 'visible'; // gone: the tail of a g would still hang in the mask
    }
  });
}

/** Set the largest font size at which the element fits a box. Call in ready(), after fonts load. */
export function fit(el, maxW, maxH = Infinity, { min = 12, max = 900 } = {}) {
  const hidden = []; // shots that are off screen have no size, so show them while measuring
  for (let n = el; n && n.id !== 'film'; n = n.parentElement)
    if (getComputedStyle(n).display === 'none') {
      hidden.push([n, n.style.display]);
      n.style.display = 'block';
    }
  const wrap = el.style.whiteSpace,
    box = el.style.width;
  if (maxH === Infinity) el.style.whiteSpace = 'nowrap';
  el.style.width = maxH === Infinity ? 'max-content' : `${maxW}px`;
  let lo = min,
    hi = max;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    el.style.fontSize = `${m}px`;
    if (el.scrollWidth <= maxW + 0.5 && el.offsetWidth <= maxW + 0.5 && el.offsetHeight <= maxH) lo = m;
    else hi = m;
  }
  el.style.fontSize = `${lo}px`;
  el.style.whiteSpace = wrap;
  el.style.width = box;
  for (const [n, d] of hidden) n.style.display = d;
  return lo;
}

/** Decode effect: characters resolve from noise, left to right. */
export function scramble(el, text, k, { seed = 1, set: glyphs = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*' } = {}) {
  const n = [...text].length,
    tick = Math.floor(k * 40);
  el.textContent = [...text]
    .map((c, i) =>
      /\s/.test(c) || i / n < k * 1.15 - 0.15 ? c : glyphs[Math.floor(hash(i * 31 + tick, seed) * glyphs.length)],
    )
    .join('');
}

/** Number that counts, with tabular figures and no layout jump. */
export function count(el, from, to, k, format = (v) => Math.round(v).toLocaleString('en-US')) {
  el.style.fontVariantNumeric = 'tabular-nums';
  el.textContent = format(lerp(from, to, clamp(k)));
}

/** Draw an SVG path on. */
export function draw(pathEl, k) {
  const L = pathEl.getTotalLength();
  pathEl.style.strokeDasharray = `${L} ${L + 1}`;
  pathEl.style.strokeDashoffset = L * (1 - clamp(k));
  pathEl.style.visibility = k <= 0 ? 'hidden' : 'visible';
}
