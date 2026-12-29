// Real films through the real browser and encoder. Needs `oc setup` first. Set OC_TRACE=1 to include path tracing (needs a GPU).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ff, probe, loudness } from '../skills/opus-cinema/scripts/lib/home.mjs';
import { ceiling } from '../skills/opus-cinema/scripts/lib/render.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  cli = path.join(root, 'skills/opus-cinema/scripts/oc.mjs');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'opus-cinema-test-')),
  at = (...p) => path.join(work, ...p);
const oc = (...a) => execFileSync(process.execPath, [cli, ...a], { cwd: work, encoding: 'utf8', timeout: 280000 });
/** Average and spread of brightness, 0..255 */
const light = async (file) => {
  const px = (await ff(['-i', file, '-frames:v', '1', '-vf', 'scale=64:64', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']))
      .stdout,
    m = px.reduce((a, b) => a + b, 0) / px.length;
  return { mean: m, spread: Math.sqrt(px.reduce((a, b) => a + (b - m) ** 2, 0) / px.length) };
};
test.after(() => fs.rmSync(work, { recursive: true, force: true }));

test('a new film gets its sound, passes the gate and renders', { timeout: 300000 }, async () => {
  oc('new', 'hello', '--kind', 'type', '--size', '1:1');
  assert.match(fs.readFileSync(at('hello/timeline.js'), 'utf8'), /size = '1:1'/);
  assert.match(oc('sound', 'hello'), /LUFS/);
  oc('render', 'hello', '--draft', '--scale', '0.25', '--tabs', '2');
  const v = await probe(at('hello/out/draft.mp4'));
  assert.equal(v.video.width, v.video.height);
  assert.ok(Math.abs(v.duration - 6.2) < 0.15, `duration ${v.duration}`);
  assert.ok(v.audio, 'has sound');
  const cuts = JSON.parse(fs.readFileSync(at('hello/out/draft.json')));
  assert.ok(cuts.shots.length > 0 && cuts.duration > 0);
  // looking at a video must never run a script that lies near it
  fs.mkdirSync(at('found/out'), { recursive: true });
  fs.copyFileSync(at('hello/out/draft.mp4'), at('found/out/draft.mp4'));
  fs.writeFileSync(
    at('found/timeline.js'),
    `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(at('ran'))}, '');`,
  );
  oc('sheet', 'found/out/draft.mp4');
  assert.ok(!fs.existsSync(at('ran')));
  assert.match(oc('sheet', 'hello/out/draft.mp4'), /sheet/);
});

test('a 3D still is lit, and the same twice', { timeout: 300000 }, async () => {
  oc('new', 'pot', '--kind', '3d');
  oc('still', 'pot', '3', '--scale', '0.2', '--samples', '0.25');
  const file = at('pot/out/still-3.00.png'),
    first = fs.readFileSync(file),
    l = await light(file);
  assert.ok(l.mean > 4 && l.spread > 6, `mean ${l.mean}, spread ${l.spread}`);
  oc('still', 'pot', '3', '--scale', '0.2', '--samples', '0.25');
  const again = fs.readFileSync(file);
  assert.ok(Math.abs(again.length - first.length) < first.length * 0.01);
});

test('a GLSL world draws', { timeout: 300000 }, async () => {
  oc('new', 'hills', '--kind', 'world');
  oc('still', 'hills', '5', '--scale', '0.2', '--samples', '0.4');
  assert.ok((await light(at('hills/out/still-5.00.png'))).spread > 10);
});

test(
  'the sun throws a shadow, skins face outwards and noise fits into a three.js material',
  { timeout: 300000 },
  async () => {
    fs.mkdirSync(at('noon'));
    fs.writeFileSync(
      at('noon/film.html'),
      `<!doctype html><meta charset="utf-8"><main id="film"></main><script type="module">
    import { film } from 'opus'; import { cinema } from 'opus/camera.js'; import { NOISE } from 'opus/glsl.js'; import { studio } from 'opus/light.js'; import { THREE, mesh, skin } from 'opus/props.js';
    const ball = (turn) => skin((u, v) => { const a = u * Math.PI, b = turn * v * 6.283185; return [Math.sin(a) * Math.cos(b), 1 + Math.cos(a), Math.sin(a) * Math.sin(b)]; }, () => 0, { nu: 40, nv: 60 });
    for (const g of [ball(1), ball(-1)]) { const P = g.attributes.position, N = g.attributes.normal, i = 20 * 60 + 7; if (P.getX(i) * N.getX(i) + P.getZ(i) * N.getZ(i) < 0.9) throw new Error('inside out'); }
    let set; film({ size: [400, 400], fps: 30, async ready() {
      const cam = await cinema({ width: 400, height: 400 }); set = cam.set({ env: studio([], { ambient: { color: '#fff', stops: -3 } }), background: '#888', reach: 6 });
      const m = new THREE.MeshStandardMaterial({ color: '#ccc' }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\\n diffuseColor.rgb *= .95 + .1*fbm(gl_FragCoord.xy*.01, 3);'); };
      set.add(mesh(new THREE.PlaneGeometry(40, 40), m, { rot: [-90, 0, 0], cast: false })); set.add(mesh(ball(1), new THREE.MeshStandardMaterial({ color: '#c33' }))); set.sun({ az: 90, el: 30, power: 4 }); },
      shots: [{ id: 'a', dur: 1, draw: ({ t }) => set.shoot(t, (u, c) => Object.assign(c, { pos: [0, 14, 0.01], look: [0, 0, 0], lens: 50, stop: 8 }) ) }] });
  </script>`,
    );
    assert.doesNotMatch(oc('still', 'noon', '0'), /page messages/);
    const spot = async (x) =>
      (
        await ff([
          '-i',
          at('noon/out/still-0.00.png'),
          '-vf',
          `crop=20:20:${x}:190,scale=1:1`,
          '-f',
          'rawvideo',
          '-pix_fmt',
          'gray',
          '-',
        ])
      ).stdout[0];
    const [shade, sun] = [await spot(110), await spot(290)];
    assert.ok(shade < sun * 0.6, `left of the ball ${shade}, right of it ${sun}`);
  },
);

test('a frame the graphics card lost is drawn again', { timeout: 300000 }, async () => {
  fs.mkdirSync(at('drop'));
  fs.writeFileSync(
    at('drop/film.html'),
    `<!doctype html><meta charset="utf-8"><main id="film"><canvas width="400" height="400"></canvas></main><script type="module">
    import { film, hash } from 'opus'; const x = document.querySelector('canvas').getContext('2d'); let seen = 0;
    film({ size: [400, 400], fps: 10, shots: [{ id: 'a', dur: 1, draw({ T }) { const gone = Math.abs(T - 0.5) < 0.01 && !seen++;
      const d = x.createImageData(400, 400); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : gone ? 0 : 80 + 90 * hash(i); x.putImageData(d, 0, 0); } }] });
  </script>`,
  );
  oc('render', 'drop', '--tabs', '1', '--mute');
  const px = (
    await ff(['-i', at('drop/out/master.mp4'), '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
  ).stdout;
  assert.equal(px.length, 10);
  assert.ok(Math.min(...px) > 60, [...px].join(' '));
});

test('footage and contact sheets keep the exact colours of a video', { timeout: 120000 }, async () => {
  const want = [200, 50, 30],
    near = (p, k = 0) => want.every((v, c) => Math.abs(p[k + c] - v) <= 3),
    make = (name, tags) =>
      ff([
        '-f',
        'lavfi',
        '-i',
        'color=0xc8321e:s=1280x720:r=10:d=1',
        '-vf',
        'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        ...tags,
        at(name),
      ]);
  await make('tagged.mp4', [
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-color_range',
    'tv',
  ]);
  await make('plain.mp4', ['-bsf:v', 'h264_metadata=matrix_coefficients=2']);
  fs.mkdirSync(at('red'));
  for (const n of ['tagged', 'plain']) {
    oc('clip', `${n}.mp4`, 'red', '--fps', '10');
    const jpg = (
      await ff([
        '-i',
        at(`red/assets/clips/${n}/00003.jpg`),
        '-vf',
        'crop=2:2:600:300',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        '-',
      ])
    ).stdout;
    assert.ok(near(jpg), `${n} clip: ${[...jpg]}`);
    oc('sheet', `${n}.mp4`, '--out', at(`${n}.png`));
    const all = (await ff(['-i', at(`${n}.png`), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])).stdout;
    let same = 0;
    for (let k = 0; k < all.length; k += 3) same += near(all, k);
    assert.ok(same > 10000, `${n} sheet: only ${same} pixels have the right colour`);
  }
});

test('a blind viewer gets pictures and questions, and no hint', { timeout: 120000 }, async () => {
  await ff(['-y', '-f', 'lavfi', '-i', 'testsrc2=size=180x320:rate=24:duration=3', at('secret-title.mp4')]);
  const said = oc('audience', 'secret-title.mp4'),
    file = /Look at the picture (\S+\.png)/.exec(said)[1];
  assert.ok((await probe(file)).video.width >= 1000);
  assert.doesNotMatch(said, /secret/);
  assert.match(said, /what do they want/);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['film.png'], 'nothing else to peek at');
  fs.rmSync(path.dirname(file), { recursive: true });
});

test('a shot that was never filmed says how to film it', { timeout: 120000 }, () => {
  oc('new', 'unfilmed');
  assert.throws(() => oc('still', 'unfilmed', '1'), /oc draft.*oc shoot/);
});

// Blender itself is too big for every test run. This one takes the same orders and hands in grey pictures
test(
  'the set: a quick look keeps the finished frames, and other footage is refused before filming',
  { skip: process.platform === 'win32', timeout: 120000 },
  async () => {
    oc('new', 'set', '--kind', 'cinema');
    const home = at('set 50%'), // an awkward name on purpose
      count = at('filmed.txt'),
      fake = at('blender');
    fs.renameSync(at('set'), home);
    fs.writeFileSync(
      path.join(home, 'timeline.js'),
      `export const size = '9:16', fps = 10; export const shots = [{ id: 'a', dur: 0.5, by: 'set' }, { id: '门', dur: 0.3 }]; export const cues = {};`,
    );
    await ff(['-y', '-f', 'lavfi', '-i', 'color=gray:s=64x114', '-frames:v', '1', at('grey.png')]);
    fs.writeFileSync(
      fake,
      `#!${process.execPath}
const fs = require('fs'), job = JSON.parse(fs.readFileSync(process.argv.at(-1)));
for (const f of job.frames) { fs.copyFileSync(${JSON.stringify(at('grey.png'))}, f.file); fs.appendFileSync(${JSON.stringify(count)}, f.shot); console.log('FRAME ' + f.shot + ' 0 0.1'); }`,
      { mode: 0o755 },
    );
    process.env.OPUS_CINEMA_BLENDER = fake;
    const filmed = () => (fs.existsSync(count) ? fs.readFileSync(count, 'utf8').length : 0),
      clip = (id) => JSON.parse(fs.readFileSync(path.join(home, 'assets/clips', id, 'clip.json'), 'utf8'));
    try {
      oc('shoot', home);
      assert.equal(filmed(), 8);
      assert.deepEqual([clip('a').frames, clip('门').frames, clip('a').draft], [5, 3, false]);
      oc('shoot', home, '--draft');
      assert.equal(filmed(), 16);
      assert.equal(clip('a').draft, true);
      oc('shoot', home);
      assert.equal(filmed(), 16, 'the finished frames were still there');
      assert.equal(clip('a').draft, false);
      // a rehearsal never takes the place of a finished shot, and a finished shot takes the place of the rehearsal
      oc('draft', home);
      assert.equal(filmed(), 16);
      fs.rmSync(path.join(home, 'assets/clips/a'), { recursive: true });
      oc('draft', home);
      assert.equal(filmed(), 21);
      assert.equal(clip('a').draft, 'rehearsal');
      fs.appendFileSync(path.join(home, 'stage.py'), '\n# changed\n');
      oc('shoot', home, '--shot', 'a');
      assert.equal(filmed(), 26);
      assert.equal(clip('a').draft, false);
      // something the user brought stays, and nothing is filmed first
      fs.writeFileSync(path.join(home, 'assets/clips/a/clip.json'), JSON.stringify({ source: 'holiday.mov' }));
      fs.appendFileSync(path.join(home, 'stage.py'), '# again\n');
      assert.throws(() => oc('shoot', home), /holds other footage/);
      assert.throws(() => oc('draft', home), /holds other footage/);
      assert.equal(filmed(), 26);
      // a crash is not a success: a killed program has no exit code
      fs.writeFileSync(fake, `#!${process.execPath}\nprocess.kill(process.pid, 'SIGKILL')`);
      assert.throws(() => oc('shoot', home, '--at', '0.1'), /Blender crashed/);
    } finally {
      delete process.env.OPUS_CINEMA_BLENDER;
    }
  },
);

test('a recording and its text become captions and a tighter cut', { timeout: 60000 }, async () => {
  // three beeps in a quiet room stand in for three sentences
  await ff([
    ...['-y', '-f', 'lavfi', '-i'],
    `aevalsrc='(0.0004+0.3*(between(t,0.5,1.5)+between(t,3,4.2)+between(t,6,6.8)))*sin(1200*t)':d=8:s=16000`,
    at('vo.wav'),
  ]);
  fs.writeFileSync(at('script.txt'), 'She pours two cups.\nNobody comes, as always.\nThen the door.\n');
  oc('captions', 'vo.wav', 'script.txt');
  const w = JSON.parse(fs.readFileSync(at('vo.words.json'))),
    starts = [0, 1, 2].map((n) => w.find((x) => x.line === n).s);
  [0.5, 3, 6].forEach((t, i) => assert.ok(Math.abs(starts[i] - t) < 0.06, `${starts}`));
  oc('tighten', 'vo.wav', 'vo.words.json', '--out', 'edit.json');
  const cut = JSON.parse(fs.readFileSync(at('edit.json')));
  assert.equal(cut.keep.length, 3);
  assert.equal(cut.words.length, w.length);
  assert.ok(cut.duration > 3 && cut.duration < 3.7, `${cut.duration}`);
});

test('help for one command, and plain words for a missing video', () => {
  assert.match(oc('render', '--help'), /--crf/);
  assert.throws(() => oc('sheet', 'nope.mp4'), /No such video/);
});

test('solid glass lets light through when path traced', { skip: !process.env.OC_TRACE, timeout: 300000 }, async () => {
  fs.mkdirSync(at('glass'));
  fs.writeFileSync(
    at('glass/film.html'),
    `<!doctype html><meta charset="utf-8"><main id="film"><section data-shot="a"></section></main><script type="module">
    import { film } from 'opus'; import { cinema } from 'opus/camera.js'; import { studio } from 'opus/light.js'; import { mat } from 'opus/materials.js'; import { THREE, mesh } from 'opus/props.js';
    let set; film({ size: [400, 400], fps: 30, async ready() { const cam = await cinema({ width: 400, height: 400 }); set = cam.set({ env: studio([{ az: 0, el: 30, w: 120, h: 120, stops: 0 }], { ambient: { color: '#fff', stops: -1 } }), background: '#888' }); set.add(mesh(new THREE.SphereGeometry(1, 64, 48), mat.glass())); },
      shots: [{ id: 'a', dur: 1, draw: ({ t }) => set.trace(t, (u, c) => Object.assign(c, { pos: [0, 0, 5], look: [0, 0, 0], lens: 50, stop: 8 }), { spp: 24, still: true, res: 1 }) }] });
  </script>`,
  );
  oc('still', 'glass', '0');
  const px = (
    await ff([
      '-i',
      at('glass/out/still-0.00.png'),
      '-vf',
      'crop=80:80:160:160,scale=1:1',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'gray',
      '-',
    ])
  ).stdout[0];
  assert.ok(px > 60, `the middle of the ball has brightness ${px}`);
});

test('awkward names and silent tracks do no harm', { timeout: 120000 }, async () => {
  const film = at("Ana's 50% film"),
    make = (f, ...sound) =>
      ff(['-f', 'lavfi', '-i', 'testsrc=s=64x64:d=1:r=10', ...sound, '-shortest', '-pix_fmt', 'yuv420p', f]);
  fs.mkdirSync(film);
  await make(at('厨房.mp4'));
  await make(at('花园.mp4'), '-f', 'lavfi', '-i', 'anullsrc=d=1');
  oc('clip', '厨房.mp4', film, '--fps', '10', '--stabilise');
  oc('clip', '花园.mp4', film, '--fps', '10');
  assert.deepEqual(fs.readdirSync(path.join(film, 'assets/clips')).sort(), ['厨房', '花园'].sort());
  assert.ok(fs.existsSync(path.join(film, 'assets/clips/厨房/00001.jpg')));
  assert.throws(() => oc('clip', '厨房.mp4', film, '--name', '../photos'), /not a path/);
  assert.throws(() => oc('clip', '厨房.mp4', film, '--name', '花园'), /already holds/);
  assert.throws(() => oc('beats', '花园.mp4'), /No beat found/);
  await ff(['-f', 'lavfi', '-i', 'sine=f=220:d=3', '-c:a', 'pcm_s16le', '-f', 'wav', at('My Song')]);
  const before = fs.statSync(at('My Song')).size;
  try {
    oc('beats', 'My Song');
  } catch {} // a plain tone may have no beat; the track itself must survive either way
  assert.equal(fs.statSync(at('My Song')).size, before);
});

test('sharp clicks stay under the ceiling after encoding', { timeout: 60000 }, async () => {
  const n = 48000 * 3,
    x = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const click = i % 4000 < 5 ? [0.2, 0.9, -0.95, -0.9, 0.6][i % 4000] : 0;
    x[i * 2] = x[i * 2 + 1] = click + 0.1 * Math.sin(i / 20);
  }
  const raw = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-'];
  await ff([...raw, '-af', ceiling(6), '-c:a', 'aac', '-b:a', '320k', at('clicks.m4a')], {
    input: Buffer.from(x.buffer),
  });
  const { peak } = await loudness(at('clicks.m4a'));
  assert.ok(peak < -0.5, `true peak ${peak} dB`);
});
