// Voice-over and transcription, on this machine, with no account. Runs as its own process because the speech
// runtime does not always shut down cleanly; results are written to a file first.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { needPath, pcm, Hint } from './home.mjs';
import { wav, SR } from './synth.mjs';

const load = async (pkg) => {
  const m = await import(needPath(pkg));
  return m.pipeline || m.KokoroTTS ? m : m.default;
};
const norm = (w) =>
  w
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Match script words to heard words, so captions carry the script's spelling and the recording's timing. */
export function align(script, heard) {
  const a = script.map(norm),
    b = heard.map((h) => norm(h.w)),
    n = a.length,
    m = b.length,
    sim = (x, y) => {
      if (x === y) return 2;
      if (!x || !y) return -1;
      let s = 0;
      while (s < Math.min(x.length, y.length) && x[s] === y[s]) s++;
      return s / Math.max(x.length, y.length) > 0.5 ? 1 : -0.6;
    };
  const D = [...Array(n + 1)].map(() => new Float32Array(m + 1));
  for (let i = 1; i <= n; i++) D[i][0] = -i * 0.7;
  for (let j = 1; j <= m; j++) D[0][j] = -j * 0.7;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      D[i][j] = Math.max(D[i - 1][j - 1] + sim(a[i - 1], b[j - 1]), D[i - 1][j] - 0.7, D[i][j - 1] - 0.7);
  const hit = Array(n).fill(null);
  for (let i = n, j = m; i > 0 && j > 0;) {
    if (Math.abs(D[i][j] - (D[i - 1][j - 1] + sim(a[i - 1], b[j - 1]))) < 1e-4) {
      hit[--i] = heard[--j];
    } else if (Math.abs(D[i][j] - (D[i - 1][j] - 0.7)) < 1e-4) i--;
    else j--;
  }
  const out = script.map((w, i) => ({ w, s: hit[i]?.s ?? null, e: hit[i]?.e ?? null })),
    end = heard.at(-1)?.e ?? 0;
  for (let i = 0; i < n; i++)
    if (out[i].s === null) {
      let j = i;
      while (j < n && out[j].s === null) j++;
      const from = out[i - 1]?.e ?? heard[0]?.s ?? 0,
        to = Math.max(from, out[j]?.s ?? end),
        tot = script.slice(i, j).reduce((s, w) => s + w.length + 1, 0);
      let t = from;
      for (let k = i; k < j; k++) {
        const d = ((to - from) * (script[k].length + 1)) / tot;
        out[k].s = t;
        out[k].e = t += d;
      }
    }
  for (let i = 1; i < n; i++) if (out[i].s < out[i - 1].s) out[i].s = out[i - 1].e;
  return out.map(({ w, s, e }) => ({ w, s: +s.toFixed(3), e: +Math.max(e, s + 0.04).toFixed(3) }));
}
/** The listener often stretches a word across the pause next to it. Give each word back only the part where a voice is heard. */
export function snap(words, x, rate = 16000, { pause = 0.2 } = {}) {
  const H = rate / 100,
    n = Math.floor(x.length / H),
    lev = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < H; j++) s += x[i * H + j] ** 2;
    lev[i] = 10 * Math.log10(s / H + 1e-9);
  }
  const sorted = [...lev].sort((a, b) => a - b),
    loud = sorted[Math.floor(n * 0.9)],
    floor = Math.max(loud - 50, sorted[Math.floor(n * 0.05)]);
  if (!(loud - floor > 14)) return words; // music or noise all the way through: no silence to measure against
  const quiet = (i) => lev[i] < floor + (loud - floor) * 0.3;
  return words.map((w) => {
    const a = Math.max(0, Math.round(w.s * 100)),
      b = Math.min(n, Math.round(w.e * 100));
    let best = [0, 0],
      from = -1;
    for (let i = a; i <= b; i++) {
      if (i < b && quiet(i)) {
        if (from < 0) from = i;
      } else if (from >= 0) {
        if (i - from > best[1] - best[0]) best = [from, i];
        from = -1;
      }
    }
    if (best[1] - best[0] < pause * 100 || best[1] - best[0] >= b - a) return w;
    return best[0] - a > b - best[1]
      ? { ...w, e: +(best[0] / 100 + 0.03).toFixed(3) }
      : { ...w, s: +(best[1] / 100 - 0.03).toFixed(3) };
  });
}
const ears = {}; // the listening model loads once per run, not once per line
// These exact versions of the listening models were tested. A model page can change under the same name.
const REVISION = {
  base: '608c49e61301901684bc36cac8f74b95ff6b5a8e',
  small: '65caa70f294b46e1c33ff820aae6b16d048ab818',
};
async function hear(mono16k, { language, model = 'base' } = {}) {
  const asr = await (ears[model] ??= load('@huggingface/transformers').then((TF) =>
    TF.pipeline('automatic-speech-recognition', `onnx-community/whisper-${model}_timestamped`, {
      dtype: 'q8',
      ...(REVISION[model] && { revision: REVISION[model] }),
    }),
  ));
  const o = await asr(mono16k, {
    return_timestamps: 'word',
    chunk_length_s: 30,
    stride_length_s: 5,
    ...(language ? { language } : {}),
  });
  return o.chunks
    .filter((c) => c.text.trim() && !/^\s*[\[(♪]/.test(c.text))
    .map((c) => ({ w: c.text.trim(), s: c.timestamp[0], e: c.timestamp[1] ?? c.timestamp[0] + 0.3 }));
}
const to16 = (x, sr) => {
  const r = sr / 16000,
    y = new Float32Array(Math.floor(x.length / r));
  for (let i = 0; i < y.length; i++) {
    const p = i * r,
      j = Math.floor(p);
    y[i] = x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j);
  }
  return y;
};
/** Script format: one line = one breath. `[0.6]` alone on a line = a pause in seconds. `# ` lines are notes. */
export const parseScript = (t) =>
  t
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const m = /^\[(\d*\.?\d+)s?\]$/.exec(l);
      return m ? { pause: +m[1] } : { text: l };
    });

