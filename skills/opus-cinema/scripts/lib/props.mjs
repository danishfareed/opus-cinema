// Real things for the set: scanned models, surfaces and skies from Poly Haven. All of it is CC0, free for any use.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { HOME, Hint } from './home.mjs';

const API = 'https://api.polyhaven.com',
  UA = { 'user-agent': 'props-browser/1.0' }, // the library wants a name for the program; it learns nothing about the user
  KINDS = { model: 'models', tex: 'textures', hdri: 'hdris' },
  WEEK = 7 * 864e5;
const json = async (url) => {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Hint(`polyhaven.com answered ${r.status} for ${url}`);
  return r.json();
};

let kept = path.join(HOME, 'props.json');
/** For tests: keep the catalogue in another file */
export const forget = (file) => (kept = file);
/** The whole catalogue, read once a week */
async function catalogue() {
  const f = kept;
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < WEEK) return JSON.parse(fs.readFileSync(f));
  const all = [];
  for (const [kind, type] of Object.entries(KINDS))
    for (const [id, a] of Object.entries(await json(`${API}/assets?type=${type}`)))
      all.push({
        kind,
        id,
        name: a.name,
        words: [...new Set([...(a.categories ?? []), ...(a.tags ?? [])])],
        by: Object.keys(a.authors ?? {}),
        size: a.dimensions?.map((v) => +(v / 1000).toFixed(2)), // metres
      });
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(all));
  return all;
}
export async function search(words, kind) {
  const W = words.map((w) => w.toLowerCase());
  return (await catalogue())
    .filter((a) => !kind || a.kind === kind)
    .map((a) => {
      const id = a.id.toLowerCase(),
        text = `${a.name} ${a.words.join(' ')}`.toLowerCase();
      return { ...a, score: W.reduce((s, w) => s && (id.includes(w) ? s + 3 : text.includes(w) ? s + 1 : 0), 1) };
    })
    .filter((a) => a.score)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

/** The props that stage.py and draft.py ask for by name and that are not here yet */
export function askedFor(film) {
  const want = new Set();
  for (const f of ['stage.py', 'draft.py']) {
    const file = path.join(film, f);
    if (!fs.existsSync(file)) continue;
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/\bf\.(?:prop|hdri)\(\s*['"]([\w-]+)['"]/g)) want.add(m[1]);
  }
  return [...want].filter((id) => !fs.existsSync(path.join(film, 'assets', 'props', id)));
}

const MAPS = /^(diffuse|col[\w-]*|rough|nor_gl|displacement|ao|metal)$/i;
/** Fetch into assets/props/<id>. Every file is compared with its published checksum. The folder appears when all are there. */
export async function fetchProps(film, wanted, { res = '2k' } = {}) {
  const all = await catalogue(),
    root = path.join(film, 'assets', 'props'),
    done = [];
  const save = async (f, out) => {
    const u = new URL(f.url);
    if (!/(^|\.)polyhaven\.(org|com)$/.test(u.hostname)) throw new Hint(`Unexpected address in the library: ${u.host}`);
    const b = Buffer.from(await (await fetch(u, { headers: UA })).arrayBuffer());
    if (createHash('md5').update(b).digest('hex') !== f.md5)
      throw new Hint(`${path.basename(out)} arrived damaged; try again`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, b);
    return b.length;
  };
  for (const w of wanted) {
    const [id, size = res] = w.split('@'),
      a = all.find((x) => x.id === id);
    if (!a || !/^[\w-]+$/.test(id)) throw new Hint(`No prop "${id}". Search first: oc props <word>`);
    const home = path.join(root, id);
    if (fs.existsSync(home)) {
      done.push({ ...a, bytes: 0, dir: home }); // for another size, delete the folder first
      continue;
    }
    const files = await json(`${API}/files/${id}`),
      dir = home + '.part',
      pick = (o) => o?.[size] ?? Object.values(o ?? {})[0]; // not everything exists in every size
    fs.rmSync(dir, { recursive: true, force: true });
    let bytes = 0;
    if (a.kind === 'hdri') bytes += await save(pick(files.hdri).hdr, path.join(dir, `${id}.hdr`));
    else if (a.kind === 'tex') {
      for (const [k, v] of Object.entries(files))
        if (MAPS.test(k) && pick(v)?.jpg) bytes += await save(pick(v).jpg, path.join(dir, `${k.toLowerCase()}.jpg`));
    } else {
      const g = pick(files.gltf).gltf;
      bytes += await save(g, path.join(dir, `${id}.gltf`));
      for (const [p, f] of Object.entries(g.include ?? {})) {
        const out = path.resolve(dir, p);
        if (!out.startsWith(path.resolve(dir) + path.sep)) throw new Hint(`${id} wants to write outside its folder`);
        bytes += await save(f, out);
      }
    }
    fs.renameSync(dir, home);
    done.push({ ...a, bytes, dir: home });
  }
  const credits = path.join(root, 'CREDITS.md'),
    lines = new Set(
      fs.existsSync(credits)
        ? fs
            .readFileSync(credits, 'utf8')
            .split('\n')
            .filter((l) => l[0] === '-')
        : [],
    );
  for (const a of done) lines.add(`- ${a.name} by ${a.by.join(', ')}, CC0: https://polyhaven.com/a/${a.id}`);
  fs.writeFileSync(credits, `Props from Poly Haven, free for any use (CC0).\n\n${[...lines].sort().join('\n')}\n`);
  return done;
}
