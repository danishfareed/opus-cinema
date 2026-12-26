// stage.py + timeline.js → frames filmed by Blender → a clip folder, the same kind that phone footage becomes.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ff, Hint, SKILL, still } from './home.mjs';
import { timing } from './audio.mjs';
import { blender, needBlender } from './blender.mjs';
import { SIZES } from '../../engine/motion.js';

const RUN = path.join(SKILL, 'set', 'run.py');
/** A shot's name as a file name, in any alphabet */
export const clean = (s) => String(s).replace(/[^\p{L}\p{N}_-]/gu, '-');
const clipOf = (dir, id) => {
  const home = path.join(dir, 'assets', 'clips', id),
    f = path.join(home, 'clip.json');
  return { home, there: fs.existsSync(home), ...(fs.existsSync(f) && JSON.parse(fs.readFileSync(f))) };
};
const sums = new Map();
const sum = (f) => {
  const { size, mtimeMs } = fs.statSync(f),
    k = `${f}|${size}|${mtimeMs}`;
  if (!sums.has(k)) sums.set(k, createHash('sha256').update(fs.readFileSync(f)).digest('hex'));
  return sums.get(k);
};
/** Pictures, fonts and props that the set's Python names. A new label on the bottle means new frames; a new logo elsewhere doesn't */
function named(dir, code) {
  const out = [],
    says = (name) => new RegExp(`(^|[^\\w-])${name.replace(/[^\w-]/g, '\\$&')}([^\\w-]|$)`).test(code);
  const walk = (d, all) => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!/^(clips|drafts|takes)$/.test(path.relative(path.join(dir, 'assets'), f))) walk(f, all || says(e.name));
      } else if (all || says(e.name)) out.push(f);
    }
  };
  for (const d of ['assets', 'fonts']) walk(path.join(dir, d), false);
  return out.sort();
}
/** Everything a frame depends on, except its moment. When this changes, old frames are worthless. */
export const recipe = (dir, extra) => {
  const h = createHash('sha256').update(JSON.stringify(extra));
  let code = '';
  for (const d of [dir, path.join(SKILL, 'set')])
    for (const f of fs.readdirSync(d).sort())
      if (f.endsWith('.py')) {
        const text = fs.readFileSync(path.join(d, f), 'utf8');
        h.update(f).update(text);
        if (d === dir) code += text;
      }
  for (const f of named(dir, code)) h.update(path.relative(dir, f).replaceAll('\\', '/')).update(sum(f));
  return h.digest('hex').slice(0, 16);
};
/** Shots with the same `roll` are filmed in one go. It is what a video model gets, so it lasts whole seconds, 4 at least. */
export const rolls = (T) => {
  const R = [];
  for (const s of T.shots.filter((x) => x.by === 'ai')) {
    const id = s.roll ?? s.id,
      last = R.at(-1);
    if (last?.id === id && Math.abs(last.end - s.start) < 1e-6) {
      last.shots.push(s);
      last.end = s.end;
    } else if (R.some((r) => r.id === id)) throw new Hint(`Roll "${id}" is interrupted by another shot`);
    else R.push({ id, start: s.start, end: s.end, shots: [s] });
  }
  for (const r of R) r.seconds = Math.max(4, Math.ceil(r.end - r.start - 0.02));
  return R;
};
export const wantedRolls = (T, shot) => {
  const all = rolls(T),
    names = shot && String(shot).split(',');
  if (!all.length) throw new Hint(`No shot in timeline.js has by: 'ai'`);
  const some = names ? all.filter((r) => names.includes(r.id) || r.shots.some((s) => names.includes(s.id))) : all;
  if (!some.length) throw new Hint(`No AI shot "${shot}". Have: ${all.map((r) => r.id).join(', ')}`);
  return some;
};
/** Is the draft on disk the one that draft.py makes now? */
export const draftKey = (dir, T, r) =>
  recipe(dir, { size: T.size, fps: T.fps ?? 24, cues: T.cues, start: r.start, seconds: r.seconds, shots: r.shots });

