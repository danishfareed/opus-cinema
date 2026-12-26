// Claude cannot watch a video or hear a mix. These turn time into pictures it can read.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openFilm, launch, defaultTabs, codecOf } from './stage.mjs';
import { develop } from './render.mjs';
import { ff, probe, pcm, loudness, Hint, still } from './home.mjs';
import { fft } from './synth.mjs';

export const uri = (b, t = 'png') => `data:image/${t};base64,${b.toString('base64')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export async function snap(html, file, { width = 1600, browser } = {}) {
  const b = browser ?? (await launch()),
    p = await b.newPage({ viewport: { width, height: 400 } });
  p.setDefaultTimeout(150000); // big pictures on a busy machine
  await p.setContent(
    `<style>*{box-sizing:border-box}body{margin:0;background:#141416;color:#d8d8dc;font:13px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;width:${width}px}h1{font-size:15px;margin:0;padding:12px 14px 4px;font-weight:600}img{display:block}</style>${html}`,
    { waitUntil: 'load' },
  );
  await p.waitForFunction(() => window.__done !== false);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await p.screenshot({ path: file, fullPage: true });
  await p.close();
  if (!browser) await b.close();
  return file;
}

/** Where a picture of this film goes. An older one is taken away first: if this run fails, nobody reviews yesterday's film by mistake. */
function slot(arg, name, out) {
  const full = path.resolve(arg),
    video = !/\.html$/.test(full) && path.extname(full) && !(fs.existsSync(full) && fs.statSync(full).isDirectory()),
    home = video || /\.html$/.test(full) ? path.dirname(full) : full,
    file = out ?? path.join(video && path.basename(home) === 'out' ? home : path.join(home, 'out'), name);
  if (!out) fs.rmSync(file, { force: true });
  return file;
}
/** A film folder or any video file behind one interface. */
export async function source(arg, { scale = 1, samples = 0.35, tabs = 1, grade = true, fast = false } = {}) {
  if (fs.existsSync(arg) && fs.statSync(arg).isFile() && !/\.html$/.test(arg)) {
    const i = await probe(arg);
    if (!i.video) throw new Hint(`${arg} has no picture`);
    let plan = null; // a film's own render: its cuts are written down beside it. Only read, never run: a video may come from anywhere
    try {
      plan = JSON.parse(fs.readFileSync(arg.replace(/\.\w+$/, '.json'), 'utf8'));
    } catch {}
    const known = Array.isArray(plan?.shots) && plan.shots.length > 0 && Math.abs(plan.duration - i.duration) < 0.1;
    const meta = {
      ...i.video,
      duration: i.duration,
      shots: known ? plan.shots.map((s) => ({ id: String(s.id), start: +s.start, end: +s.end })) : null,
      cues: known ? (plan.cues ?? {}) : {},
      dir:
        path.basename(path.dirname(path.resolve(arg))) === 'out'
          ? path.dirname(path.dirname(path.resolve(arg)))
          : path.dirname(path.resolve(arg)),
      audioFile: i.audio ? arg : null,
    };
    const many = async (ts) => {
      const out = [];
      for (let k = 0; k < ts.length; k += 6)
        out.push(
          ...(await Promise.all(
            ts
              .slice(k, k + 6)
              .map(
                async (t) =>
                  (
                    await ff([
                      '-ss',
                      Math.max(0, Math.min(t, i.duration - 1.01 / i.video.fps)).toFixed(4),
                      '-i',
                      arg,
                      '-frames:v',
                      '1',
                      '-vf',
                      still(i.video, `${Math.round((i.video.width * scale) / 2) * 2}:-2`, 'png'),
                      '-c:v',
                      'png',
                      '-f',
                      'image2pipe',
                      '-',
                    ])
                  ).stdout,
              ),
          )),
        );
      return out;
    };
    return { kind: 'video', meta, many, frame: async (t) => (await many([t]))[0], close: async () => {}, file: arg };
  }
  const f = await openFilm(arg, { scale, samples, tabs, still: !fast, fast }),
    a = f.meta.audio && path.join(f.meta.dir, f.meta.audio);
  f.meta.audioFile = a && fs.existsSync(a) ? a : null;
  const many = async (ts) => {
    const out = Array(ts.length);
    let k = 0;
    await Promise.all(
      f.pages.map(async (p) => {
        while (k < ts.length) {
          const i = k++;
          const png = await f.shoot(p, ts[i]);
          out[i] = grade ? await develop(png, f.meta, { scale, index: i }) : png;
        }
      }),
    );
    return out;
  };
  return { kind: 'film', meta: f.meta, many, frame: async (t) => (await many([t]))[0], close: f.close, film: f };
}

