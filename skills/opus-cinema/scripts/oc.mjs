#!/usr/bin/env node
// oc: one command for the whole studio. Run without arguments for help.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { HOME, VOICE, SKILL, CORE, SPEECH, install, mend, has, Hint } from './lib/home.mjs';

const [cmd, ...rest] = process.argv.slice(2),
  A = [],
  O = {};
for (let i = 0; i < rest.length; i++) {
  const m = /^--([\w-]+)(?:=(.*))?$/.exec(rest[i]);
  if (!m) {
    A.push(rest[i]);
    continue;
  }
  const flag = [
    'draft',
    'alpha',
    'mute',
    'voice-tools',
    'camera',
    'stabilise',
    'json',
    'italic',
    'axes',
    'force',
    'keep-fillers',
    'tile',
    'help',
  ].includes(m[1]);
  O[m[1]] = m[2] ?? (flag || rest[i + 1] === undefined || /^--/.test(rest[i + 1]) ? true : rest[++i]);
}
const FLAGS =
  'alpha at axes camera crf draft film force fps from gap help italic json keep-fillers kind language look lufs model mute n name out port quiet res samples scale shot size speed stabilise style subset tabs tile to voice voice-tools weights'.split(
    ' ',
  );
if (O.tabs) process.env.OC_TABS = O.tabs;
const rel = (p) => {
    const r = path.relative(process.cwd(), p);
    return r.startsWith('..') ? p : r || '.';
  },
  say = (...x) => console.log(...x),
  need = (n, use) => {
    if (A.length < n) throw new Hint(`Usage: oc ${use}`);
  },
  film = () => A[0] ?? '.',
  beside = (f, ext) => path.join(path.dirname(f), path.parse(f).name.replace(/\.words$/, '') + ext); // never the input itself
const styles = () =>
  fs
    .readdirSync(path.join(SKILL, 'styles'))
    .filter((n) => fs.existsSync(path.join(SKILL, 'styles', n, 'STYLE.md')))
    .map((name) => {
      const text = fs.readFileSync(path.join(SKILL, 'styles', name, 'STYLE.md'), 'utf8'),
        get = (k) => new RegExp(`^${k}: (.*)$`, 'm').exec(text)?.[1] ?? '';
      return {
        name,
        text: `${name}\n${text.split('---')[1] ?? ''}`,
        feels: get('feels'),
        for: get('for'),
        method: get('method'),
      };
    });
const list = (d) =>
  fs.existsSync(path.join(SKILL, d)) ? fs.readdirSync(path.join(SKILL, d)).filter((f) => !f.startsWith('.')) : [];
const HELP = `oc: the Opus Cinema studio

 start    setup [--camera] [--voice]      install the toolchain once (${rel(HOME)}); --camera adds the film camera, Blender
          doctor                          what works on this machine
          styles [word]                   ready styles and what each is for
          new <folder> --kind K [--size 9:16]    an empty stage: ${list('starters').join(' ')}
          new <folder> --film F | --style S      a finished film to learn from: ${list('films').join(' ')}, or a drawn style
          preview <film>                  play it in a browser
 set      props <word...>                 real scanned things, surfaces (tex) and skies (hdri) for the set, free to use
          props get <film> [id...] [--res 2k]    fetch them into assets/props; without names: all that stage.py asks for
          shoot <film> [--shot id] [--draft] [--scale 1] [--samples 64]   film stage.py with Blender → assets/clips/<shot>
          shoot <film> --at 1.2,4           single pictures of the set → out/set-<shot>-<t>.png
 AI shots  draft <film> [--shot id]        draft.py → assets/drafts/<shot>.mp4, the moving plan a video model follows
          draft <film> --at 1.2,4           single pictures of the draft → out/draft-<shot>-<t>.jpg
          (filming it costs money, so that has its own command: node "${path.join(SKILL, 'scripts', 'generate.mjs')}")
          dailies <film> [--shot id]      every take under the draft it should follow → out/dailies-<shot>.png
          pick <film> <shot> <take>       the chosen take becomes the clip that the film plays
 look     still <film> <t...> [--scale 0.5] [--tile]   finished frames at those seconds; --tile puts them on one picture
          sheet <film|video> [--n 20]     contact sheet with movement and brightness curves
          strip <film|video> <from> <to>  consecutive frames of one moment → out/strip-<from>-<to>.png
          cuts <film|video>               both sides of every cut
          phone <film|video> [t...]       at thumb size, under feed controls
          audience <film|video>           the film as plain pictures, for somebody who knows nothing: does the story arrive?
          check <film|video>              measured problems, with times
 sound    voice <script.txt> [--voice am_michael] [--speed 1] [--gap 0.28]
          sound <film>                    score.js → audio/mix.wav, plus a picture of it
          ears <audio|video>              picture and numbers for any mix
          beats <track>                   tempo, beats, bars and lifts
 media    clip <video> [film] [--name N] [--from s] [--to s] [--fps 30] [--stabilise]
          transcribe <media> [--language en] [--model base|small]
          tighten <words.json> [--gap 0.32] [--keep-fillers] [--out edit.json]
          study <reference.mp4>           rhythm, palette and loudness of a video you admire
          font "<family>" [film] [--weights 400,700] [--subset latin] [--italic] [--axes]
 finish   render <film> [--draft] [--shot id] [--from s --to s] [--alpha] [--mute] [--scale 2] [--samples 1]
                                          [--tabs 2] browsers at once   [--crf 17] quality: lower is bigger, and lifts the 30 Mbit/s limit
                                          [--fps n] [--lufs -14] [--look name] [--out file]   a draft is half size, at most 24 fps
`;
const about = (c) => {
  const L = HELP.split('\n'),
    i = L.findIndex((l) => new RegExp(`^.{10}${c}( |$)`).test(l));
  if (i < 0) return HELP;
  let n = i + 1;
  while (/^ {20}/.test(L[n] ?? '')) n++;
  return (
    'oc ' +
    L.slice(i, n)
      .map((l) => l.slice(10))
      .join('\n   ')
  );
};

