// The gate. Measures what a viewer would trip over, and says where. Each finding is { level, rule, at, note }.
import fs from 'node:fs';
import path from 'node:path';
import { lostIn } from './render.mjs';
import { openFilm, defaultTabs } from './stage.mjs';
import { energy, source, cutsOf } from './eyes.mjs';
import { standIns } from './media.mjs';
import { loudness, probe, pcm } from './home.mjs';

// Runs in the page: every line of visible text with its box, size, colour and what lies behind it is judged later from pixels.
const TEXT = () => {
  const pen = (window.__ocPen ??= document.createElement('canvas').getContext('2d')),
    F = window.film,
    R = F.root.getBoundingClientRect(),
    Z = R.width / F.width,
    out = [],
    w = document.createTreeWalker(F.root, NodeFilter.SHOW_TEXT),
    blocks = new Map();
  const broke = (n) => {
    for (let e = n; e && !e.previousSibling && e !== F.root; e = e.parentElement)
      if (/^(P|DIV|H\d|LI)$/.test(e.nodeName)) return true;
    let q = n;
    while (q && !q.previousSibling) q = q.parentElement;
    return q?.previousSibling?.nodeName === 'BR';
  };
  for (let n; (n = w.nextNode());) {
    if (!n.textContent.trim()) continue;
    let e = n.parentElement,
      op = 1,
      hide = false,
      deco = false,
      role = null;
    for (let p = e; p && p !== F.root.parentElement; p = p.parentElement) {
      const c = getComputedStyle(p);
      op *= +c.opacity;
      if (c.visibility === 'hidden' && p === e) hide = true;
      if (c.display === 'none') hide = true;
      if (p.dataset?.texture !== undefined || p.getAttribute('aria-hidden') === 'true') deco = true;
      role ??= p.dataset?.role ?? null;
    }
    if (hide || op < 0.55 || deco) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    const q = r.getBoundingClientRect();
    if (q.width < 2 || q.height < 2) continue;
    // ink, not line height: ask the font where the letters really start and stop
    const cs = getComputedStyle(e);
    pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = pen.measureText(n.textContent.trim()),
      zoom = r.getClientRects()[0].height / Math.max(1, m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
    const b = {
      left: q.left,
      right: q.right,
      width: q.width,
      top: q.top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * zoom,
      bottom: q.bottom - (m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) * zoom,
    };
    b.height = Math.max(1, b.bottom - b.top);
    let block = e;
    while (block.parentElement && block.parentElement !== F.root && /inline/.test(getComputedStyle(block).display))
      block = block.parentElement;
    const c = getComputedStyle(e),
      size =
        (parseFloat(c.fontSize) *
          (e.offsetHeight ? Math.min(4, e.getBoundingClientRect().height / e.offsetHeight) || 1 : 1)) /
        (e.offsetHeight ? Z : 1);
    const g = blocks.get(block) ?? {
      text: '',
      x0: 1e9,
      y0: 1e9,
      x1: -1e9,
      y1: -1e9,
      size: 0,
      colors: [],
      op,
      role,
      blur: 0,
      bleed: !!block.closest('[data-bleed]'),
    };
    g.text +=
      (g.text && broke(n)
        ? ' '
        : g.text && !/^[\s.,!?;:]/.test(n.textContent) && !e.classList.contains('oc-part')
          ? ' '
          : e.classList.contains('oc-part') && g.text && n.textContent.length > 1
            ? ' '
            : '') + n.textContent.trim();
    g.x0 = Math.min(g.x0, (b.left - R.left) / Z);
    g.y0 = Math.min(g.y0, (b.top - R.top) / Z);
    g.x1 = Math.max(g.x1, (b.right - R.left) / Z);
    g.y1 = Math.max(g.y1, (b.bottom - R.top) / Z);
    g.size = Math.max(g.size, size);
    if (!g.colors.includes(c.color)) g.colors.push(c.color);
    g.blur = Math.max(g.blur, +(/blur\(([\d.]+)px/.exec(c.filter)?.[1] ?? 0));
    blocks.set(block, g);
  }
  for (const g of blocks.values()) if (g.blur < 3) out.push(g);
  return out;
};
// In a helper canvas: contrast of the text colour against the pixels around and between its strokes.
const CONTRAST = async ({ png, boxes, k }) => {
  const im = new Image();
  im.src = png;
  await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }),
    x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
    lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  // Legibility lives at the edge of a letter: compare its colour with the ring of pixels just outside the strokes, shadows included.
  return boxes.map((b) => {
    const l = Math.max(0, Math.floor(b.x0 * k - 5)),
      t = Math.max(0, Math.floor(b.y0 * k - 5)),
      W = Math.min(im.width, Math.ceil(b.x1 * k + 5)) - l,
      H = Math.min(im.height, Math.ceil(b.y1 * k + 5)) - t;
    if (W < 8 || H < 8) return null;
    const inks = b.colors.map((c) => c.match(/[\d.]+/g).map(Number)),
      d = x.getImageData(l, t, W, H).data,
      D = new Uint8Array(W * H).fill(99);
    let ink = 0;
    for (let i = 0; i < W * H; i++)
      if (
        inks.some((m) => Math.abs(d[i * 4] - m[0]) + Math.abs(d[i * 4 + 1] - m[1]) + Math.abs(d[i * 4 + 2] - m[2]) < 75)
      ) {
        D[i] = 0;
        ink++;
      }
    if (ink < 12) return null; // letters are shaped by an image or gradient: nothing to compare
    for (let y = 0; y < H; y++)
      for (let i = y * W, X = 0; X < W; X++, i++) {
        if (X) D[i] = Math.min(D[i], D[i - 1] + 1);
        if (y) D[i] = Math.min(D[i], D[i - W] + 1);
      }
    for (let y = H - 1; y >= 0; y--)
      for (let i = y * W + W - 1, X = W - 1; X >= 0; X--, i--) {
        if (X < W - 1) D[i] = Math.min(D[i], D[i + 1] + 1);
        if (y < H - 1) D[i] = Math.min(D[i], D[i + W] + 1);
      }
    const ring = [];
    for (let i = 0; i < W * H; i++) if (D[i] === 2 || D[i] === 3) ring.push(lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
    if (ring.length < 12) return 1;
    ring.sort((p, q) => p - q);
    const T = Math.min(...inks.map((m) => lum(m[0], m[1], m[2]))),
      near = ring[Math.floor(ring.length * (T > 0.3 ? 0.6 : 0.4))],
      [a, z] = T > near ? [T, near] : [near, T];
    return (a + 0.05) / (z + 0.05);
  });
};
// Share of pixels that clearly changed between two pictures of the same moment. Sub-pixel text smoothing does not count.
const DIFFER = async (uris) => {
  const [a, b] = await Promise.all(
    uris.map(async (u) => {
      const im = new Image();
      im.src = u;
      await im.decode();
      const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }).getContext(
        '2d',
      );
      c.drawImage(im, 0, 0);
      return c.getImageData(0, 0, im.width, im.height).data;
    }),
  );
  let n = 0;
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
  return n / (a.length / 4);
};

