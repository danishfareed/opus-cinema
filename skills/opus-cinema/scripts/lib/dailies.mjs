// Dailies: the takes under the draft they should follow, and the chosen one cut into shots.
import fs from 'node:fs';
import path from 'node:path';
import { ff, Hint, probe, still } from './home.mjs';
import { timing } from './audio.mjs';
import { clean, wantedRolls } from './shoot.mjs';
import { cutsOf, snap, source, uri } from './eyes.mjs';

const RATE = 12;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Cuts between dark pictures are faint: near a moment where one is planned, a smaller jump counts */
const softCuts = (f) => cutsOf(f, { threshold: 0.1 });
const number = (f) => +(/^take-(\d+)/.exec(f)?.[1] ?? 0);

/** Where and when something moves, as a small picture per moment. What it is made of doesn't matter */
async function movement(file, tall) {
  const [w, h] = tall ? [9, 16] : [16, 9],
    n = w * h,
    // prettier-ignore
    { stdout: raw } = await ff(['-i', file, '-vf', `fps=${RATE},scale=${w * 4}:${h * 4}:flags=area,format=gray`, '-f', 'rawvideo', '-']),
    big = n * 16,
    frames = Math.floor(raw.length / big),
    out = [];
  for (let i = 1; i < frames; i++) {
    const m = new Float32Array(n);
    for (let y = 0; y < h * 4; y++)
      for (let x = 0; x < w * 4; x++) {
        const k = y * w * 4 + x;
        m[(y >> 2) * w + (x >> 2)] += Math.abs(raw[i * big + k] - raw[(i - 1) * big + k]);
      }
    out.push(m);
  }
  return out;
}
const match = (a, b) => {
  const n = a.length,
    ma = a.reduce((s, v) => s + v, 0) / n,
    mb = b.reduce((s, v) => s + v, 0) / n;
  let ab = 0,
    aa = 0,
    bb = 0;
  for (let i = 0; i < n; i++) {
    ab += (a[i] - ma) * (b[i] - mb);
    aa += (a[i] - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
};
/** 1: moves in the same places at the same moments. late: seconds the take is behind the draft */
export function follows(draft, take) {
  const flat = (M) => M.flatMap((m) => [...m].map((v) => Math.sqrt(v)));
  let best = { score: -1, late: 0 };
  for (let k = -8; k <= 8; k++) {
    const a = draft.slice(Math.max(0, -k), draft.length - Math.max(0, k)),
      b = take.slice(Math.max(0, k)),
      n = Math.min(a.length, b.length);
    if (n < RATE) continue;
    const score = match(flat(a.slice(0, n)), flat(b.slice(0, n))) - Math.abs(k) * 0.004; // no delay, unless it clearly fits better
    if (score > best.score) best = { score, late: +(k / RATE).toFixed(2) };
  }
  return { score: +Math.max(0, best.score).toFixed(2), late: best.late };
}

const takesOf = (dir, id) => {
  const home = path.join(dir, 'assets', 'takes', clean(id));
  if (!fs.existsSync(home)) return [];
  return fs
    .readdirSync(home)
    .filter((f) => /\.(mp4|mov|webm)$/i.test(f))
    .sort((a, b) => number(a) - number(b) || a.localeCompare(b))
    .map((f) => path.join(home, f));
};

export async function dailies(dir, { shot, n = 8 } = {}) {
  dir = path.resolve(dir);
  const T = await timing(dir),
    made = [];
  for (const r of wantedRolls(T, shot)) {
    const takes = takesOf(dir, r.id),
      draft = path.join(dir, 'assets', 'drafts', `${clean(r.id)}.mp4`);
    if (!takes.length) continue;
    const length = r.end - r.start,
      // moments that matter: spread over every shot, never on a cut
      share = r.shots.map((s) => Math.max(2, Math.round(((s.end - s.start) / length) * n))),
      times = r.shots.flatMap((s, i) =>
        Array.from({ length: share[i] }, (_, k) => s.start - r.start + ((s.end - s.start) * (k + 0.5)) / share[i]),
      ),
      rows = [],
      plan = r.shots.slice(1).map((s) => s.start - r.start),
      has = fs.existsSync(draft),
      size = (await probe(takes[0])).video,
      tall = size.height > size.width,
      model = has && (await movement(draft, tall)),
      tw = Math.floor((1900 - 14 * (times.length + 1)) / times.length);
    for (const f of [...(has ? [draft] : []), ...takes]) {
      const src = await source(f, { scale: Math.min(1, (tw * 1.5) / (await probe(f)).video.width) }),
        pics = await src.many(times),
        isDraft = f === draft;
      let said = isDraft ? 'the draft' : path.basename(f);
      const facts = { file: f };
      if (!isDraft) {
        const [cuts, soft] = await Promise.all([cutsOf(f), softCuts(f)]),
          extra = cuts.filter((c) => c < length && !plan.some((p) => Math.abs(p - c) < 0.5)),
          gone = plan.filter((p) => !soft.some((c) => Math.abs(p - c) < 0.5));
        Object.assign(facts, { seconds: +src.meta.duration.toFixed(2), cuts, extra, gone });
        if (model) Object.assign(facts, follows(model, await movement(f, tall)));
        said += [
          `  ${src.meta.width}×${src.meta.height}  ${facts.seconds} s`,
          model
            ? `  follows the draft ${facts.score}${facts.late ? `, ${Math.abs(facts.late)} s ${facts.late > 0 ? 'late' : 'early'}` : ''}`
            : '',
          extra.length ? `  cut nobody asked for at ${extra.map((x) => x.toFixed(1)).join(', ')} s` : '',
          gone.length ? `  missing cut at ${gone.map((x) => x.toFixed(1)).join(', ')} s` : '',
        ].join('');
        made.push({ roll: r.id, ...facts });
      }
      await src.close();
      rows.push(
        `<h1 style="color:${isDraft ? '#8b8b95' : '#ffb454'}">${esc(said)}</h1><div style="display:flex;gap:14px;padding:0 14px 12px">${pics.map((p, i) => `<div><img src="${uri(p)}" width="${tw}">${isDraft ? `<div style="color:#8b8b95">${times[i].toFixed(1)} s</div>` : ''}</div>`).join('')}</div>`,
      );
    }
    const file = path.join(dir, 'out', `dailies-${clean(r.id)}.png`);
    await snap(rows.join(''), file, { width: 1900 });
    for (const m of made.filter((x) => x.roll === r.id)) m.sheet = file;
  }
  if (!made.length) throw new Hint('No takes yet. They belong in assets/takes/<shot>/take-1.mp4');
  return made;
}

/** The chosen take becomes the clips that film.html plays: one per shot, cut where the model really cut. */
export async function pick(dir, id, which) {
  dir = path.resolve(dir);
  const T = await timing(dir),
    [r] = wantedRolls(T, id),
    takes = takesOf(dir, r.id),
    f = takes.find((x) => number(path.basename(x)) === +which) ?? takes.find((x) => path.basename(x) === which);
  if (!f)
    throw new Hint(`No take ${which} of ${r.id}. Have: ${takes.map((x) => path.basename(x)).join(', ') || 'none'}`);
  const i = await probe(f),
    fps = T.fps ?? 24,
    cuts = r.shots.length > 1 ? await softCuts(f) : [],
    edge = (t) => cuts.filter((c) => Math.abs(c - t) < 0.5).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0] ?? t,
    done = [];
  for (const [k, s] of r.shots.entries()) {
    const n = Math.max(1, Math.round((s.end - s.start) * fps)),
      a = k ? edge(s.start - r.start) : 0,
      last = k === r.shots.length - 1,
      b = Math.min(i.duration, last ? a + (s.end - s.start) : edge(s.end - r.start)),
      home = path.join(dir, 'assets', 'clips', s.id),
      part = home + '.part',
      old = path.join(home, 'clip.json');
    if (b - a < 0.2) throw new Hint(`${path.basename(f)} ends before "${s.id}" begins`);
    const was = fs.existsSync(old) ? JSON.parse(fs.readFileSync(old)) : {};
    if (fs.existsSync(home) && !(was.take || was.source === 'draft.py'))
      throw new Hint(`assets/clips/${s.id} holds other footage. Rename the shot, or move that folder`);
    fs.rmSync(part, { recursive: true, force: true });
    fs.mkdirSync(part, { recursive: true });
    const { width: w, height: h } = i.video,
      slow = (s.end - s.start) / (b - a), // the model cut a little early or late: the shot is stretched, not frozen
      vf = `setpts=(PTS-STARTPTS)*${slow.toFixed(5)},fps=${fps},${still(i.video, `${w}:${h}`, 'jpg')}`,
      span = ['-ss', a.toFixed(4), '-t', (b - a).toFixed(4), '-i', f];
    await ff([
      ...span,
      '-vf',
      vf,
      '-frames:v',
      String(n),
      '-q:v',
      '2',
      path.join(part.replace(/%/g, '%%'), '%05d.jpg'),
    ]);
    if (i.audio) await ff(['-y', ...span, '-vn', '-ac', '2', '-ar', '48000', path.join(part, 'audio.wav')]);
    const frames = fs.readdirSync(part).filter((x) => x.endsWith('.jpg')).length;
    // prettier-ignore
    const meta = { name: s.id, fps, frames, width: w, height: h, duration: +(frames / fps).toFixed(3), audio: i.audio ? `assets/clips/${s.id}/audio.wav` : null, from: a, source: path.basename(f), take: path.relative(dir, f) };
    fs.writeFileSync(path.join(part, 'clip.json'), JSON.stringify(meta, null, 1));
    fs.rmSync(home, { recursive: true, force: true });
    fs.renameSync(part, home);
    done.push({ dir: home, ...meta, slow });
  }
  return done;
}