const run = {
  async setup() {
    const got = await install(CORE, HOME);
    mend();
    say(got.length ? `installed ${got.join(', ')}` : 'core tools already installed');
    if (O.voice || O['voice-tools']) {
      const v = await install(SPEECH, VOICE);
      say(
        v.length ? `installed ${v.join(', ')}` : 'voice tools already installed',
        '(the voice and listening models, about 170 MB, download on first use)',
      );
    }
    if (O.camera) {
      const { installBlender, VERSION } = await import('./lib/blender.mjs');
      say((await installBlender(say)) ? `installed Blender ${VERSION}` : 'film camera already installed');
    }
    const { launch } = await import('./lib/stage.mjs');
    try {
      await (await launch()).close();
    } catch {
      say('no browser found, installing Chromium');
      const r = spawnSync(
        process.execPath,
        [
          path.join(HOME, 'node_modules', 'playwright-core', 'cli.js'),
          'install',
          ...(process.platform === 'linux' && process.getuid?.() === 0 ? ['--with-deps'] : []),
          'chromium',
        ],
        { stdio: 'inherit' },
      );
      if (r.status) throw new Hint('Chromium did not install; see above');
    }
    await run.doctor();
  },
  async doctor() {
    const row = (ok, n, x = '') => say(`${ok === null ? ' - ' : ok ? ' ok' : ' NO'}  ${n.padEnd(12)} ${x}`);
    row(+process.versions.node.split('.')[0] >= 20, 'node', process.version);
    const core = Object.keys(CORE).filter((p) => !has(p));
    row(!core.length, 'core tools', core.length ? `missing ${core.join(', ')}: run oc setup` : HOME);
    if (!core.length) {
      const { ff, ffmpegPath } = await import('./lib/home.mjs'),
        { launch } = await import('./lib/stage.mjs');
      try {
        const { stdout } = await ff(['-filters'], { quiet: false });
        row(
          ['lut3d', 'tmix', 'ebur128', 'zscale'].every((f) => stdout.toString().includes(` ${f} `)),
          'ffmpeg',
          ffmpegPath(),
        );
      } catch (e) {
        row(false, 'ffmpeg', e.message);
      }
      try {
        const b = await launch(),
          p = await b.newPage(),
          g = await p.evaluate(() => {
            const c = document.createElement('canvas').getContext('webgl2');
            if (!c) return null;
            const e = c.getExtension('WEBGL_debug_renderer_info');
            return c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER);
          });
        row(true, 'browser', b.version());
        row(
          !!g,
          'graphics',
          g
            ? g + (/swiftshader|llvmpipe/i.test(g) ? '  (software: 3D will be slow, use --draft while working)' : '')
            : 'no WebGL2: 3D and GLSL films will not work here',
        );
        await b.close();
      } catch (e) {
        row(false, 'browser', e.message);
      }
    }
    const { blenderPath } = await import('./lib/blender.mjs');
    row(blenderPath() ? true : null, 'film camera', blenderPath() ?? 'for real-looking films: oc setup --camera');
    row(
      has('kokoro-js', VOICE) || null,
      'voice',
      has('kokoro-js', VOICE) ? 'local voice-over and transcription' : 'optional: oc setup --voice',
    );
    row(
      process.env.FAL_KEY ? true : null,
      'AI footage',
      process.env.FAL_KEY ? 'FAL_KEY is set' : 'optional: set FAL_KEY to your own fal.ai key',
    );
    row(
      null,
      'machine',
      `${os.cpus().length} cores, ${Math.round(os.totalmem() / 1e9)} GB, load ${os.loadavg()[0].toFixed(1)}`,
    );
  },
  async styles() {
    const all = styles().filter((x) => !A.length || A.every((w) => x.text.toLowerCase().includes(w.toLowerCase())));
    if (!all.length) say(`Nothing matches "${A.join(' ')}". Run oc styles for all.`);
    for (const x of all)
      say(`${x.name.padEnd(14)} ${x.feels}\n${' '.repeat(15)}for: ${x.for}\n${' '.repeat(15)}made with: ${x.method}`);
    if (all.length)
      say(
        `\nStart from one: oc new <folder> --style <name>. Read its STYLE.md: ${rel(path.join(SKILL, 'styles'))}/<name>/STYLE.md`,
      );
  },
  async new() {
    need(1, 'new <folder> --kind <kind> | --film <name> | --style <name>');
    const dir = path.resolve(A[0]),
      [shelf, pick, what] = O.film
        ? ['films', O.film, 'film']
        : O.style
          ? ['styles', O.style, 'style']
          : ['starters', O.kind ?? 'cinema', 'starter'],
      from = path.join(SKILL, shelf, String(pick));
    if (!/^[\w-]+$/.test(pick) || !fs.existsSync(from))
      throw new Hint(`No ${what} "${pick}". Have: ${list(shelf).join(', ')}`);
    if (fs.existsSync(dir) && fs.readdirSync(dir).length && !O.force) throw new Hint(`${rel(dir)} is not empty`);
    fs.cpSync(from, dir, { recursive: true });
    const tl = path.join(dir, 'timeline.js');
    if (O.size && fs.existsSync(tl))
      fs.writeFileSync(tl, fs.readFileSync(tl, 'utf8').replace(/size = '[^']+'/, `size = '${O.size}'`));
    fs.writeFileSync(path.join(dir, '.gitignore'), 'out/\nassets/clips/\n');
    say(
      `${rel(dir)}: ${fs
        .readdirSync(dir)
        .filter((f) => !f.startsWith('.'))
        .join(', ')}`,
    );
  },
  async props() {
    const { search, fetchProps, askedFor } = await import('./lib/props.mjs');
    if (A[0] === 'get') {
      need(2, 'props get <film> [id...] [--res 2k]');
      const dir = path.resolve(A[1]),
        want = A.length > 2 ? A.slice(2) : askedFor(dir);
      if (!want.length) return say('every prop that stage.py asks for is here');
      const got = await fetchProps(dir, want, { res: O.res ?? '2k' });
      for (const g of got)
        say(
          `${rel(g.dir)}  ${(g.bytes / 1e6).toFixed(1)} MB${g.size ? `  ${g.size.join(' × ')} m` : ''}  by ${g.by.join(', ')}`,
        );
      return;
    }
    need(1, 'props <word...> [--kind model|tex|hdri]');
    const all = await search(A, O.kind),
      n = +(O.n ?? 30);
    if (!all.length) say(`Nothing called "${A.join(' ')}". Try one plain word: chair, brick, night, bottle`);
    for (const a of all.slice(0, n))
      say(
        `${a.kind.padEnd(6)} ${a.id.padEnd(36)} ${a.size ? `${a.size.join(' × ')} m` : a.words.slice(0, 6).join(', ')}`,
      );
    if (all.length > n) say(`… and ${all.length - n} more (--n ${all.length})`);
  },
  async shoot() {
    const { shoot } = await import('./lib/shoot.mjs'),
      r = await shoot(film(), {
        shot: O.shot,
        at: O.at === undefined ? undefined : String(O.at).split(',').map(Number),
        draft: !!O.draft,
        scale: O.scale,
        samples: O.samples,
        log: (m) => console.error(`  ${m}`),
      });
    for (const f of r.stills ?? []) say(rel(f));
    for (const c of r.clips ?? []) say(`${rel(c.dir)}  ${c.width}×${c.height}  ${c.frames} frames  ${c.duration}s`);
  },
  async draft() {
    const { draft } = await import('./lib/shoot.mjs'),
      r = await draft(film(), {
        shot: O.shot,
        at: O.at === undefined ? undefined : String(O.at).split(',').map(Number),
        log: (m) => console.error(`  ${m}`),
      });
    for (const f of r.stills ?? []) say(rel(f));
    for (const d of r.drafts ?? []) say(`${rel(d.file)}  ${d.seconds}s  ${d.shots.join(', ')}`);
  },
  async dailies() {
    const { dailies } = await import('./lib/dailies.mjs'),
      r = await dailies(film(), { shot: O.shot, ...(O.n && { n: +O.n }) });
    for (const x of r)
      say(
        `${rel(x.file)}  ${x.seconds}s${x.score === undefined ? '' : `  follows the draft ${x.score}${x.late ? ` (${x.late > 0 ? '+' : ''}${x.late} s)` : ''}`}${x.extra.length ? `  extra cut at ${x.extra.join(', ')}` : ''}${x.gone.length ? `  missing cut at ${x.gone.join(', ')}` : ''}`,
      );
    for (const f of new Set(r.map((x) => x.sheet))) say(rel(f));
  },
  async pick() {
    need(3, 'pick <film> <shot> <take>');
    const { pick } = await import('./lib/dailies.mjs');
    for (const c of await pick(A[0], A[1], A[2]))
      say(
        `${rel(c.dir)}  ${c.width}×${c.height}  ${c.frames} frames  from ${c.from.toFixed(2)}s${Math.abs(c.slow - 1) > 0.005 ? `  (${c.slow > 1 ? 'slowed' : 'sped up'} ${Math.abs((c.slow - 1) * 100).toFixed(0)}%)` : ''}`,
      );
  },
  async preview() {
    const { serve } = await import('./lib/stage.mjs'),
      s = await serve(path.resolve(film()), +(O.port ?? 0));
    say(`${s.url}   space: play   arrows: one frame   shift+arrows: one shot   ctrl+c: stop`);
    if (!O.quiet)
      spawn(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open', [s.url], {
        stdio: 'ignore',
        detached: true, // some Linux desktops keep the opener running as long as the browser
      })
        .on('error', () => {})
        .unref();
    await new Promise(() => {});
  },
  async still() {
    need(2, 'still <film> <t...>');
    const { source } = await import('./lib/eyes.mjs'),
      s = await source(A[0], { samples: +(O.samples ?? 1), scale: +(O.scale ?? 1) });
    try {
      const d = path.join(s.meta.dir, 'out'),
        times = A.slice(1).map(Number),
        pics = [];
      fs.mkdirSync(d, { recursive: true });
      for (const t of times) {
        const f = path.join(d, `still-${t.toFixed(2)}.png`),
          png = await s.frame(t);
        pics.push(png);
        fs.writeFileSync(f, png);
        say(rel(f));
      }
      if (O.tile) {
        const { tile } = await import('./lib/eyes.mjs');
        say(rel(await tile(pics, times, path.join(d, 'stills.png'), { tall: s.meta.height > s.meta.width })));
      }
      if (s.film?.errors.length) say('page messages:', [...new Set(s.film.errors)].join(' | '));
    } finally {
      await s.close();
    }
  },
  async sheet() {
    const e = await import('./lib/eyes.mjs'),
      r = await e.sheet(film(), { n: O.n, out: O.out, ...(O.scale && { scale: +O.scale }) });
    say(rel(r.file), `(${r.shots} shots)`);
  },
  async strip() {
    need(3, 'strip <film|video> <from> <to>');
    const e = await import('./lib/eyes.mjs'),
      r = await e.strip(A[0], +A[1], +A[2], { n: +(O.n ?? 14), out: O.out, ...(O.scale && { scale: +O.scale }) });
    say(rel(r.file), `(${r.frames} frames)`);
  },
  async cuts() {
    const e = await import('./lib/eyes.mjs'),
      r = await e.cuts(film(), { out: O.out });
    say(rel(r.file), `(${r.cuts} cuts)`);
  },
  async phone() {
    const e = await import('./lib/eyes.mjs'),
      r = await e.phone(film(), A.slice(1).map(Number), { out: O.out });
    say(rel(r.file));
  },
  async audience() {
    const { audience, QUESTIONS } = await import('./lib/eyes.mjs'),
      r = await audience(film(), { n: O.n });
    say(
      `Give exactly this to a fresh agent, or to a person. No title, no hint, nothing about the film:\n\nLook at the picture ${r.file}. It shows ${r.pictures} numbered moments of a short film, in order. The film may be an unfinished 3D draft with simple coloured figures: judge the story, not the look. Read no other file. Answer from the pictures alone, honestly, and say so when you are guessing.\n${QUESTIONS.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\nThen compare the answers with the five lines of the story (references/story.md).`,
    );
  },
  async check() {
    const { check } = await import('./lib/check.mjs'),
      r = await check(film());
    if (O.json) say(JSON.stringify(r, null, 1));
    else {
      for (const f of r.findings)
        say(
          `${{ fail: 'FAIL', warn: 'warn', info: 'info' }[f.level]}  ${f.at === null ? '      ' : (f.at.toFixed(2) + 's').padStart(6)}  ${f.rule.padEnd(14)} ${f.note}`,
        );
      say(
        r.pass
          ? `passed${r.findings.length ? ' (read the warnings: each is either fixed or a choice you can defend)' : ''}`
          : 'not ready',
      );
    }
    if (!r.pass) process.exitCode = 1;
  },
  async voice() {
    need(1, 'voice <script.txt>');
    const { speech } = await import('./lib/speech.mjs'),
      src = path.resolve(A[0]),
      dir = O.out
        ? path.resolve(O.out)
        : path.join(path.dirname(src), path.basename(path.dirname(src)) === 'audio' ? '.' : 'audio');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, 'vo.wav'),
      r = await speech('voice', {
        script: src,
        out,
        voice: O.voice ?? 'am_michael',
        speed: +(O.speed ?? 1),
        gap: +(O.gap ?? 0.28),
      });
    fs.writeFileSync(path.join(dir, 'words.json'), JSON.stringify(r.words));
    fs.writeFileSync(path.join(dir, 'lines.json'), JSON.stringify(r.lines, null, 1));
    say(`${rel(out)}  ${r.duration}s  ${(r.words.length / r.duration).toFixed(2)} words/s`);
    for (const l of r.lines) say(`  ${l.start.toFixed(2).padStart(6)} → ${l.end.toFixed(2).padStart(6)}  ${l.text}`);
  },
  async sound() {
    const { score } = await import('./lib/audio.mjs'),
      { ears } = await import('./lib/eyes.mjs'),
      r = await score(film()),
      e = await ears(r.file, {
        shots: r.timing.shots,
        cues: r.timing.cues,
        words: r.words,
        out: path.join(path.resolve(film()), 'out', 'ears.png'),
      });
    say(`${rel(r.file)}  ${e.duration}s  ${e.lufs} LUFS  peak ${e.peak} dB  range ${e.range} LU`);
    say(
      'balance ',
      Object.entries(e.balance)
        .map(([k, v]) => `${k} ${v}`)
        .join('  '),
    );
    for (const c of e.cues)
      say(
        `  cue ${c.name.padEnd(16)} ${c.t.toFixed(2)}s  ${r.silent.includes(c.name) ? 'silent on purpose' : c.offset === null ? 'no audible hit here' : `hit ${c.offset >= 0 ? '+' : ''}${c.offset} ms, +${c.rise} dB`}`,
      );
    if (e.quiet.length) say('  near-silence', e.quiet.map((q) => q.join('–') + 's').join(', '));
    say(rel(e.file));
  },
  async ears() {
    need(1, 'ears <audio|video>');
    const { ears } = await import('./lib/eyes.mjs'),
      r = await ears(A[0], { out: O.out ?? path.join(path.dirname(path.resolve(A[0])), 'ears.png') });
    say(JSON.stringify(r, null, 1));
  },
  async beats() {
    need(1, 'beats <track>');
    const { beats } = await import('./lib/audio.mjs'),
      r = await beats(A[0]),
      f = O.out ?? beside(A[0], '.beats.json');
    fs.writeFileSync(f, JSON.stringify(r));
    say(
      `${r.bpm} BPM  ${r.beats.length} beats  first bar ${r.bars[0]}s  lifts at ${r.lifts.join(', ') || 'none found'}  → ${rel(f)}`,
    );
  },
  async clip() {
    need(1, 'clip <video> [film]');
    const { clip } = await import('./lib/media.mjs'),
      r = await clip(A[0], path.resolve(A[1] ?? '.'), {
        name: O.name,
        from: +(O.from ?? 0),
        to: O.to,
        fps: +(O.fps ?? 30),
        stabilise: !!O.stabilise,
      });
    say(
      `${rel(r.dir)}  ${r.width}×${r.height}  ${r.frames} frames  ${r.duration}s${r.audio ? '  audio: ' + r.audio : '  no audio'}${r.hdr ? '  (HDR converted)' : ''}`,
    );
  },
  async transcribe() {
    need(1, 'transcribe <media>');
    const { speech } = await import('./lib/speech.mjs'),
      r = await speech('transcribe', { file: path.resolve(A[0]), language: O.language, model: O.model ?? 'base' }),
      f = O.out ?? beside(A[0], '.words.json');
    fs.writeFileSync(f, JSON.stringify(r.words));
    if (!O.language) say('Heard as English. For another language: --language es (or fr, de, ur, …)');
    say(`${rel(f)}  ${r.words.length} words\n${r.words.map((w) => w.w).join(' ')}`);
  },
  async tighten() {
    need(1, 'tighten <words.json>');
    const { tighten } = await import('./lib/media.mjs'),
      w = JSON.parse(fs.readFileSync(A[0])),
      r = tighten(w, { gap: +(O.gap ?? 0.32), dropFillers: !O['keep-fillers'] }),
      f = O.out ?? beside(A[0], '.tight.json');
    fs.writeFileSync(f, JSON.stringify(r, null, 1));
    say(`${rel(f)}  ${w.at(-1).e.toFixed(1)}s → ${r.duration.toFixed(1)}s in ${r.keep.length} pieces`);
  },
  async study() {
    need(1, 'study <video>');
    const { study } = await import('./lib/media.mjs'),
      r = await study(A[0], { out: O.out });
    say(JSON.stringify(r, null, 1));
  },
  async font() {
    need(1, 'font "<family>" [film]');
    if (A[1] && fs.existsSync(A[0]) && !fs.existsSync(A[1])) A.reverse();
    const { font } = await import('./lib/media.mjs'),
      r = await font(A[0], path.resolve(A[1] ?? '.'), {
        weights: O.weights,
        subset: O.subset,
        italic: !!O.italic,
        axes: !!O.axes,
      });
    say(`${r.family} (${r.licence})  ${r.files.join(', ')}  → <link rel="stylesheet" href="${r.css}">`);
  },
  async generate() {
    throw new Hint(
      `Generated footage costs money, so it has its own command:\n  node "${path.join(SKILL, 'scripts', 'generate.mjs')}"`,
    );
  },
  async render() {
    const { render } = await import('./lib/render.mjs'),
      { standIns } = await import('./lib/media.mjs'),
      r = await render(film(), { ...O, shot: O.shot });
    if (!O.draft) for (const c of standIns(path.resolve(film()))) say(`NOT FINISHED: shot "${c.id}" ${c.note}`);
    say(
      `${rel(r.file)}  ${r.video.width}×${r.video.height}  ${r.video.fps}fps  ${r.duration.toFixed(2)}s  ${(r.size / 1e6).toFixed(1)} MB  ${r.audio ? 'sound' : 'silent'}  (${r.frames} frames in ${r.seconds.toFixed(0)}s, ${r.tabs} tabs)`,
    );
  },
};
try {
  if (!cmd || /^(-h|--help|help)$/.test(cmd)) say(HELP);
  else if (!run[cmd]) throw new Hint(`Unknown command "${cmd}".\n\n${HELP}`);
  else if (O.help || rest.includes('-h')) say(about(cmd));
  else if (Object.keys(O).some((k) => !FLAGS.includes(k)))
    throw new Hint(
      `Unknown option --${Object.keys(O).find((k) => !FLAGS.includes(k))}. Options: ${FLAGS.map((f) => '--' + f).join(' ')}`,
    );
  else await run[cmd]();
} catch (e) {
  console.error(e instanceof Hint ? e.message : `${cmd} failed: ${process.env.OC_DEBUG ? e.stack : e.message}`);
  process.exitCode = 1;
}
if (cmd !== 'preview') setTimeout(() => process.exit(), 1500).unref();