/** Cut points of a finished video, from frame-to-frame change. */
export async function cutsOf(file, { threshold = 0.3, fps = 30 } = {}) {
  const { stderr } = await ff(
    ['-i', file, '-vf', `scale=160:-2,select='gt(scene,${threshold})',showinfo`, '-an', '-f', 'null', '-'],
    { quiet: false },
  );
  return [...stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => +m[1]).filter((t, i, a) => !i || t - a[i - 1] > 2 / fps);
}
export async function shotsOf(src) {
  if (src.meta.shots) return src.meta.shots;
  const c = [0, ...(await cutsOf(src.file, { fps: src.meta.fps })), src.meta.duration];
  return (src.meta.shots = c.slice(0, -1).map((s, i) => ({ id: `s${i + 1}`, start: s, end: c[i + 1] })));
}

/** Motion energy over time: mean absolute change between small frames, 0..1, and mean brightness. */
export async function energy(arg, src, { rate = 10, frames = null } = {}) {
  const W = 72,
    H = Math.max(2, Math.round((W * src.meta.height) / src.meta.width / 2) * 2),
    n = Math.max(2, Math.floor(src.meta.duration * rate));
  let raw;
  if (src.kind === 'video')
    raw = (await ff(['-i', arg, '-vf', `fps=${rate},scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']))
      .stdout;
  else {
    const s = frames
      ? null
      : await source(arg, { scale: 0.2, samples: 0.05, tabs: Math.min(4, defaultTabs()), grade: false, fast: true });
    try {
      const pics = frames ?? (await s.many([...Array(n)].map((_, i) => i / rate)));
      raw = (
        await ff(
          [
            '-f',
            'image2pipe',
            '-c:v',
            codecOf(pics[0]),
            '-framerate',
            String(rate),
            '-i',
            '-',
            '-vf',
            `scale=${W}:${H}`,
            '-f',
            'rawvideo',
            '-pix_fmt',
            'rgb24',
            '-',
          ],
          { input: Buffer.concat(pics) },
        )
      ).stdout;
    } finally {
      await s?.close();
    }
  }
  const S = W * H * 3,
    N = Math.floor(raw.length / S),
    move = [],
    luma = [];
  for (let i = 0; i < N; i++) {
    let d = 0,
      l = 0;
    for (let k = 0; k < S; k++) {
      l += raw[i * S + k];
      if (i) d += Math.abs(raw[i * S + k] - raw[(i - 1) * S + k]);
    }
    move.push(d / S / 255);
    luma.push(l / S / 255);
  }
  return { rate, move, luma };
}
const curve = (v, w, h, color, max) => {
  const m = max ?? Math.max(1e-4, ...v);
  return `<polyline fill="none" stroke="${color}" stroke-width="1.6" points="${v.map((y, i) => `${((i / Math.max(1, v.length - 1)) * w).toFixed(1)},${(h - Math.min(1, y / m) * (h - 4) - 2).toFixed(1)}`).join(' ')}"/>`;
};
const tc = (t) => `${t.toFixed(2)}s`;

export async function sheet(arg, { n, out, width = 1800, scale = 0.4 } = {}) {
  const file = slot(arg, 'sheet.png', out),
    src = await source(arg, { scale, tabs: Math.min(4, defaultTabs()) });
  try {
    const { meta } = src,
      shots = await shotsOf(src),
      want = +(n ?? Math.max(12, Math.min(30, shots.length * 2))),
      T = [];
    if (want < shots.length)
      for (let i = 0; i < want; i++) T.push({ t: ((i + 0.5) / want) * meta.duration }); // more shots than tiles: sample evenly
    else
      for (const s of shots) {
        const k = Math.max(1, Math.round(((s.end - s.start) / meta.duration) * want));
        for (let i = 0; i < k; i++)
          T.push({
            t: s.start + (s.end - s.start) * (k === 1 ? 0.6 : 0.12 + (0.8 * i) / (k - 1)),
            id: s.id,
            first: !i,
          });
      }
    if (T[0].t > 0) T.unshift({ t: 0, id: 'frame 0', first: true });
    const [pngs, en] = await Promise.all([src.many(T.map((x) => x.t)), energy(arg, src)]),
      tall = meta.height > meta.width,
      cols = Math.min(T.length, tall ? 7 : meta.width === meta.height ? 6 : 4),
      tw = Math.floor((width - 14 * (cols + 1)) / cols),
      gw = width - 28,
      x = (t) => (t / meta.duration) * gw;
    const g = `<svg width="${gw}" height="96" style="margin:10px 14px;background:#1c1c20;display:block">${shots.map((s, i) => `<rect x="${x(s.start)}" y="0" width="${x(s.end - s.start)}" height="96" fill="${i % 2 ? '#24242a' : '#1c1c20'}"/><text x="${x(s.start) + 4}" y="12" fill="#8b8b95" font-size="10">${esc(s.id)}</text>`).join('')}${curve(en.move, gw, 96, '#ffb454', Math.max(0.03, ...en.move.map((v) => Math.min(v, 0.12))))}${curve(en.luma, gw, 96, '#5b8cff', 1)}</svg><div style="padding:0 14px 10px;color:#8b8b95">orange: movement between frames (flat = nothing happening, spikes = cuts)   blue: brightness</div>`;
    const tiles = T.map(
      (x, i) =>
        `<div style="width:${tw}px"><img src="${uri(pngs[i])}" width="${tw}"><div style="padding:3px 0 8px;color:${x.first ? '#ffb454' : '#9a9aa4'}">${tc(x.t)} ${esc(x.id ?? '')}</div></div>`,
    ).join('');
    const made = src.kind === 'video' ? `  made ${fs.statSync(arg).mtime.toTimeString().slice(0, 5)}` : '';
    await snap(
      `<h1>${esc(path.basename(arg))}  ${meta.width}×${meta.height}  ${meta.fps.toFixed(0)}fps  ${tc(meta.duration)}  ${shots.length} shots, average ${(meta.duration / shots.length).toFixed(2)}s${made}</h1>${g}<div style="display:flex;flex-wrap:wrap;gap:0 14px;padding:0 14px">${tiles}</div>`,
      file,
      { width },
    );
    return { file, shots: shots.length };
  } finally {
    await src.close();
  }
}
export const QUESTIONS = [
  'Tell me what happens, from the first picture to the last, in three or four sentences.',
  'Who or what is it about, and what do they want? Which picture tells you?',
  'Is there a moment where things turn? Give its number and what is decided or changed there.',
  'What is different in the last picture from the first?',
  'What did you not understand?',
  'At which number would you have stopped watching, if at any?',
];
/** The film for somebody who knows nothing: pictures and numbers, no names, times or notes, in a folder that says nothing. */
export async function audience(arg, { n, width = 1800 } = {}) {
  const src = await source(arg, { scale: 0.4, tabs: Math.min(4, defaultTabs()) });
  try {
    const { meta } = src,
      shots = await shotsOf(src),
      most = +(n ?? 21),
      each = Math.max(1, Math.min(5, Math.floor(most / shots.length))),
      T = shots
        .flatMap((s) => {
          const k = Math.max(1, Math.min(each, Math.ceil((s.end - s.start) / 0.7)));
          return Array.from(
            { length: k },
            (_, i) => s.start + (s.end - s.start) * (k === 1 ? 0.6 : 0.06 + (0.88 * i) / (k - 1)),
          );
        })
        .filter(
          (_, i, all) =>
            all.length <= most || Math.floor((i * most) / all.length) !== Math.floor(((i - 1) * most) / all.length),
        ),
      pngs = await src.many(T),
      cols = Math.min(T.length, meta.height > meta.width ? 7 : 4),
      tw = Math.floor((width - 14 * (cols + 1)) / cols),
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-')),
      file = path.join(dir, 'film.png');
    await snap(
      `<div style="display:flex;flex-wrap:wrap;gap:14px;padding:14px">${pngs.map((p, i) => `<div style="width:${tw}px"><img src="${uri(p)}" width="${tw}"><div style="padding:3px 0;color:#9a9aa4">${i + 1}</div></div>`).join('')}</div>`,
      file,
      { width },
    );
    return { file, pictures: T.length };
  } finally {
    await src.close();
  }
}
/** Consecutive frames across one moment, to judge spacing, arcs, overshoot and transitions. */
export async function strip(arg, from, to, { n = 14, out, width = 1800, scale = 0.4 } = {}) {
  const file = slot(arg, `strip-${from}-${to}.png`, out),
    src = await source(arg, { scale, tabs: 2 });
  try {
    const f = src.meta.fps,
      a = Math.round(from * f),
      b = Math.round(to * f),
      step = Math.max(1, Math.round((b - a) / (n - 1))),
      F = [];
    for (let i = a; i <= b; i += step) F.push(i / f);
    const pngs = await src.many(F),
      cols = Math.min(F.length, src.meta.height > src.meta.width ? 7 : 4),
      tw = Math.floor((width - 10 * (cols + 1)) / cols);
    await snap(
      `<h1>${tc(from)} → ${tc(to)}, every ${step} frame${step > 1 ? 's' : ''}</h1><div style="display:flex;flex-wrap:wrap;gap:0 10px;padding:8px 10px">${pngs.map((p, i) => `<div><img src="${uri(p)}" width="${tw}"><div style="padding:2px 0 8px;color:#9a9aa4">${F[i].toFixed(3)}</div></div>`).join('')}</div>`,
      file,
      { width },
    );
    return { file, frames: F.length };
  } finally {
    await src.close();
  }
}
/** Last frame before and first frame after each cut, with thirds, to check eye trace, screen direction and grade match. */
export async function cuts(arg, { out, width = 1800 } = {}) {
  const file = slot(arg, 'cuts.png', out),
    src = await source(arg, { scale: 0.4, tabs: Math.min(4, defaultTabs()) });
  try {
    const shots = await shotsOf(src),
      f = src.meta.fps,
      all = shots.slice(1),
      C = all.slice(0, 48);
    if (!C.length) throw new Hint('This film has no cuts');
    const T = C.flatMap((s) => [s.start - 1 / f, s.start + 0.5 / f]),
      P = await src.many(T),
      tall = src.meta.height > src.meta.width,
      per = tall ? 4 : 2,
      tw = Math.floor((width - 24 * (per + 1)) / per / 2) - 2,
      grid = `<svg viewBox="0 0 3 3" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><path d="M1 0V3M2 0V3M0 1H3M0 2H3" stroke="#fff" stroke-opacity=".35" stroke-width=".012"/></svg>`;
    await snap(
      `<h1>${C.length < all.length ? `The first ${C.length} of ${all.length} cuts` : 'Every cut'}: out | in</h1><div style="display:flex;flex-wrap:wrap;gap:0 24px;padding:8px 24px">${C.map((s, i) => `<div><div style="display:flex;gap:2px">${[0, 1].map((k) => `<div style="position:relative"><img src="${uri(P[i * 2 + k])}" width="${tw}">${grid}</div>`).join('')}</div><div style="padding:3px 0 12px">${tc(s.start)}  ${esc(shots[i].id)} → ${esc(s.id)}</div></div>`).join('')}</div>`,
      file,
      { width },
    );
    return { file, cuts: C.length };
  } finally {
    await src.close();
  }
}
/** Finished stills side by side, large enough to judge light and texture. */
export async function tile(pngs, times, file, { tall = true } = {}) {
  const cols = Math.min(pngs.length, tall ? 4 : 2),
    width = 1960,
    tw = Math.floor((width - 14 * (cols + 1)) / cols);
  return snap(
    `<div style="display:flex;flex-wrap:wrap;gap:0 14px;padding:14px">${pngs.map((p, i) => `<div><img src="${uri(p)}" width="${tw}"><div style="padding:3px 0 10px">${tc(times[i])}</div></div>`).join('')}</div>`,
    file,
    { width },
  );
}
/** The frame at the size a thumb sees it, under generic feed controls. */
export async function phone(arg, times, { out, width = 1500 } = {}) {
  const file = slot(arg, 'phone.png', out),
    src = await source(arg, { scale: 0.5 });
  try {
    const { meta } = src,
      T = times.length ? times : [0, 1, meta.duration * 0.5, meta.duration * 0.92],
      P = await src.many(T),
      w = 330,
      k = w / meta.width,
      h = meta.height * k,
      v = meta.height / meta.width > 1.6;
    const ui = v
      ? `<div style="position:absolute;right:9px;bottom:${h * 0.235}px;display:grid;gap:17px">${'<i style="display:block;width:31px;height:31px;border-radius:50%;background:#ffffffd9"></i>'.repeat(5)}</div><div style="position:absolute;left:12px;bottom:${h * 0.1}px;width:66%"><b style="display:block;width:44%;height:11px;border-radius:6px;background:#ffffffe6"></b><b style="display:block;margin-top:9px;width:96%;height:9px;border-radius:5px;background:#ffffffb8"></b><b style="display:block;margin-top:6px;width:70%;height:9px;border-radius:5px;background:#ffffffb8"></b></div><div style="position:absolute;left:0;right:0;bottom:0;height:${h * 0.065}px;background:#000c"></div><div style="position:absolute;left:28%;right:28%;top:${h * 0.055}px;height:11px;border-radius:6px;background:#ffffffc4"></div>`
      : '';
    await snap(
      `<h1>As seen in a feed (generic controls, not any one app)</h1><div style="display:flex;gap:26px;padding:14px;flex-wrap:wrap">${P.map((p, i) => `<div><div style="position:relative;width:${w}px;height:${h}px;border-radius:24px;overflow:hidden"><img src="${uri(p)}" width="${w}" height="${h}">${ui}</div><div style="padding:6px">${tc(T[i])}</div></div>`).join('')}</div>`,
      file,
      { width },
    );
    return { file };
  } finally {
    await src.close();
  }
}

const BANDS = [
  ['sub', 20, 60],
  ['low', 60, 250],
  ['mid', 250, 2000],
  ['presence', 2000, 6000],
  ['air', 6000, 16000],
];
/** The mix as a picture: waveform, loudness, spectrogram, with cuts, cues and words on the same time axis. */
export async function ears(file, { shots = [], cues = {}, words = [], out, width = 1800 } = {}) {
  const [[L, R], loud] = await Promise.all([pcm(file), loudness(file)]),
    sr = 48000,
    n = L.length,
    dur = n / sr,
    gw = width - 28,
    cols = Math.min(gw, 1400),
    N = 2048,
    rows = 150,
    mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = (L[i] + R[i]) / 2;
  const px = Buffer.alloc(cols * rows * 3),
    bands = BANDS.map(() => 0),
    wave = [],
    lev = [];
  for (let c = 0; c < cols; c++) {
    const s = Math.floor((c / cols) * n),
      e = Math.max(s + 1, Math.floor(((c + 1) / cols) * n));
    let p = 0,
      q = 0;
    for (let i = s; i < e; i++) {
      p = Math.max(p, Math.abs(mono[i]));
      q += mono[i] * mono[i];
    }
    wave.push(p);
    lev.push(q / (e - s));
    const m = fft(mono.subarray(Math.max(0, s - N / 2), Math.max(0, s - N / 2) + N), N);
    BANDS.forEach(([, a, b], k) => {
      for (let i = Math.max(1, Math.round((a * N) / sr)); i < (b * N) / sr; i++) bands[k] += m[i] * m[i];
    });
    for (let y = 0; y < rows; y++) {
      const f = 40 * (16000 / 40) ** (1 - y / (rows - 1)),
        i = (f * N) / sr,
        v = m[Math.min(N / 2 - 1, Math.round(i))],
        d = Math.max(0, Math.min(1, (20 * Math.log10(v + 1e-7) + 78) / 66)),
        o = (y * cols + c) * 3;
      px[o] = 255 * Math.min(1, d * 1.7) * d ** 0.4;
      px[o + 1] = 255 * d ** 1.9;
      px[o + 2] = 255 * (d < 0.45 ? d * 1.1 : 0.5 - (d - 0.45) * 0.5 + d ** 6 * 0.7);
    }
  }
  const win = Math.max(1, Math.round((0.4 / dur) * cols)),
    short = lev.map((_, i) => {
      let s = 0,
        k = 0;
      for (let j = Math.max(0, i - win); j <= i; j++) {
        s += lev[j];
        k++;
      }
      return Math.max(0, (10 * Math.log10(s / k + 1e-9) + 50) / 50);
    }),
    png = (
      await ff(
        [
          '-f',
          'rawvideo',
          '-pix_fmt',
          'rgb24',
          '-s',
          `${cols}x${rows}`,
          '-i',
          '-',
          '-frames:v',
          '1',
          '-c:v',
          'png',
          '-f',
          'image2pipe',
          '-',
        ],
        { input: px },
      )
    ).stdout,
    tot = bands.reduce((a, b) => a + b, 1e-12),
    x = (t) => (t / dur) * gw;
  const quiet = [];
  let q0 = null;
  short.forEach((v, i) => {
    const t = (i / cols) * dur;
    if (v < 0.12) q0 ??= t;
    else {
      if (q0 !== null && t - q0 > 0.35) quiet.push([q0, t]);
      q0 = null;
    }
  });
  const edge = mono.map((v, i) => v - 2 * (mono[i - 1] ?? 0) + (mono[i - 2] ?? 0));
  const hits = Object.entries(cues)
    .filter(([, t]) => typeof t === 'number' && t < dur)
    .map(([name, t]) => {
      const jump = (x, s, a = 960) => {
          let p = 1e-9,
            z = 1e-9;
          for (let i = 0; i < a; i++) {
            p += (x[s - a + i] ?? 0) ** 2;
            z += (x[s + i] ?? 0) ** 2;
          }
          return 10 * Math.log10(z / p);
        },
        rise = (u) => Math.max(jump(mono, Math.floor(u * sr)), jump(edge, Math.floor(u * sr))); // edge: only the bright part, where a click shows even over ringing bells
      let best = [-99, 0];
      for (let d = -0.09; d <= 0.09; d += 0.005) {
        const r = rise(t + d);
        if (r > best[0]) best = [r, d];
      }
      return { name, t, offset: best[0] > 3 ? Math.round(best[1] * 1000) : null, rise: +best[0].toFixed(1) };
    });
  const lines = `${shots
    .slice(1)
    .map((s) => `<line x1="${x(s.start)}" x2="${x(s.start)}" y1="0" y2="370" stroke="#fff" stroke-opacity=".35"/>`)
    .join(
      '',
    )}${shots.map((s) => `<text x="${x(s.start) + 4}" y="12" fill="#a0a0aa" font-size="11">${esc(s.id)}</text>`).join('')}${hits.map((c, i) => `<line x1="${x(c.t)}" x2="${x(c.t)}" y1="16" y2="370" stroke="#ff5d73" stroke-dasharray="3 3"/><text x="${x(c.t) + 3}" y="${26 + (i % 3) * 12}" fill="#ff8fa0" font-size="11">${esc(c.name)}</text>`).join('')}`;
  const o = out ?? path.join(path.dirname(file), 'ears.png');
  await snap(
    `<h1>${esc(path.basename(file))}  ${dur.toFixed(2)}s   ${loud.lufs} LUFS   range ${loud.range} LU   true peak ${loud.peak} dB</h1><svg width="${gw}" height="${words.length ? 412 : 372}" style="margin:8px 14px;background:#1a1a1e;display:block"><path d="${wave.map((v, i) => `M${((i / cols) * gw).toFixed(1)} ${(110 - v * 80).toFixed(1)}V${(110 + v * 80).toFixed(1)}`).join('')}" stroke="#6ea0ff" stroke-width="1.4"/>${curve(short, gw, 180, '#ffd166', 1)}<image href="${uri(png)}" x="0" y="200" width="${gw}" height="170" preserveAspectRatio="none"/>${lines}${words.map((w, i) => `<text x="${x(w.s)}" y="${386 + (i % 2) * 14}" fill="#c9f2c7" font-size="11">${esc(w.w)}</text>`).join('')}</svg><div style="padding:0 14px 12px;color:#9a9aa4">blue: waveform   yellow: loudness   below: spectrogram 40 Hz to 16 kHz   white: cuts   red: cues${words.length ? '   green: words' : ''}<br>balance: ${BANDS.map(([k], i) => `${k} ${(10 * Math.log10(bands[i] / tot)).toFixed(0)} dB`).join('   ')}</div>`,
    o,
    { width },
  );
  return {
    file: o,
    duration: +dur.toFixed(2),
    ...loud,
    balance: Object.fromEntries(BANDS.map(([k], i) => [k, +(10 * Math.log10(bands[i] / tot)).toFixed(1)])),
    quiet: quiet.map((a) => a.map((v) => +v.toFixed(2))),
    cues: hits,
  };
}
