// film.html → master.mp4. Frames are photographed in parallel, put back in order, graded and encoded in one pass.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openFilm, defaultTabs } from './stage.mjs';
import { ffmpegPath, ff, probe, loudness, Hint, SKILL } from './home.mjs';
import { graph } from './looks.mjs';

/** Frames that take many seconds each are kept until the film is done, so a stopped render carries on where it was.
 *  The folder name is a fingerprint of the film and the engine: change either and it starts afresh. */
function frameStore(dir, settings) {
  const h = crypto.createHash('sha1').update(JSON.stringify(settings)),
    walk = (d) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        if (f.name === 'out' || f.name.startsWith('.')) continue;
        const p = path.join(d, f.name);
        if (fs.statSync(p).isDirectory()) walk(p);
        else if (!/^(score\.js|.*\.(md|wav|mp3))$/.test(f.name)) h.update(f.name).update(fs.readFileSync(p));
      }
    };
  walk(dir);
  walk(path.join(SKILL, 'engine'));
  const at = path.join(dir, 'out', `.frames-${h.digest('hex').slice(0, 10)}`);
  fs.mkdirSync(at, { recursive: true });
  const file = (i) => path.join(at, `${String(i).padStart(6, '0')}.png`);
  return {
    get: (i) => (fs.existsSync(file(i)) ? fs.readFileSync(file(i)) : null),
    put(i, b) {
      fs.writeFileSync(file(i) + '.tmp', b);
      fs.renameSync(file(i) + '.tmp', file(i));
    },
    count: () => fs.readdirSync(at).filter((f) => f.endsWith('.png')).length,
    clear: () => fs.rmSync(at, { recursive: true, force: true }),
  };
}

/** Raise the mix to its loudness and hold the peaks. It limits at four times the sample rate, because the loudest moment
 *  of a click lies between two samples, where an ordinary limiter doesn't look and a phone distorts. */
export const ceiling = (gain) =>
  `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=0.8:level=false:attack=4:release=60,aresample=48000`;

/** Frames far below both neighbours while the neighbours agree: a graphics card gave up for a moment. Works on brightness and on file sizes. */
export const lostIn = (v) =>
  v.flatMap((l, i) => {
    const a = v[i - 1],
      b = v[i + 1];
    return a > 0.03 && b > 0.03 && l < 0.35 * Math.min(a, b) && Math.abs(a - b) < 0.25 * Math.max(a, b) ? [i] : [];
  });

/** Film grain is expensive to store. Past this rate nobody sees a difference and a phone struggles to send the file. */
const cap = (w, h, fps, k = 1) => `${Math.max(6, Math.round((k * 30 * w * h * fps) / (1080 * 1920 * 30)))}M`;

