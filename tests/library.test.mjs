// The library must hold together: every style complete, every promise in the documents real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { layout } from '../skills/opus-cinema/engine/motion.js';
import { Studio } from '../skills/opus-cinema/scripts/lib/synth.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  skill = path.join(root, 'skills/opus-cinema');
const read = (...p) => fs.readFileSync(path.join(skill, ...p), 'utf8'),
  folders = (d) => fs.readdirSync(path.join(skill, d)).filter((n) => !n.startsWith('.'));
const films = ['styles', 'starters', 'films'].flatMap((d) => folders(d).map((n) => `${d}/${n}`));
const docs = [
  'SKILL.md',
  ...folders('references').map((f) => `references/${f}`),
  ...folders('films').map((n) => `films/${n}/FILM.md`),
];

for (const dir of films) {
  test(`${dir} is complete`, async () => {
    for (const f of ['film.html', 'timeline.js', 'score.js'])
      assert.ok(fs.existsSync(path.join(skill, dir, f)), `${f} is missing`);
    const html = read(dir, 'film.html'),
      time = await import(pathToFileURL(path.join(skill, dir, 'timeline.js')));
    assert.ok(time.size && time.fps && time.shots.length, 'timeline.js exports size, fps and shots');
    const total = Math.max(...layout(time.shots.map((s) => ({ ...s }))).map((s) => s.end));
    for (const [name, t] of Object.entries(time.cues ?? {}))
      assert.ok(t >= 0 && t <= total, `cue ${name} at ${t} is outside the film`);
    for (const m of html.matchAll(
      /(?:href|src|from|import)\s*[=(]?\s*['"](\.{0,2}\/?[\w./-]+\.(?:css|js|png|jpg|svg))['"]/g,
    )) {
      if (!m[1].startsWith('opus/') && !m[1].startsWith('three/'))
        assert.ok(fs.existsSync(path.join(skill, dir, m[1])), `${m[1]} is missing`);
    }
    assert.doesNotMatch(
      html,
      /Math\.random|Date\.now|new Date|performance\.now|setTimeout|setInterval/,
      'films take everything from time',
    );
    assert.doesNotMatch(html, /https?:\/\/(?!www\.w3\.org)/, 'films load nothing from the internet');
  });
  test(`${dir} score runs`, async () => {
    const mod = await import(pathToFileURL(path.join(skill, dir, 'score.js'))),
      time = await import(pathToFileURL(path.join(skill, dir, 'timeline.js')));
    const shots = layout(time.shots.map((s) => ({ ...s }))),
      duration = Math.max(...shots.map((s) => s.end)),
      quiet = [new Float32Array(48000), new Float32Array(48000)];
    const s = new Studio(duration, {
      seed: mod.seed ?? 1,
      cues: time.cues ?? {},
      shots,
      files: Object.fromEntries((mod.files ?? []).map((f) => [f, quiet])),
    });
    await mod.default(s, { duration, shots, cues: time.cues ?? {}, fps: time.fps, words: [] });
  });
}

for (const name of folders('styles')) {
  test(`styles/${name} explains itself`, () => {
    const md = read('styles', name, 'STYLE.md');
    for (const k of ['name', 'feels', 'for', 'method', 'film'])
      assert.match(md, new RegExp(`^${k}: .{4,}$`, 'm'), `front matter needs "${k}"`);
    assert.match(md, new RegExp(`^name: ${name}$`, 'm'));
    for (const h of ['Why it works', 'Make it yours', 'Never']) assert.ok(md.includes(h), `needs "${h}"`);
  });
}

for (const name of folders('films')) {
  test(`films/${name} tells its story and can be filmed`, async () => {
    const md = read('films', name, 'FILM.md');
    assert.match(md, new RegExp(`^name: ${name}$`, 'm'));
    for (const k of ['WHO', 'WANTS', 'BUT', 'SO', 'NOW']) assert.match(md, new RegExp(`^${k} +\\S`, 'm'), `needs ${k}`);
    const { shots, cues } = await import(pathToFileURL(path.join(skill, 'films', name, 'timeline.js'))),
      py = read('films', name, 'stage.py');
    for (const s of shots) {
      assert.ok(py.includes(`'${s.id}': camera(`), `no camera for "${s.id}"`);
      assert.ok(s.does, `"${s.id}" says what happens`);
    }
    for (const m of py.matchAll(/cues\['(\w+)'\]|\bc\['(\w+)'\]/g))
      assert.ok((m[1] ?? m[2]) in cues, `cue ${m[1] ?? m[2]}`);
  });
}

test('SKILL.md fits the limits of the format', () => {
  const md = read('SKILL.md'),
    front = md.split('---')[1],
    get = (k) => new RegExp(`^${k}: (.*)$`, 'm').exec(front)?.[1] ?? '';
  assert.equal(get('name'), 'opus-cinema');
  assert.ok(get('description').length + get('when_to_use').length <= 1536, 'the listing cuts longer text off');
  assert.ok(get('compatibility').length <= 500);
  assert.ok(md.split('\n').length < 500);
});

test('documents only name files, commands and functions that exist', async () => {
  const oc = read('scripts/oc.mjs'),
    exported = new Set();
  for (const f of folders('engine'))
    for (const m of read('engine', f).matchAll(/export (?:async )?(?:const|function) (\w+)/g)) exported.add(m[1]);
  for (const d of docs) {
    const text = read(d);
    for (const m of text.matchAll(/`((?:references|styles|starters|films)\/[\w-]+(?:\.md)?)`/g))
      assert.ok(fs.existsSync(path.join(skill, m[1])), `${d} points to ${m[1]}`);
    for (const m of text.matchAll(/(?<![\w/-])oc ([a-z]+)\b/g))
      if (!['means', 'below'].includes(m[1]))
        assert.ok(new RegExp(`async ${m[1]}\\(`).test(oc), `${d} mentions "oc ${m[1]}"`);
    for (const m of text.matchAll(/^import \{([^}]+)\} from 'opus/gm))
      for (const n of m[1].split(','))
        assert.ok(exported.has(n.trim()) || n.trim() === 'THREE', `${d} imports ${n.trim()}`);
  }
});

test('plugin manifests agree', () => {
  const j = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')),
    p = j('.claude-plugin/plugin.json'),
    m = j('.claude-plugin/marketplace.json'),
    k = j('package.json');
  assert.equal(p.name, m.plugins[0].name);
  assert.equal(p.version, k.version);
});

// The rule of this studio: Claude makes the whole film. Tools and fonts may be downloaded, nothing else.
test('no other AI model and no asset library comes back', () => {
  const code = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'skills'], {
      cwd: root,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(
        (f) => /\.(m?js|py|html|json|md)$/.test(f) && fs.existsSync(path.join(root, f)) && !f.endsWith('FONTS.md'),
      ),
    allowed = new Set([
      'download.blender.org', // the film camera
      'www.blender.org',
      'api.fontsource.org', // fonts
      'cdn.jsdelivr.net',
      'fontsource.org',
      'nodejs.org',
      'www.w3.org', // names inside SVG, never contacted
    ]);
  for (const f of code) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    if (/\.(m?js|py)$/.test(f) && !/\/styles\//.test(f))
      for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi))
        assert.ok(allowed.has(m[1].toLowerCase()), `${f} contacts ${m[1]}`);
    assert.doesNotMatch(
      text,
      /kokoro|whisper-|huggingface|onnx|tensorflow|fal\.(ai|run)|FAL_KEY|openai|replicate\.com|elevenlabs|polyhaven|sketchfab/i,
      f,
    );
  }
});

test('no secrets, no personal paths', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((f) => /\.(m?js|md|json|html|css|yml|txt)$/.test(f) && !f.endsWith('FONTS.md')); // font notices carry their authors' addresses
  for (const f of files)
    assert.doesNotMatch(
      fs.readFileSync(path.join(root, f), 'utf8'),
      /\/Users\/\w+|\/home\/\w+\/|sk-[A-Za-z0-9]{20}|ghp_[A-Za-z0-9]{20}|[\w.]+@gmail\.com/,
      f,
    );
});
