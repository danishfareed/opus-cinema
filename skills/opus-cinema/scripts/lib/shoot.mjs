// stage.py + timeline.js → frames filmed by Blender → a clip folder, the same kind that phone footage becomes.
// draft() is the rehearsal: seconds, plain colours, exact movement. shoot() films the same stage.py for real.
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
/** Pictures, fonts and 3D files that the set's Python names. A new label on the bottle means new frames; a new logo elsewhere doesn't */
function named(dir, code) {
  const out = [],
    says = (name) => new RegExp(`(^|[^\\w-])${name.replace(/[^\w-]/g, '\\$&')}([^\\w-]|$)`).test(code);
  const walk = (d, all) => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) {
        if (path.relative(path.join(dir, 'assets'), f) !== 'clips') walk(f, all || says(e.name));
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
/** The shots that Blender films, or some of them. The others are footage or drawn in code. */
export const wantedShots = (T, shot) => {
  const all = T.shots.filter((s) => !['footage', 'code'].includes(s.by)),
    some = shot ? all.filter((s) => String(shot).split(',').includes(s.id)) : all;
  if (!some.length)
    throw new Hint(
      shot ? `No shot "${shot}". Have: ${all.map((s) => s.id).join(', ')}` : 'No shot here is filmed on a set',
    );
  return some;
};
const job = (dir, T, more) => {
  if (!fs.existsSync(path.join(dir, 'stage.py')))
    throw new Hint(`No stage.py in ${dir}. Start with: oc new <folder> --kind movie`);
  return { film: dir, stage: 'stage', cues: T.cues, shots: T.shots, duration: T.duration, ...more };
};
const sizeOf = (T) => (Array.isArray(T.size) ? T.size : SIZES[T.size ?? '9:16']);
/** Single pictures of certain moments */
const moments = (at, shots, name) =>
  at.map((t) => {
    const s = shots.findLast((x) => t >= x.start - 1e-6 && t < x.end + 1e-6) ?? shots[0];
    return { shot: s.id, T: t, file: name(s, t) };
  });

/** The rehearsal: stage.py in seconds, as plain pictures. The film plays it until the shot is filmed for real. */
export async function draft(dir, { shot, at, log = () => {} } = {}) {
  dir = path.resolve(dir);
  needBlender();
  const T = await timing(dir),
    full = sizeOf(T),
    pixels = full.map((v) => Math.round((v * 720) / Math.min(...full) / 2) * 2),
    fps = T.fps ?? 30,
    wanted = wantedShots(T, shot),
    base = job(dir, T, { draft: true, pixels, samples: 8, fps, size: full }),
    out = path.join(dir, 'out');
  fs.mkdirSync(out, { recursive: true });
  if (at) {
    const frames = moments(at, wanted, (s, t) => path.join(out, `draft-${clean(s.id)}-${t.toFixed(2)}.jpg`));
    await film(base, frames, log);
    return { stills: frames.map((f) => f.file) };
  }
  const list = [];
  for (const s of wanted) {
    const c = clipOf(dir, s.id);
    if (c.there && c.source !== 'stage.py')
      throw new Hint(`assets/clips/${s.id} holds other footage. Rename the shot, or move that folder`);
    if (c.there && !c.draft) {
      log(`${s.id} is filmed already and stays. To rehearse it again, move assets/clips/${s.id} away`);
      continue;
    }
    const part = c.home + '.part',
      n = Math.max(1, Math.round((s.end - s.start) * fps));
    fs.rmSync(part, { recursive: true, force: true });
    fs.mkdirSync(part, { recursive: true });
    const frames = Array.from({ length: n }, (_, i) => ({
      shot: s.id,
      T: +(s.start + i / fps).toFixed(5),
      file: path.join(part, `${String(i + 1).padStart(5, '0')}.jpg`),
    }));
    list.push({ ...s, home: c.home, part, frames });
  }
  if (!list.length) return { clips: [] };
  const clips = [];
  try {
    await film(
      base,
      list.flatMap((s) => s.frames),
      log,
    );
    for (const s of list) {
      const n = s.frames.length,
        meta = { name: s.id, fps, frames: n, width: pixels[0], height: pixels[1], duration: +(n / fps).toFixed(3) };
      fs.writeFileSync(
        path.join(s.part, 'clip.json'),
        JSON.stringify({ ...meta, audio: null, from: 0, source: 'stage.py', draft: 'rehearsal' }, null, 1),
      );
      fs.rmSync(s.home, { recursive: true, force: true });
      fs.renameSync(s.part, s.home);
      clips.push({ dir: s.home, ...meta });
    }
  } finally {
    for (const s of list) fs.rmSync(s.part, { recursive: true, force: true });
  }
  return { clips };
}

/**
 * at: [seconds] → single pictures in out/. Otherwise whole shots, into assets/clips/<shot>.
 * A shot that was interrupted goes on where it stopped; a shot whose set has changed starts again.
 * It films at 60% and enlarges: film is soft, nobody sees it, and it takes a third of the time. scale: 1 for every pixel.
 */
export async function shoot(dir, { shot, at, draft = false, scale, samples, log = () => {} } = {}) {
  dir = path.resolve(dir);
  needBlender();
  const T = await timing(dir),
    full = sizeOf(T),
    k = +(scale ?? (draft ? 0.4 : 0.6)),
    pixels = full.map((v) => Math.round((v * k) / 2) * 2),
    spp = +(samples ?? (draft ? 24 : 64)),
    [cw, ch] = draft ? pixels : full,
    fps = T.fps ?? 30,
    wanted = wantedShots(T, shot),
    base = job(dir, T, { pixels, samples: spp, fps, size: full }),
    out = path.join(dir, 'out');
  fs.mkdirSync(out, { recursive: true });

  if (at) {
    const frames = moments(at, wanted, (s, t) => path.join(out, `set-${clean(s.id)}-${t.toFixed(2)}.png`));
    await film(base, frames, log);
    return { stills: frames.map((f) => f.file) };
  }

  // before hours of filming, not after
  for (const s of wanted) {
    const c = clipOf(dir, s.id);
    if (c.there && c.source !== 'stage.py')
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
