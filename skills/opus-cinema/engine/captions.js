// Word-timed captions. words = [{ w: "Every", s: 0.16, e: 0.62 }, ...] as written by `oc captions`.
import { ease, inv, lerp, spring } from './motion.js';

/**
 * Words on screen without a voice: lines([[0.2, 1.9, 'It goes red'], [2.3, 4, 'because the blue has left']]).
 * Give a line about a third of a second for each word, and never less than one second.
 */
export const lines = (rows) =>
  rows.flatMap(([from, to, text], line) => {
    const words = text.split(/\s+/),
      size = words.map((w) => w.length + 2),
      all = size.reduce((a, b) => a + b, 0),
      said = Math.min(to - from, words.length * 0.3); // they arrive at reading speed, then stay until the line ends
    let t = from;
    return words.map((w, i) => {
      const s = t;
      t += (said * size[i]) / all;
      return { w, s: +s.toFixed(3), e: +(i === words.length - 1 ? to : t).toFixed(3), line };
    });
  });

/** Group words into phrases that break on punctuation, pauses and length, never leaving one short word alone. */
export function phrases(words, { maxChars = 22, maxWords = 4, gap = 0.45 } = {}) {
  const out = [];
  let cur = [];
  const flush = () => {
    if (cur.length) out.push(cur);
    cur = [];
  };
  words.forEach((w, i) => {
    const len = cur.reduce((n, x) => n + x.w.length + 1, 0) + w.w.length;
    if (
      cur.length &&
      (len > maxChars || cur.length >= maxWords || w.s - cur.at(-1).e > gap || w.line !== cur.at(-1).line)
    )
      flush();
    cur.push(w);
    if (/[.!?…,;:—]["'”’)]?$/.test(w.w)) flush();
  });
  flush();
  for (let i = out.length - 1; i > 0; i--) {
    // pull orphans back into the phrase they belong to
    const p = out[i],
      q = out[i - 1];
    if (p.length === 1 && p[0].w.length <= 4 && p[0].s - q.at(-1).e < gap && !/[.!?]$/.test(q.at(-1).w)) {
      q.push(...p);
      out.splice(i, 1);
    }
  }
  return out.map((ws, i) => ({
    words: ws,
    start: ws[0].s,
    end: Math.min(ws.at(-1).e + 0.35, out[i + 1]?.[0].s ?? Infinity),
  }));
}

const STYLES = {
  // clean: quiet subtitle, reads on anything, stays out of the way of the picture
  clean: {
    css: 'font-weight:600;font-size:54px;line-height:1.2;color:#fff;text-shadow:0 2px 14px #000a,0 0 3px #000c',
    lead: 0.04,
  },
  // punch: one short phrase at a time, active word lifts; the default for talking-head shorts
  punch: {
    css: 'font-weight:800;font-size:84px;line-height:1.04;letter-spacing:-.02em;color:#fff;text-shadow:0 4px 0 #0006,0 6px 26px #0009',
    active: { color: 'var(--accent,#ffd84a)' },
    pop: 0.07,
    lead: 0.05,
  },
  // karaoke: phrase visible, words fill as they are spoken
  karaoke: { css: 'font-weight:700;font-size:66px;line-height:1.15;color:#fff', dim: 0.38, lead: 0.03 },
  // boxed: opaque plate, for busy footage
  boxed: {
    css: 'font-weight:700;font-size:60px;line-height:1.35;color:var(--ink,#111)',
    plate:
      'background:var(--paper,#fff);padding:.12em .34em;border-radius:.16em;box-decoration-break:clone;-webkit-box-decoration-break:clone',
    lead: 0.04,
  },
  // stack: words appear as they are said and build a block, for scripts with weight
  stack: {
    css: 'font-weight:800;font-size:110px;line-height:.98;letter-spacing:-.03em;color:#fff;text-align:left',
    build: true,
    lead: 0.02,
  },
};

/**
 * const cap = captions({ words, style, top }); then call cap(T) inside film({ frame }).
 * emphasise: ['free', 'now'] uses the accent colour; { blue: '#6fb0ff', red: '#ff6a55' } gives words their own.
 * accent: colour of the word being spoken; choose a dark one on light pictures.
 * shade 0..1: soft depth behind the letters for busy or bright pictures.
 */
export function captions({
  words,
  style = 'punch',
  root = document.querySelector('#film'),
  top = '62%',
  css = '',
  maxChars,
  maxWords,
  emphasise = [],
  shade = 0,
  accent,
}) {
  const st = { ...(typeof style === 'string' ? STYLES[style] : style) };
  if (accent) st.active = { ...st.active, color: accent };
  const list = phrases(words, {
    maxChars: maxChars ?? (style === 'clean' ? 34 : style === 'stack' ? 14 : 20),
    maxWords: maxWords ?? (style === 'clean' ? 7 : 4),
  });
  const box = document.createElement('div');
  box.className = 'oc-captions';
  box.dataset.role = 'caption';
  box.style.cssText = `position:absolute;left:max(var(--safe-left),var(--safe-right));right:max(var(--safe-left),var(--safe-right));top:${top};text-align:center;text-wrap:balance;z-index:50;${st.css};${css}`;
  if (shade)
    box.style.textShadow = [
      [4, 0.9],
      [18, 0.75],
      [46, 0.6],
      [110, 0.6],
    ]
      .map(([r, a]) => `0 ${r / 9}px ${r}px rgba(0,0,0,${(a * shade).toFixed(2)})`)
      .join(','); // soft depth for busy or bright pictures
  root.append(box);
  let shown = -1;
  return (T) => {
    const i = list.findIndex((p) => T >= p.start - (st.lead ?? 0) && T < p.end);
    if (i !== shown) {
      shown = i;
      box.replaceChildren();
      if (i >= 0) {
        const host = st.plate
          ? box.appendChild(Object.assign(document.createElement('span'), { style: st.plate }))
          : box;
        list[i].words.forEach((w, j) => {
          const s = document.createElement('span');
          s.textContent = w.w;
          s.style.cssText = `display:inline-block;margin:0 ${st.pop ? 0.045 : 0}em`;
          if (j) host.append(' ');
          host.append(s);
        });
      }
    }
    box.style.visibility = i < 0 ? 'hidden' : 'visible';
    if (i < 0) return;
    const p = list[i],
      parts = st.plate ? box.firstChild.children : box.children;
    const inn = ease.arrive(inv(p.start - (st.lead ?? 0), p.start + 0.14, T));
    if (!st.build) box.style.transform = `translateY(${lerp(14, 0, inn)}px) scale(${lerp(0.96, 1, inn)})`;
    [...parts].forEach((el, j) => {
      const w = p.words[j],
        on = T >= w.s - 0.03,
        now = on && T < (p.words[j + 1]?.s ?? w.e + 0.2) - 0.03;
      const key = w.w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''),
        own = Array.isArray(emphasise)
          ? emphasise.some((x) => x.toLowerCase() === key) && st.active?.color
          : emphasise[key];
      el.style.color = own || (now && st.active ? st.active.color : '');
      if (st.pop)
        el.style.transform = `scale(${now ? 1 + st.pop * spring(T - w.s + 0.03, { freq: 5, damp: 0.6 }) : 1})`;
      if (st.dim) el.style.opacity = on ? 1 : st.dim;
      if (st.build) {
        el.style.visibility = on ? 'visible' : 'hidden';
        el.style.transform = `translateY(${lerp(18, 0, ease.arrive(inv(w.s - 0.03, w.s + 0.18, T)))}px)`;
      }
    });
  };
}
