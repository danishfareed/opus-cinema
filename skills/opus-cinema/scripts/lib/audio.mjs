// score.js → audio/mix.wav, and beat analysis for tracks people bring.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { pcm, loudness, Hint } from './home.mjs';
import { Studio, wav, fft, SR } from './synth.mjs';
import { openFilm } from './stage.mjs';
import { layout } from '../../engine/motion.js';

/** Shots and cues come from timeline.js when there is one (fast), otherwise from the film page itself. */
export async function timing(dir) {
  const f = path.join(dir, 'timeline.js');
  if (fs.existsSync(f)) {
    const m = await import(pathToFileURL(f).href + `?v=${fs.statSync(f).mtimeMs}`),
      shots = m.shots
        ? layout(m.shots).map(({ id, start, end, by }) => ({
            id,
            start,
            end,
            ...(by && { by }),
          }))
        : [];
    return {
      ...m,
      plan: m.shots ?? [],
      shots,
      cues: m.cues ?? {},
      duration: m.duration ?? Math.max(...shots.map((s) => s.end)),
    };
  }
  const film = await openFilm(dir, { samples: 0.05 });
  await film.close();
  return film.meta;
}
export async function score(dir) {
  dir = path.resolve(dir);
  const sf = path.join(dir, 'score.js');
  if (!fs.existsSync(sf)) throw new Hint(`No score.js in ${dir}`);
  const T = await timing(dir),
    m = await import(pathToFileURL(sf).href + `?v=${Date.now()}`),
    files = {};
  for (const f of m.files ?? []) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p))
      throw new Hint(
        `score.js asks for ${f}, which does not exist. A recording has to be put there: a phone is good enough`,
      );
    files[f] = await pcm(p);
  }
  const s = new Studio(T.duration, { seed: m.seed ?? 1, cues: T.cues, shots: T.shots, files, loop: !!m.loop });
  await m.default(s, T);
  const out = path.join(dir, 'audio', 'mix.wav');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, wav(s.mix(m.master ?? {})));
  const wf = path.join(dir, 'audio', 'words.json');
  return {
    file: out,
    timing: T,
    silent: m.silent ?? [],
    words: fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf)) : [],
    ...(await loudness(out)),
  };
}
/** Tempo, beats, downbeats and energy sections of a music track. */
export async function beats(file) {
  const x = await pcm(file, { mono: true, rate: 24000 }),
    sr = 24000,
    H = 240,
    N = 1024,
    n = Math.floor((x.length - N) / H),
    flux = new Float32Array(n),
    low = new Float32Array(n),
    rms = new Float32Array(n);
  let prev = null;
  for (let i = 0; i < n; i++) {
    const m = fft(x.subarray(i * H, i * H + N), N);
    let f = 0,
      l = 0,
      e = 0;
    for (let k = 1; k < 400; k++) {
      const v = Math.log1p(m[k] * 200);
      if (prev) {
        const d = Math.max(0, v - prev[k]);
        f += d;
        if (k < 8) l += d;
      }
      m[k] = v;
      e += v;
    }
    flux[i] = f;
    low[i] = l;
    rms[i] = e;
    prev = m;
  }
  const fr = sr / H,
    on = flux.map((v, i) => {
      let s = 0,
        c = 0;
      for (let j = Math.max(0, i - 40); j < Math.min(n, i + 40); j++) {
        s += flux[j];
        c++;
      }
      return Math.max(0, v - s / c);
    });
  let best = [0, 0];
  for (let bpm = 60; bpm <= 190; bpm += 0.25) {
    const L = (60 * fr) / bpm;
    let s = 0;
    for (const [m, w] of [
      [1, 1],
      [2, 0.6],
      [4, 0.45],
    ]) {
      let q = 0,
        c = 0;
      for (let i = 0; i + L * m + 1 < n; i++) {
        const j = i + L * m,
          a = Math.floor(j);
        q += on[i] * (on[a] + (on[a + 1] - on[a]) * (j - a));
        c++;
      }
      s += (w * q) / Math.max(1, c);
    }
    s *= Math.exp(-0.5 * (Math.log2(bpm / 118) / 0.9) ** 2);
    if (s > best[1]) best = [bpm, s];
  }
  if (!best[0]) throw new Hint('No beat found: the track is silent, or shorter than a second');
  const bpm = best[0],
    L = (60 * fr) / bpm;
  let ph = [0, -1];
  for (let p = 0; p < L; p += 0.5) {
    let s = 0;
    for (let t = p; t < n; t += L) s += on[Math.round(t)] ?? 0;
    if (s > ph[1]) ph = [p, s];
  }
  const grid = [];
  for (let t = ph[0]; t < n; t += L) {
    let b = [t, -1];
    for (let d = -3; d <= 3; d++) {
      const v = (on[Math.round(t + d)] ?? 0) * (1 - Math.abs(d) * 0.08);
      if (v > b[1]) b = [t + d, v];
    }
    t += (b[0] - t) * 0.12;
    grid.push(t);
  }
  let down = [0, -1];
  for (let o = 0; o < 4; o++) {
    let s = 0;
    for (let i = o; i < grid.length; i += 4) s += low[Math.round(grid[i])] ?? 0;
    if (s > down[1]) down = [o, s];
  }
  const T = grid.map((g) => +((g * H + N / 2) / sr).toFixed(3)),
    bars = T.filter((_, i) => i % 4 === down[0]),
    lev = bars.map((t, i) => {
      const a = Math.round((t * sr) / H),
        b = Math.round(((bars[i + 1] ?? x.length / sr) * sr) / H);
      let s = 0;
      for (let j = a; j < b; j++) s += rms[j] ?? 0;
      return s / Math.max(1, b - a);
    }),
    mx = Math.max(...lev, 1e-9),
    drops = bars.filter((_, i) => i > 1 && lev[i] > 0.75 * mx && lev[i] - Math.min(lev[i - 1], lev[i - 2]) > 0.16 * mx);
  return {
    bpm: +bpm.toFixed(2),
    duration: +(x.length / sr).toFixed(3),
    beats: T,
    bars,
    energy: lev.map((v) => +(v / mx).toFixed(2)),
    lifts: drops,
  };
}