export async function render(dir, o = {}) {
  const draft = !!o.draft,
    t0 = Date.now(),
    scale = +(o.scale ?? (draft ? 0.5 : 1)),
    quality = +(o.samples ?? (draft ? 0.25 : 1));
  const film = await openFilm(dir, {
    scale,
    samples: quality,
    tabs: +(o.tabs ?? defaultTabs()),
    alpha: !!o.alpha,
    fast: draft && !o.alpha,
  });
  const { meta, pages } = film,
    fps = draft ? Math.min(meta.fps, 24) : meta.fps,
    even = (x) => Math.round((x * scale) / 2) * 2,
    w = even(meta.width),
    h = even(meta.height);
  let from = +(o.from ?? 0),
    to = Math.min(+(o.to ?? meta.duration), meta.duration);
  if (o.shot) {
    const s = meta.shots.find((x) => x.id === o.shot);
    if (!s) {
      await film.close();
      throw new Hint(`No shot "${o.shot}". Shots: ${meta.shots.map((x) => x.id).join(', ')}`);
    }
    from = s.start;
    to = s.end;
  }
  const partial = from > 0 || to < meta.duration,
    N = Math.max(1, Math.round((to - from) * fps)),
    sub = draft ? 1 : Math.max(1, Math.round(meta.samples)),
    open = meta.shutter / 360 / fps;
  const outDir = path.join(meta.dir, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const ext = o.alpha ? 'mov' : 'mp4',
    name = o.out
      ? path.resolve(path.extname(o.out) ? o.out : `${o.out}.${ext}`)
      : path.join(
          outDir,
          `${draft ? 'draft' : 'master'}${o.shot ? '-' + o.shot : partial ? `-${from.toFixed(1)}-${to.toFixed(1)}` : ''}.${ext}`,
        ),
    tmp = name.replace(/(\.\w+)$/, '.part$1');
  const audioFile = meta.audio && !o.mute ? path.join(meta.dir, meta.audio) : null;
  if (audioFile && !fs.existsSync(audioFile)) {
    await film.close();
    throw new Hint(`film({ audio: '${meta.audio}' }) does not exist yet. Run: oc sound ${dir} (or render with --mute)`);
  }
  const ain = [];
  let af = null;
  if (audioFile) {
    ain.push('-ss', String(from), '-t', String(to - from), '-i', audioFile);
    const l = await loudness(audioFile),
      target = +(o.lufs ?? -14),
      gain = Number.isFinite(l.lufs) ? Math.max(-20, Math.min(20, target - l.lufs)) : 0;
    af = `${ceiling(gain)},apad`;
  }
  const blur =
    sub > 1
      ? `tmix=frames=${sub}:weights='${Array(sub).fill(1).join(' ')}',select='eq(mod(n\\,${sub})\\,${sub - 1})',setpts=N/(${fps}*TB)`
      : null;
  const look = o.alpha ? 'none' : (o.look ?? meta.look),
    g = graph(look, { w, h, fps, input: '[s]' }),
    chain = `[0:v]${blur ? blur + ',' : ''}scale=${w}:${h}:flags=lanczos[s];${o.alpha ? '[s]null[out]' : g};[out]${o.alpha ? 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuva444p10le,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709' : 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p'}[v]`;
  const enc = o.alpha
    ? [
        '-c:v',
        'prores_ks',
        '-profile:v',
        '4',
        '-qscale:v',
        '9',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
      ]
    : [
        '-c:v',
        'libx264',
        '-preset',
        draft ? 'veryfast' : 'slow',
        '-crf',
        String(o.crf ?? (draft ? 24 : 17)),
        ...(o.crf || draft ? [] : ['-maxrate', cap(w, h, fps), '-bufsize', cap(w, h, fps, 2)]),
        '-profile:v',
        'high',
        '-g',
        String(Math.round(fps * 2)),
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_range',
        'tv',
        '-movflags',
        '+faststart',
      ];
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-c:v',
    draft && !o.alpha ? 'mjpeg' : 'png',
    '-framerate',
    String(fps * sub),
    '-i',
    '-',
    ...ain,
    '-filter_complex',
    chain + (af ? `;[1:a]${af}[a]` : ''),
    '-map',
    '[v]',
    ...(af ? ['-map', '[a]', '-c:a', o.alpha ? 'pcm_s16le' : 'aac', ...(o.alpha ? [] : ['-b:a', '320k'])] : []),
    ...enc,
    '-r',
    String(fps),
    '-t',
    String(N / fps),
    tmp,
  ];
  const enco = spawn(ffmpegPath(), args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '',
    dead = null;
  enco.stderr.on('data', (d) => (err += d));
  enco.stdin.on('error', () => {});
  const done = new Promise((ok) =>
    enco.on('close', (c, signal) => {
      if (c || signal)
        dead = new Error(
          `ffmpeg ${signal ? `was stopped (${signal})` : 'failed'}: ` + err.trim().split('\n').slice(-5).join('\n'),
        );
      ok();
    }),
  );
  const store =
    meta.weight === 'heavy' && !draft
      ? frameStore(meta.dir, { scale, quality, fps, from, sub, alpha: !!o.alpha })
      : null;
  if (store?.count() && !o.quiet) process.stderr.write(`  carrying on: ${store.count()} frames are already done\n`);
  const ready = new Map(),
    weight = [];
  let next = 0,
    take = 0,
    last = 0,
    wake = [];
  const say = () => {
    const n = Date.now();
    if (o.quiet || (n - last < 4000 && next < N)) return;
    last = n;
    const el = (n - t0) / 1000;
    process.stderr.write(
      `  ${String(next).padStart(5)}/${N} frames  ${(next / el).toFixed(1)} fps  ${next < N && next ? `~${Math.ceil(((N - next) * el) / next)}s left` : ''}\n`,
    );
  };
  const flush = async (p) => {
    while (ready.has(next) && (ready.has(next + 1) || next === N - 1)) {
      const imgs = ready.get(next);
      if (sub === 1 && lostIn([weight[next - 1], weight[next], weight[next + 1]]).length) {
        const t = from + next / fps,
          again = await film.shoot(p, t); // an empty picture between two full ones: draw it once more, and keep the fuller one
        if (again.length > imgs[0].length * 1.5) {
          imgs[0] = again;
          weight[next] = again.length;
          store?.put(next, again);
          process.stderr.write(`  the frame at ${t.toFixed(2)}s came back empty and was drawn again\n`);
        }
      }
      ready.delete(next);
      next++;
      for (const b of imgs)
        if (!enco.stdin.write(b)) await Promise.race([new Promise((r) => enco.stdin.once('drain', r)), done]);
      say();
    }
    wake.splice(0).forEach((f) => f());
  };
  let chainP = Promise.resolve();
  try {
    await Promise.all(
      pages.map(async (p) => {
        while (take < N && !dead) {
          const i = take++;
          while (i - next > pages.length * 6 && !dead)
            await new Promise((r) => {
              wake.push(r);
              setTimeout(r, 500);
            });
          const t = from + i / fps,
            imgs = [],
            kept = sub === 1 && store?.get(i);
          if (kept) imgs.push(kept);
          else if (sub === 1) {
            const b = await film.shoot(p, t);
            store?.put(i, b);
            imgs.push(b);
          } else {
            const a = await film.shoot(p, t),
              z = await film.shoot(p, t + (open * (sub - 1)) / sub);
            if (a.equals(z)) imgs.push(...Array(sub).fill(a));
            else {
              imgs.push(a);
              for (let k = 1; k < sub - 1; k++) imgs.push(await film.shoot(p, t + (open * k) / sub));
              imgs.push(z);
            }
          }
          weight[i] = imgs[0].length;
          ready.set(i, imgs);
          await (chainP = chainP.then(() => flush(p)));
        }
      }),
    );
    await chainP;
    enco.stdin.end();
    await done;
    if (dead) throw dead;
  } catch (e) {
    enco.kill();
    fs.rmSync(tmp, { force: true });
    throw dead ?? e;
  } finally {
    await film.close();
  }
  const info = await probe(tmp); // only a file that opens may replace the last good one
  fs.renameSync(tmp, name);
  store?.clear();
  if (!partial && path.dirname(name) === outDir)
    fs.writeFileSync(
      name.replace(/\.\w+$/, '.json'), // so that sheets of this video know its cuts by name
      JSON.stringify({ duration: meta.duration, shots: meta.shots, cues: meta.cues }),
    );
  if (film.errors.length)
    process.stderr.write(`  page messages: ${[...new Set(film.errors)].slice(0, 4).join(' | ')}\n`);
  return { file: name, seconds: (Date.now() - t0) / 1000, frames: N, tabs: pages.length, ...info };
}

/** One graded still, exactly as the master will show it. */
export async function develop(png, meta, { look, scale = 1, index = 0 } = {}) {
  const w = Math.round((meta.width * scale) / 2) * 2,
    h = Math.round((meta.height * scale) / 2) * 2,
    lk = look ?? meta.look;
  if (!lk || lk === 'none') return png;
  return (
    await ff(
      [
        '-f',
        'png_pipe',
        '-i',
        '-',
        '-filter_complex',
        `[0:v]scale=${w}:${h}[s];${graph(lk, { w, h, fps: 1, input: '[s]', frame: index })}`,
        '-map',
        '[out]',
        '-frames:v',
        '1',
        '-c:v',
        'png',
        '-f',
        'image2pipe',
        '-',
      ],
      { input: png },
    )
  ).stdout;
}