const jobs = {
  async voice({ script, out, voice, speed, gap }) {
    const K = await load('kokoro-js'),
      tts = await K.KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
    if (!tts.voices[voice]) throw new Hint(`Unknown voice "${voice}". Have: ${Object.keys(tts.voices).join(', ')}`);
    const lines = parseScript(fs.readFileSync(script, 'utf8')),
      parts = [],
      words = [],
      marks = [];
    let t = 0.05;
    const sil = (s) => parts.push(new Float32Array(Math.round(s * 24000)));
    sil(t);
    for (const [i, l] of lines.entries()) {
      if (l.pause) {
        sil(l.pause);
        t += l.pause;
        continue;
      }
      const a = await tts.generate(l.text.replace(/[*_]/g, ''), { voice, speed });
      let x = a.audio,
        s = 0,
        e = x.length;
      while (s < e && Math.abs(x[s]) < 0.006) s++;
      while (e > s && Math.abs(x[e - 1]) < 0.006) e--;
      s = Math.max(0, s - 480);
      e = Math.min(x.length, e + 1200);
      x = x.slice(s, e);
      for (let k = 0; k < 240; k++) {
        x[k] *= k / 240;
        x[x.length - 1 - k] *= k / 240;
      }
      const heard = await hear(to16(x, 24000)),
        w = align(
          l.text.replace(/[*_]/g, '').split(/\s+/),
          heard.length ? heard : [{ w: '', s: 0, e: x.length / 24000 }],
        ),
        d = x.length / 24000;
      for (const q of w)
        words.push({ w: q.w, s: +(q.s + t).toFixed(3), e: +(Math.min(q.e, d) + t).toFixed(3), line: marks.length });
      marks.push({ text: l.text, start: +t.toFixed(3), end: +(t + d).toFixed(3) });
      parts.push(x);
      t += d;
      if (lines[i + 1] && !lines[i + 1].pause) {
        sil(gap);
        t += gap;
      }
    }
    sil(0.15);
    const n = parts.reduce((s, p) => s + p.length, 0),
      all = new Float32Array(n);
    let o = 0;
    for (const p of parts) {
      all.set(p, o);
      o += p.length;
    }
    const up = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const g = (k) => all[Math.max(0, Math.min(n - 1, k))];
      up[i * 2] = all[i];
      up[i * 2 + 1] = -0.0625 * g(i - 1) + 0.5625 * all[i] + 0.5625 * g(i + 1) - 0.0625 * g(i + 2);
    }
    let pk = 0;
    for (const v of up) pk = Math.max(pk, Math.abs(v));
    for (let i = 0; i < up.length; i++) up[i] *= 0.8 / pk; // even level, headroom for the mix
    fs.writeFileSync(out, wav([up, up], SR));
    return { duration: +(n / 24000).toFixed(3), lines: marks, words };
  },
  async transcribe({ file, language, model }) {
    const x = await pcm(file, { mono: true, rate: 16000 });
    return { words: snap(await hear(x, { language, model }), x) };
  },
};
export function speech(job, args) {
  needPath('@huggingface/transformers');
  const res = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || process.env.TEMP || '/tmp', 'oc-')), 'r.json');
  return new Promise((ok, no) => {
    const c = spawn(process.execPath, [fileURLToPath(import.meta.url), job, JSON.stringify(args), res], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let err = '';
    c.stderr.on('data', (d) => (err += d));
    c.on('close', () => {
      try {
        const r = JSON.parse(fs.readFileSync(res));
        fs.rmSync(path.dirname(res), { recursive: true, force: true });
        r.error ? no(new Hint(r.error)) : ok(r);
      } catch {
        no(new Error('speech worker failed: ' + err.slice(-600)));
      }
    });
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , job, args, res] = process.argv;
  let r;
  try {
    r = await jobs[job](JSON.parse(args));
  } catch (e) {
    r = { error: e.message.slice(0, 600) };
  }
  fs.writeFileSync(res + '.t', JSON.stringify(r));
  fs.renameSync(res + '.t', res);
  process.kill(process.pid, 'SIGKILL');
}