/** draft.py → assets/drafts/<roll>.mp4, the moving plan a video model follows. at: single pictures instead. */
export async function draft(dir, { shot, at, log = () => {} } = {}) {
  dir = path.resolve(dir);
  needBlender();
  const stage = ['draft', 'stage'].find((n) => fs.existsSync(path.join(dir, `${n}.py`)));
  if (!stage) throw new Hint(`No draft.py in ${dir}. Start with: oc new <folder> --kind movie`);
  const T = await timing(dir),
    full = Array.isArray(T.size) ? T.size : SIZES[T.size ?? '9:16'],
    pixels = full.map((v) => Math.round((v * 720) / Math.min(...full) / 2) * 2),
    fps = T.fps ?? 24,
    base = {
      film: dir,
      stage,
      draft: true,
      pixels,
      samples: 8,
      fps,
      size: full,
      cues: T.cues,
      shots: T.shots,
      duration: T.duration,
    },
    out = path.join(dir, 'out');
  fs.mkdirSync(out, { recursive: true });
  const on = (t, list) => list.findLast((s) => t >= s.start - 1e-6) ?? list[0];
  if (at) {
    const list = wantedRolls(T, shot).flatMap((r) => r.shots),
      frames = at.map((t) => {
        const s = on(t, list);
        return { shot: s.id, T: t, file: path.join(out, `draft-${clean(s.id)}-${t.toFixed(2)}.jpg`) };
      });
    await film(base, frames, log);
    return { stills: frames.map((f) => f.file) };
  }
  const home = path.join(dir, 'assets', 'drafts'),
    list = wantedRolls(T, shot).map((r) => {
      const reel = path.join(out, 'draft', clean(r.id));
      fs.rmSync(reel, { recursive: true, force: true });
      fs.mkdirSync(reel, { recursive: true });
      const frames = Array.from({ length: Math.round(r.seconds * fps) }, (_, i) => {
        const t = +(r.start + i / fps).toFixed(5);
        return { shot: on(t, r.shots).id, T: t, file: path.join(reel, `${String(i + 1).padStart(5, '0')}.jpg`) };
      });
      return { ...r, reel, frames };
    });
  fs.mkdirSync(home, { recursive: true });
  await film(
    base,
    list.flatMap((r) => r.frames),
    log,
  );
  const made = [];
  for (const r of list) {
    const file = path.join(home, `${clean(r.id)}.mp4`);
    // prettier-ignore
    await ff(['-y', '-framerate', String(fps), '-i', path.join(r.reel.replace(/%/g, '%%'), '%05d.jpg'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', file]);
    fs.writeFileSync(
      file.replace(/mp4$/, 'json'),
      JSON.stringify({ key: draftKey(dir, T, r), seconds: r.seconds, start: r.start, shots: r.shots }, null, 1),
    );
    // until a take is picked the film plays its draft, so that story, cuts and music can be judged before anything is paid
    for (const s of r.shots) {
      const n = Math.max(1, Math.round((s.end - s.start) * fps)),
        clip = path.join(dir, 'assets', 'clips', s.id),
        old = path.join(clip, 'clip.json'),
        first = Math.round((s.start - r.start) * fps);
      if (fs.existsSync(clip) && !(fs.existsSync(old) && JSON.parse(fs.readFileSync(old)).source === 'draft.py'))
        continue;
      fs.rmSync(clip, { recursive: true, force: true });
      fs.mkdirSync(clip, { recursive: true });
      for (let k = 0; k < n; k++)
        fs.copyFileSync(
          r.frames[Math.min(first + k, r.frames.length - 1)].file,
          path.join(clip, `${String(k + 1).padStart(5, '0')}.jpg`),
        );
      // prettier-ignore
      fs.writeFileSync(old, JSON.stringify({ name: s.id, fps, frames: n, width: pixels[0], height: pixels[1], duration: +(n / fps).toFixed(3), audio: null, from: 0, source: 'draft.py' }, null, 1));
    }
    fs.rmSync(r.reel, { recursive: true, force: true });
    made.push({ file, seconds: r.seconds, shots: r.shots.map((s) => s.id) });
  }
  return { drafts: made };
}

/**
 * at: [seconds] → single pictures in out/. Otherwise whole shots, into assets/clips/<shot>.
 * A shot that was interrupted goes on where it stopped; a shot whose set has changed starts again.
 * It films at 60% and enlarges: film is soft, nobody sees it, and it takes a third of the time. scale: 1 for every pixel.
 */
export async function shoot(dir, { shot, at, draft = false, scale, samples, log = () => {} } = {}) {
  dir = path.resolve(dir);
  needBlender();
  if (!fs.existsSync(path.join(dir, 'stage.py')))
    throw new Hint(`No stage.py in ${dir}. Start with: oc new <folder> --kind cinema`);
  const T = await timing(dir),
    full = Array.isArray(T.size) ? T.size : SIZES[T.size ?? '9:16'],
    k = +(scale ?? (draft ? 0.4 : 0.6)),
    pixels = full.map((v) => Math.round((v * k) / 2) * 2),
    spp = +(samples ?? (draft ? 24 : 64)),
    [cw, ch] = draft ? pixels : full,
    fps = T.fps ?? 30,
    filmed = T.shots.filter((s) => !s.by || s.by === 'set'),
    wanted = shot ? filmed.filter((s) => String(shot).split(',').includes(s.id)) : filmed;
  if (!wanted.length) throw new Hint(`No shot "${shot}". Have: ${filmed.map((s) => s.id).join(', ')}`);
  const base = {
      film: dir,
      stage: 'stage',
      pixels,
      samples: spp,
      fps,
      size: full,
      cues: T.cues,
      shots: T.shots,
      duration: T.duration,
    },
    out = path.join(dir, 'out');
  fs.mkdirSync(out, { recursive: true });

  if (at) {
    const frames = at.map((t) => {
      const s = wanted.findLast((x) => t >= x.start - 1e-6 && t < x.end + 1e-6) ?? wanted[0];
      return { shot: s.id, T: t, file: path.join(out, `set-${clean(s.id)}-${t.toFixed(2)}.png`) };
    });
    await film(base, frames, log);
    return { stills: frames.map((f) => f.file) };
  }

  // before hours of filming, not after. The rough draft of an AI shot may be replaced: that is what the set is for
  for (const s of wanted) {
    const c = clipOf(dir, s.id);
    if (c.there && !['stage.py', 'draft.py'].includes(c.source))
      throw new Hint(`assets/clips/${s.id} holds other footage. Rename the shot, or move that folder`);
    if (draft && c.source === 'stage.py' && !c.draft)
      log(
        `${s.id}: a quick look takes the place of the finished one. Its frames are kept: oc shoot without --draft brings it back`,
      );
  }

  const key = recipe(dir, { pixels, spp, fps, cues: T.cues, shots: T.shots }),
    todo = [],
    rolls = wanted.map((s) => {
      const roll = path.join(out, 'frames', `${clean(s.id)}-${pixels.join('x')}-${spp}`), // a quick look never costs you the finished frames
        note = path.join(roll, 'recipe.txt'),
        n = Math.max(1, Math.round((s.end - s.start) * fps));
      if (fs.existsSync(roll) && (!fs.existsSync(note) || fs.readFileSync(note, 'utf8') !== key))
        fs.rmSync(roll, { recursive: true, force: true });
      fs.mkdirSync(roll, { recursive: true });
      fs.writeFileSync(note, key);
      for (let i = 0; i < n; i++) {
        const file = path.join(roll, `${String(i + 1).padStart(5, '0')}.png`);
        if (!fs.existsSync(file)) todo.push({ shot: s.id, T: +(s.start + i / fps).toFixed(5), file });
      }
      return { ...s, roll, n };
    });
  if (todo.length) await film(base, todo, log);

  const clips = [];
  for (const s of rolls) {
    const home = path.join(dir, 'assets', 'clips', s.id),
      part = home + '.part';
    fs.rmSync(part, { recursive: true, force: true });
    fs.mkdirSync(part, { recursive: true });
    const look = still({ width: pixels[0], height: pixels[1], space: 'gbr' }, `${cw}:${ch}`, 'jpg');
    await ff([
      '-i',
      path.join(s.roll.replace(/%/g, '%%'), '%05d.png'),
      '-vf',
      look,
      '-q:v',
      '2',
      path.join(part.replace(/%/g, '%%'), '%05d.jpg'),
    ]);
    const meta = {
      name: s.id,
      fps,
      frames: s.n,
      width: cw,
      height: ch,
      duration: +(s.n / fps).toFixed(3),
    };
    fs.writeFileSync(
      path.join(part, 'clip.json'),
      JSON.stringify({ ...meta, audio: null, from: 0, source: 'stage.py', draft }, null, 1),
    );
    fs.rmSync(home, { recursive: true, force: true });
    fs.renameSync(part, home);
    clips.push({ dir: home, ...meta });
  }
  return { clips, filmed: todo.length };
}

async function film(base, frames, log) {
  const f = path.join(base.film, 'out', `job-${process.pid}.json`),
    t0 = Date.now();
  let done = 0,
    first = 0,
    said = 0;
  fs.writeFileSync(f, JSON.stringify({ ...base, frames }));
  if (!base.draft)
    log('building the set (the very first time, Blender prepares your graphics card: 3 to 5 minutes, once)');
  try {
    await blender(RUN, [f], {
      line(l) {
        if (/^CAMERA /.test(l)) log(l.slice(7));
        if (/^READY/.test(l))
          log(`set built in ${((Date.now() - t0) / 1000).toFixed(0)} s, filming ${frames.length} frames`);
        const m = /^FRAME (\S+) (\S+) (\S+)/.exec(l);
        if (!m) return;
        done++;
        first ||= Date.now();
        const each = done > 1 ? (Date.now() - first) / (done - 1) / 1000 : +m[3];
        if (done === frames.length || done === 2 || Date.now() - said > 30000) {
          said = Date.now();
          log(
            `${m[1]}  ${done}/${frames.length}  ${each.toFixed(1)} s a frame, ${left(each * (frames.length - done))} left`,
          );
        }
      },
    });
  } finally {
    fs.rmSync(f, { force: true });
  }
}
const left = (s) =>
  s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;