/** Where the brightness of the whole picture turns round by more than a tenth: two turns make one flash. */
export function turnsOf(luma) {
  const at = [];
  let ref = luma[0],
    way = 0;
  luma.forEach((v, i) => {
    const d = v - ref;
    if (d && Math.sign(d) === way) ref = v;
    else if (Math.abs(d) > 0.1) {
      way = Math.sign(d);
      ref = v;
      at.push(i);
    }
  });
  return at;
}
export async function check(arg, { json = false } = {}) {
  const F = [],
    add = (level, rule, note, at = null) => F.push({ level, rule, at: at === null ? null : +at.toFixed(2), note }),
    isFile = fs.existsSync(arg) && fs.statSync(arg).isFile() && !/\.html$/.test(arg);
  let meta,
    audioFile,
    film,
    frames = null;
  const RATE = 8,
    SCALE = 0.5;
  if (!isFile) {
    film = await openFilm(arg, { samples: 0.1, scale: SCALE, fast: true, tabs: Math.min(4, defaultTabs()) });
    meta = film.meta;
    audioFile = meta.audio ? path.join(meta.dir, meta.audio) : null;
    for (const c of standIns(meta.dir)) {
      const s = meta.shots?.find((x) => x.id === c.id);
      if (s || !meta.shots) add('fail', 'stand-in', `shot "${c.id}" ${c.note}`, s?.start ?? null);
    }
    try {
      const k = Math.min(meta.width, meta.height) / 1080,
        N = Math.max(2, Math.floor(meta.duration * RATE)),
        T = [],
        rows = [];
      frames = Array(N);
      let q = 0;
      await Promise.all(
        film.pages.map(async (p) => {
          while (q < N) {
            const i = q++,
              t = i / RATE,
              png = (frames[i] = await film.shoot(p, t));
            if (i % 2) continue;
            const text = await p.evaluate(TEXT),
              ratio = text.length
                ? await p.evaluate(CONTRAST, {
                    png: 'data:image/jpeg;base64,' + png.toString('base64'),
                    boxes: text,
                    k: SCALE,
                  })
                : [];
            rows[i / 2] = { t, text: text.map((x, j) => ({ ...x, ratio: ratio[j] })) };
          }
        }),
      );
      rows.forEach((r) => T.push(r.t));
      const seen = new Map(),
        S = meta.safe;
      rows.forEach(({ t, text }, i) => {
        const dt = (T[i + 1] ?? meta.duration) - t;
        for (const b of text) {
          const id = b.text.replace(/\d[\d.,:]*/g, '#'),
            g = seen.get(id) ?? { ...b, first: t, time: 0, n: 0, minRatio: 99, ratios: [], out: 0, off: 0 };
          g.time += dt;
          g.n++;
          if (b.ratio) g.ratios.push(b.ratio);
          const over = Math.max(
            S.top - b.y0,
            b.y1 - (meta.height - S.bottom),
            S.left * 0.6 - b.x0,
            b.x1 - (meta.width - S.right),
          );
          if (over > 6 * k) g.out++;
          if (b.x0 < -4 || b.y0 < -4 || b.x1 > meta.width + 4 || b.y1 > meta.height + 4) g.off++;
          g.size = Math.max(g.size, b.size);
          g.box = b;
          g.label ??= b.text;
          seen.set(id, g);
        }
        for (let a = 0; a < text.length; a++)
          for (let b = a + 1; b < text.length; b++) {
            const p = text[a],
              r = text[b],
              ix = Math.min(p.x1, r.x1) - Math.max(p.x0, r.x0),
              iy = Math.min(p.y1, r.y1) - Math.max(p.y0, r.y0);
            if (
              ix > 0 &&
              iy > 0 &&
              ix * iy > 0.25 * Math.min((p.x1 - p.x0) * (p.y1 - p.y0), (r.x1 - r.x0) * (r.y1 - r.y0))
            ) {
              const key = 'o' + (p.text.slice(0, 20) + r.text.slice(0, 20)).replace(/\d[\d.,:]*/g, '#');
              if (!seen.has(key)) {
                seen.set(key, { overlap: true });
                add(
                  'fail',
                  'overlap',
                  `"${p.text.slice(0, 32)}" and "${r.text.slice(0, 32)}" sit on top of each other`,
                  t,
                );
              }
            }
          }
      });
      // A line that builds word by word is one line: hand its early seconds to the longer version of itself.
      const all = [...seen.values()].filter((g) => !g.overlap);
      for (const g of all) {
        const full = all
          .filter(
            (h) =>
              h !== g &&
              !h.part &&
              h.label.length > g.label.length &&
              h.label.includes(g.label) &&
              Math.abs(h.first - g.first) < 2.5,
          )
          .sort((a, b) => Math.abs(a.first - g.first) - Math.abs(b.first - g.first))[0];
        if (full) {
          g.part = true;
          full.time += g.time;
        }
      }
      for (const g of seen.values()) {
        if (g.overlap || g.part) continue;
        const txt = g.label,
          s = `"${txt.length > 44 ? txt.slice(0, 42) + '…' : txt}"`,
          words = txt.split(/\s+/).length,
          cap = g.role === 'caption';
        if (g.out / g.n > 0.5 && !g.bleed)
          add(
            g.out === g.n ? 'fail' : 'warn',
            'safe-area',
            `${s} runs under app buttons or captions (box ${Math.round(g.box.x0)},${Math.round(g.box.y0)} to ${Math.round(g.box.x1)},${Math.round(g.box.y1)})`,
            g.first,
          );
        if (g.off / g.n > 0.5 && !g.bleed) add('fail', 'cropped', `${s} is cut off by the frame edge`, g.first);
        const px = g.size / k;
        if (px < 26)
          add(
            'fail',
            'too-small',
            `${s} is ${Math.round(px)}px on a 1080 canvas; nobody will read it (36+ for anything that matters)`,
            g.first,
          );
        else if (px < 34) add('warn', 'small', `${s} is ${Math.round(px)}px on a 1080 canvas`, g.first);
        g.ratios.sort((a, b) => a - b);
        const mid = g.ratios[Math.floor(g.ratios.length / 2)];
        if (mid && mid < 3)
          add('fail', 'contrast', `${s} has ${mid.toFixed(1)}:1 contrast against the picture behind it`, g.first);
        else if (mid && mid < 4.5 && px < 60)
          add('warn', 'contrast', `${s} has ${mid.toFixed(1)}:1 contrast (aim for 4.5)`, g.first);
        const need = Math.max(0.7, words / 3.6 + 0.25);
        if (!cap && !g.role && g.time < need * 0.85 && words > 1)
          add(
            g.time < need * 0.6 ? 'fail' : 'warn',
            'reading-time',
            `${s} is up for ${g.time.toFixed(1)}s; ${words} words need about ${need.toFixed(1)}s`,
            g.first,
          );
      }
      // same time, asked twice with a detour, must be the same frame
      const p = film.pages.at(-1),
        probeT = [0.31, 0.62, 0.87].map((x) => x * meta.duration),
        first = [];
      for (const t of probeT) first.push(await film.shoot(p, t));
      for (const [i, t] of [...probeT.entries()].reverse()) {
        const share = await p.evaluate(
          DIFFER,
          [first[i], await film.shoot(p, t)].map((b) => 'data:image/jpeg;base64,' + b.toString('base64')),
        );
        if (share > 0.002)
          add(
            'fail',
            'not-repeatable',
            `the same moment draws differently the second time (${(share * 100).toFixed(1)}% of the picture); something keeps state between frames or reads the clock`,
            t,
          );
      }
      if (film.errors.length) for (const e of new Set(film.errors)) add('fail', 'page-error', e.slice(0, 180));
      const f0 = rows[0];
      if (!f0.text.length && meta.aspect === '9:16')
        add(
          'info',
          'first-frame',
          'no page text on frame 0. Words painted in the scene are not counted, so look at the frame: fine if they are there or the picture stops the scroll',
          0,
        );
      if (meta.fps !== Math.round(meta.fps)) add('info', 'fps', `${meta.fps} fps`);
    } finally {
      await film.close();
    }
  } else {
    const i = await probe(arg);
    meta = { ...i.video, duration: i.duration, shots: null };
    audioFile = i.audio ? arg : null;
    if (!i.audio) add('warn', 'silent', 'the file has no audio track');
    if (i.video.pix !== 'yuv420p') add('warn', 'pixel-format', `${i.video.pix}; phones expect yuv420p`);
    if (i.video.codec !== 'h264') add('info', 'codec', i.video.codec);
    const rate = (fs.statSync(arg).size * 8) / 1e6 / i.duration;
    if (i.video.codec === 'h264' && rate > 48)
      add(
        'info',
        'heavy-file',
        `${rate.toFixed(0)} Mbit/s; feeds shrink it anyway, and 30 looks the same (oc render without --crf)`,
      );
  }

  const src = isFile ? { kind: 'video', meta } : { kind: 'film', meta },
    en = await energy(arg, src, { rate: RATE, frames });
  if (en.luma[0] < 0.012 && en.luma[1] < 0.014)
    add('fail', 'black-start', 'the film opens on black; that is the cover image and the first impression', 0);
  let still = 0;
  en.move.forEach((v, i) => {
    if (v < 0.0008) still++;
    else {
      if (still >= 1.8 * RATE)
        add('warn', 'dead-air', `nothing moves for ${(still / RATE).toFixed(1)}s`, (i - still) / RATE);
      still = 0;
    }
  });
  if (still >= 2.2 * RATE)
    add(
      'warn',
      'dead-air',
      `nothing moves for the last ${(still / RATE).toFixed(1)}s`,
      (en.move.length - still) / RATE,
    );
  // Flashing faster than half the sampling rate hides between the samples, so a finished file is read frame by frame.
  const pace = isFile ? meta.fps : RATE,
    { luma } = isFile ? await energy(arg, src, { rate: pace }) : en,
    turns = turnsOf(luma).map((i) => i / pace),
    hit = turns.findIndex((t, i) => turns[i + 6] - t < 1);
  if (hit >= 0)
    add(
      'fail',
      'flashing',
      'more than three full-screen flashes in a second can trigger seizures; slow it down or shrink it',
      turns[hit],
    );
  // A graphics card that gives up leaves one black picture between two good ones. Too short to notice on a sheet, plain to see in motion.
  if (isFile)
    for (const i of lostIn(luma))
      add(
        'fail',
        'lost-frame',
        'one black frame between two good ones; render this shot again (oc render --shot)',
        i / pace,
      );
  if (audioFile && !fs.existsSync(audioFile))
    add('fail', 'audio-missing', `${path.relative(process.cwd(), audioFile)} has not been made yet`);
  else if (audioFile) {
    const [l, a] = await Promise.all([loudness(audioFile), pcm(audioFile)]);
    if (isFile && Math.abs(l.lufs + 14) > 1.6) add('warn', 'loudness', `${l.lufs} LUFS; feeds play back around -14`);
    if (l.peak > -0.4 && isFile)
      add('warn', 'peaks', `true peak ${l.peak} dB may distort after upload (stay under -1)`);
    const d = a[0].length / 48000;
    if (d < meta.duration - 0.25)
      add('warn', 'audio-short', `audio ends at ${d.toFixed(1)}s, picture at ${meta.duration.toFixed(1)}s`);
    let c = 0;
    for (const x of a)
      for (let i = 0, run = 0; i < x.length; i++) {
        run = Math.abs(x[i]) > 0.999 ? run + 1 : 0;
        if (run === 3) c++;
      }
    if (c > 8) add('fail', 'clipping', `the sound hits the ceiling and flattens ${c} times`);
  } else if (!isFile) add('warn', 'silent', 'no audio is attached; sound is half of the result');
  if (meta.shots) {
    const D = meta.shots.map((s) => s.end - s.start),
      avg = meta.duration / D.length;
    if (D.length > 4 && Math.max(...D) - Math.min(...D) < 0.12 * avg)
      add('warn', 'metronome', 'every shot is the same length; vary the rhythm so something can feel fast');
  }
  const rank = { fail: 0, warn: 1, info: 2 };
  F.sort((a, b) => rank[a.level] - rank[b.level] || (a.at ?? 0) - (b.at ?? 0));
  return { pass: !F.some((f) => f.level === 'fail'), findings: F, duration: meta.duration };
}
