// Fast checks of the maths, the mixer and the edit tools. No browser, no downloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import * as M from '../skills/opus-cinema/engine/motion.js';
import { phrases } from '../skills/opus-cinema/engine/captions.js';
import { edit, ramp } from '../skills/opus-cinema/engine/footage.js';
import { grade, resolve, LOOKS, cube, graph } from '../skills/opus-cinema/scripts/lib/looks.mjs';
import { Studio, chord, midi, voices, drums, fx, SR, wav } from '../skills/opus-cinema/scripts/lib/synth.mjs';
import { snap } from '../skills/opus-cinema/scripts/lib/speech.mjs';
import { tighten, trfText } from '../skills/opus-cinema/scripts/lib/media.mjs';
import { blend, studio } from '../skills/opus-cinema/engine/light.js';
import { generate, facts, mistakes, filmTakes, castPictures } from '../skills/opus-cinema/scripts/generate.mjs';
import { nearest, order } from '../skills/opus-cinema/scripts/lib/crew.mjs';
import { estimate, perPicture } from '../skills/opus-cinema/scripts/lib/price.mjs';
import { clean, draftKey, recipe, rolls } from '../skills/opus-cinema/scripts/lib/shoot.mjs';
import { follows } from '../skills/opus-cinema/scripts/lib/dailies.mjs';
import { timing } from '../skills/opus-cinema/scripts/lib/audio.mjs';
import { turnsOf } from '../skills/opus-cinema/scripts/lib/check.mjs';
import { lostIn } from '../skills/opus-cinema/scripts/lib/render.mjs';

const peak = (x, from, to) => {
  let p = 0;
  for (let i = Math.floor(from * SR); i < to * SR; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
};
const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `oc-${name}-`));
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

test('easings start at 0, end at 1 and hold outside', () => {
  for (const [name, e] of Object.entries(M.ease)) {
    const f = name === 'steps' ? e(4) : e;
    near(f(0), 0);
    near(f(1), 1);
    near(f(2), 1);
    near(f(-1), 0);
  }
});

test('tween, track and spring are pure functions that settle', () => {
  assert.equal(M.tween(0, 1, 2, 5, 9), 5);
  assert.equal(M.tween(3, 1, 2, 5, 9), 9);
  assert.deepEqual(M.tween(9, 0, 1, [0, 0], [1, 2]), [1, 2]);
  assert.equal(
    M.track(1, [
      [0, 0],
      [1, 10],
      [2, 4],
    ]),
    10,
  );
  for (const damp of [0.4, 1, 1.6]) near(M.spring(12, { damp }), 1);
  assert.equal(M.spring(-1), 0);
});

test('randomness repeats and stays in range', () => {
  assert.equal(M.hash(12, 3), M.hash(12, 3));
  const a = M.rng(5),
    b = M.rng(5);
  for (let i = 0; i < 50; i++) assert.equal(a(), b());
  for (let i = 0; i < 500; i++) assert.ok(Math.abs(M.noise(i * 0.37, 2)) <= 1);
});

test('shots are laid end to end, with overlap and pins', () => {
  const s = M.layout([
    { id: 'a', dur: 2 },
    { id: 'b', dur: 2, overlap: 0.5 },
    { id: 'c', dur: 1, at: 5 },
  ]);
  assert.deepEqual(
    s.map((x) => [x.start, x.end]),
    [
      [0, 2],
      [1.5, 3.5],
      [5, 6],
    ],
  );
});

test('colour survives a round trip and mixes without mud', () => {
  assert.equal(M.toHex(M.unlab(M.oklab(M.hex('#c84b31')))), '#c84b31');
  assert.equal(M.mixColor('#000000', '#ffffff', 0), '#000000');
  near(M.contrast(M.hex('#000'), M.hex('#fff')), 21, 0.01);
  assert.ok(M.kelvin(2000)[2] < 0.2 && M.kelvin(9000)[0] < 1);
});

test('every look grades to a legal colour and "none" changes nothing', () => {
  for (const name of Object.keys(LOOKS)) {
    for (const c of [
      [0, 0, 0],
      [1, 1, 1],
      [0.8, 0.2, 0.1],
      [0.1, 0.5, 0.9],
    ]) {
      for (const v of grade(c, resolve(name))) assert.ok(v >= 0 && v <= 1, `${name} gives ${v}`);
    }
  }
  grade([0.3, 0.6, 0.2], {}).forEach((v, i) => near(v, [0.3, 0.6, 0.2][i], 0.004));
  assert.throws(() => resolve('sepia-dream'), /Unknown look/);
  assert.match(cube('film', 5), /\.cube$/);
  assert.match(graph({ denoise: 0.8 }, { w: 1080, h: 1920, fps: 30 }), /hqdn3d/);
});

test('captions break where a person would', () => {
  const words = 'Every blink is a tiny blackout. Your brain edits them out.'
    .split(' ')
    .map((w, i) => ({ w, s: i * 0.3, e: i * 0.3 + 0.25 }));
  const p = phrases(words, { maxChars: 20, maxWords: 4 });
  assert.equal(p.flatMap((x) => x.words).length, words.length);
  assert.ok(
    p.some((x) => x.words.at(-1).w === 'blackout.'),
    'a sentence end closes a phrase',
  );
  for (const x of p) assert.ok(x.words.length <= 4);
});

test('tighten removes fillers and dead air, and remaps the words', () => {
  const w = [
    { w: 'So', s: 0, e: 0.2 },
    { w: 'um,', s: 0.4, e: 0.7 },
    { w: 'light', s: 1.9, e: 2.2 },
    { w: 'bends.', s: 2.25, e: 2.6 },
  ];
  const r = tighten(w);
  assert.deepEqual(
    r.words.map((x) => x.w),
    ['So', 'light', 'bends.'],
  );
  assert.equal(r.keep.length, 2);
  assert.ok(r.duration < 1.3);
  const at = edit(r.keep),
    second = at(r.keep[1].at + 0.1);
  assert.equal(second.piece, 1);
  near(second.source, r.keep[1].from + 0.1);
});

test('a speed ramp at speed 1 plays in real time', () => {
  near(
    ramp(2, [
      [0, 1],
      [5, 1],
    ]),
    2,
  );
  assert.ok(
    ramp(2, [
      [0, 1],
      [1, 3],
      [2, 1],
    ]) > 3,
  );
});

test('the stabiliser motion file is turned into text', () => {
  const b = Buffer.alloc(24 + 8 + 26);
  b.write('TRF1', 0, 'latin1');
  b.writeInt32LE(1, 24);
  b.writeInt32LE(1, 28);
  [3, -2, 100, 200, 32].forEach((v, i) => b.writeInt16LE(v, 32 + i * 2));
  b.writeDoubleLE(0.5, 42);
  b.writeDoubleLE(0.25, 50);
  assert.equal(trfText(b), 'VID.STAB 1\nFrame 1 (List 1 [(LM 3 -2 100 200 32 0.500000 0.250000)])\n');
});

test('notes and chords', () => {
  assert.equal(midi('A4'), 69);
  assert.equal(midi('C4'), 60);
  assert.equal(chord('Dm9', 3).length, 5);
  assert.throws(() => chord('Hm'), /Unknown chord/);
});

test('every voice, drum and effect makes sound without clipping or NaN', () => {
  const s = new Studio(2, { seed: 1 });
  for (const v of Object.keys(voices)) s.note(v, 'A3', 0.1, 0.3);
  for (const d of Object.keys(drums)) s.hit(d, 0.5);
  for (const f of Object.keys(fx)) s.sfx(f, 1);
  const [l, r] = s.mix({});
  let peak = 0;
  for (let i = 0; i < l.length; i++) {
    assert.ok(Number.isFinite(l[i]) && Number.isFinite(r[i]));
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
  }
  assert.ok(peak > 0.2 && peak <= 1, `peak ${peak}`);
  assert.equal(wav([l, r]).toString('ascii', 0, 4), 'RIFF');
});

test('a hit is heard on its cue', () => {
  const s = new Studio(3, { cues: { drop: 1.5 } });
  s.sfx('impact', 'drop');
  const [l] = s.mix({});
  const rms = (a, b) => Math.sqrt(l.slice(a * SR, b * SR).reduce((q, v) => q + v * v, 0) / ((b - a) * SR));
  assert.ok(rms(1.5, 1.6) > 50 * (rms(1.2, 1.45) + 1e-6));
  assert.throws(() => s.sfx('impact', 'nowhere'), /No cue/);
});

test('hush is silence', () => {
  const s = new Studio(2);
  s.note('drone', 'C2', 0, 2);
  s.hush(1, 1.5);
  for (const b of Object.values(s.buses)) b.space = 0;
  const [l] = s.mix({});
  assert.ok(l.slice(1.05 * SR, 1.45 * SR).every((v) => Math.abs(v) < 1e-4));
});

/** A stand-in for the paid service. `mood` can break answers; `seen` lists every request. */
async function shop(mood = () => null, rules = {}) {
  const seen = [],
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-gen-'));
  let polls = 0;
  const server = http.createServer((req, res) => {
    let body = '';
    req
      .on('data', (d) => (body += d.toString('latin1')))
      .on('end', () => {
        const base = `http://127.0.0.1:${server.address().port}`,
          json = (o) => res.end(JSON.stringify(o));
        seen.push({ method: req.method, url: req.url, key: req.headers.authorization, body });
        const trouble = mood(req, seen);
        if (trouble === 'gone') req.socket.destroy();
        else if (trouble) res.writeHead(trouble).end('no');
        else if (req.url.startsWith('/storage'))
          json({ upload_url: `${base}/put`, file_url: `${base}/file/${seen.length}.mp4` });
        else if (req.method === 'PUT') res.end();
        else if (req.method === 'POST') json({ request_id: 'r1', status_url: `${base}/s`, response_url: `${base}/r` });
        else if (/llms\.txt/.test(req.url)) res.end(rules.page);
        else if (/openapi/.test(req.url)) json(rules.api);
        else if (req.url === '/s') json({ status: ['IN_QUEUE', 'IN_PROGRESS', 'COMPLETED'][Math.min(polls++, 2)] });
        else if (req.url === '/r') json({ video: { url: `${base}/clip.mp4` } });
        else res.end('film');
      });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    seen,
    dir,
    paid: () => seen.filter((x) => x.method === 'POST' && !x.url.startsWith('/storage')).length,
    url: `http://127.0.0.1:${server.address().port}`,
    set: {
      model: 'maker/model',
      base: `http://127.0.0.1:${server.address().port}`,
      store: `http://127.0.0.1:${server.address().port}`,
      key: 'k',
      poll: 5,
    },
    close() {
      server.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('generated footage: queue, wait, download, and never without a key', async () => {
  const s = await shop(),
    still = path.join(s.dir, 'first.png'),
    out = path.join(s.dir, 'clip.mp4'),
    input = { prompt: 'a door', image_url: still };
  fs.writeFileSync(still, 'picture');
  try {
    await assert.rejects(generate({ ...s.set, input, out, key: '' }), /FAL_KEY/);
    assert.equal(s.seen.length, 0, 'nothing is sent without a key');
    await generate({ ...s.set, input, out });
    assert.equal(fs.readFileSync(out, 'utf8'), 'film');
    assert.equal(s.seen[0].url, '/maker/model');
    assert.equal(s.seen[0].key, 'Key k');
    assert.match(JSON.parse(s.seen[0].body).image_url, /^data:image\/png;base64,/);
    assert.ok(!fs.readFileSync(out + '.request.json', 'utf8').includes('Key'), 'the key is never written down');
    await assert.rejects(generate({ ...s.set, input, out }), /already exists/);
    assert.equal(s.paid(), 1, 'a finished clip is never bought again');
  } finally {
    s.close();
  }
});

test('generated footage: a clip without an extension is still a clip', async () => {
  const s = await shop();
  try {
    const { file } = await generate({ ...s.set, input: { prompt: 'x' }, out: path.join(s.dir, 'hero') });
    assert.equal(path.basename(file), 'hero.mp4');
    assert.equal(fs.readFileSync(file, 'utf8'), 'film');
  } finally {
    s.close();
  }
});

test('generated footage: network trouble costs nothing twice', async () => {
  let down = true;
  const s = await shop((req, seen) =>
      req.url === '/s' && seen.length < 4 ? 502 : req.url === '/clip.mp4' && down ? 503 : null,
    ),
    job = { ...s.set, input: { prompt: 'x' }, out: path.join(s.dir, 'a.mp4') };
  try {
    await assert.rejects(generate(job), /Download failed/);
    down = false;
    await generate(job);
    assert.equal(fs.readFileSync(job.out, 'utf8'), 'film');
    assert.equal(s.paid(), 1);
  } finally {
    s.close();
  }
});

test('generated footage: the key goes to one address only', async () => {
  const s = await shop(),
    out = path.join(s.dir, 'a.mp4'),
    elsewhere = { model: s.set.model, input: { prompt: 'x' }, request_id: 'r', status_url: 'https://example.com/s' };
  fs.writeFileSync(out + '.request.json', JSON.stringify(elsewhere));
  try {
    await assert.rejects(generate({ ...s.set, input: { prompt: 'x' }, out }), /Refusing to send the key/);
    assert.equal(s.seen.length, 0);
  } finally {
    s.close();
  }
});

test('dangerous flashing is seen at any speed', () => {
  const worst = (hz, fps = 30) => {
    const t = turnsOf([...Array(fps * 2)].map((_, i) => (((i * hz * 2) / fps) % 2 < 1 ? 0.9 : 0.1)));
    return Math.max(...t.map((a) => t.filter((b) => b >= a && b < a + fps).length)) / 2;
  };
  for (const hz of [4, 5, 6, 7.5, 10, 15]) assert.ok(worst(hz) > 3, `${hz} a second`);
  for (const hz of [1, 2]) assert.ok(worst(hz) <= 3, `${hz} a second`);
  const slow = turnsOf([...Array(60)].map((_, i) => i / 60));
  assert.equal(slow.length, 1, 'a slow rise is one change, not many');
});

test('a hush is silent, and a tail is only there when asked for', () => {
  const mix = (o) => {
    const s = new Studio(4);
    s.bus('mine', { space: 0.4 });
    s.chord('pad', 'Dm9', 0, 2.5).note('bell', 'A5', 1.5, 1, { bus: 'mine' });
    return s.hush(2, 2.5, o).mix()[0];
  };
  assert.equal(peak(mix(), 2.05, 2.45), 0);
  assert.ok(peak(mix({ tail: true }), 2.05, 2.45) > 0.01);
  assert.ok(peak(mix({ buses: ['music'] }), 2.05, 2.45) > 0.01);
});

test('a loop carries its last note into its first frame', () => {
  const mix = (loop) => {
    const s = new Studio(3, { loop });
    s.note('bell', 'A4', 2.6, 1);
    return s.mix()[0];
  };
  const round = mix(true);
  assert.equal(round.length, 3 * SR);
  assert.ok(peak(round, 0, 0.2) > 0.02);
  assert.equal(peak(mix(false), 0, 0.2), 0);
  let step = 0;
  for (let i = round.length - 2000; i < round.length - 1; i++) step = Math.max(step, Math.abs(round[i + 1] - round[i]));
  assert.ok(Math.abs(round[0] - round.at(-1)) <= step * 1.5);
});

test('a word stretched over a pause gets its real start and end back', () => {
  const rate = 16000;
  const voice = [
    [0.1, 0.5],
    [1.6, 2],
    [3, 3.4],
  ];
  const x = new Float32Array(rate * 4).map((_, i) => {
    const on = voice.some(([a, b]) => i / rate >= a && i / rate < b);
    return Math.sin(i * 0.12) * (on ? 0.3 : 0.0005);
  });
  const [one, two, three] = snap(
    [
      { w: 'one', s: 0.1, e: 0.5 },
      { w: 'two', s: 0.5, e: 2 },
      { w: 'three', s: 3, e: 3.95 },
    ],
    x,
    rate,
  );
  assert.deepEqual(one, { w: 'one', s: 0.1, e: 0.5 });
  near(two.s, 1.57, 0.02);
  near(three.e, 3.43, 0.02);
  const hum = x.map((v, i) => v + Math.sin(i * 0.3) * 0.3);
  assert.deepEqual(snap([{ w: 'two', s: 0.5, e: 2 }], hum, rate), [{ w: 'two', s: 0.5, e: 2 }]);
});

test('mistakes that used to be silent are errors', () => {
  assert.throws(() => M.ease.inOut, /No easing "inOut"/);
  const s = new Studio(1, { cues: { hit: 0.5 } });
  const click = new Float32Array(100).fill(0.5);
  s.put(click, 'hit');
  assert.ok(peak(s.buses.music.L, 0.49, 0.51) > 0.1);
  assert.throws(() => s.put(click, 'nowhere'), /No cue "nowhere"/);
  assert.throws(() => s.put(click), /not a time/);
});

test('the limiter holds the wave between the samples, not only the samples', () => {
  const s = new Studio(1);
  // a quarter-rate tone whose samples all miss its peaks by 45 degrees
  s.put(
    new Float32Array(SR).map((_, i) => Math.sin((Math.PI / 2) * i + Math.PI / 4) * 3),
    0,
  );
  const [L] = s.mix({ ceiling: -1.2, glue: 0, warmth: 0 });
  assert.ok(peak(L, 0.3, 0.7) * Math.SQRT2 < 10 ** (-0.9 / 20));
});

test('a blended sky slides from one light to the other', () => {
  const left = studio([{ az: -90, el: 0, w: 20, h: 20 }], { ambient: { color: '#000' }, size: 128 }),
    right = studio([{ az: 90, el: 0, w: 20, h: 20 }], { ambient: { color: '#000' }, size: 128 }),
    sky = blend(left, right),
    share = (h) => {
      sky.h = h;
      let n = 0;
      for (let i = 0; i < 400; i++) n += sky.sample((i * 0.618) % 1, (i + 0.5) / 400).dir[0] > 0 ? 1 : 0;
      return n / 400;
    };
  near(share(0), 0);
  near(share(0.25), 0.25, 0.01);
  near(share(1), 1);
});

test('a swelling sound can be placed by its start', () => {
  const heard = (o) => {
    const s = new Studio(2, { seed: 4 });
    s.sfx('paper', 1, o);
    return s.buses.fx.L.findIndex((v) => Math.abs(v) > 1e-4) / SR;
  };
  assert.ok(heard({}) < 0.95);
  assert.ok(heard({ start: true }) >= 1);
});

test('one black frame between two good ones is found, cuts and fades are not', () => {
  assert.deepEqual(lostIn([0.3, 0.3, 0.01, 0.31, 0.3]), [2]);
  assert.deepEqual(lostIn([0.3, 0.3, 0.01, 0.01, 0.3]), []); // a cut to black
  assert.deepEqual(lostIn([0.3, 0.2, 0.1, 0.02, 0.01]), []); // a fade
  assert.deepEqual(lostIn([0.02, 0.4, 0.02, 0.02]), []); // a flash
});

test('the AI camera reads prices and rules, and catches mistakes before they cost anything', async () => {
  const page = `# M\n\n## Pricing\n\nEach second costs **$0.157** at **720p** or **$0.235** at **1080p**. For example, a 5-second video costs **$0.785**.\n\nFor more details, see x\n`,
    text = { anyOf: [{ type: 'string' }, { type: 'null' }] },
    properties = {
      start_image_url: { type: 'string' },
      prompt: text,
      duration: { type: 'integer', minimum: 3, maximum: 30, default: 5 },
      resolution: { type: 'string', enum: ['720p', '1080p'], default: '1080p' },
    },
    rules = {
      paths: { '/m/v': { post: { requestBody: { content: { 'application/json': { schema: { $ref: '#/x/In' } } } } } } },
      components: { schemas: { In: { properties, required: ['start_image_url'] } } },
    };
  const server = http.createServer((q, a) => a.end(/llms/.test(q.url) ? page : JSON.stringify(rules)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const f = await facts('m/v', `http://127.0.0.1:${server.address().port}`);
    assert.match(f.price, /^Each second costs \$0\.157 at 720p/);
    assert.equal(estimate(f.price, { seconds: 10, resolution: '720p' }), 1.57, 'the worked example is not a rate');
    assert.deepEqual(mistakes(f, { start_image_url: 'a.png', duration: 5, resolution: '720p' }), []);
    const bad = mistakes(f, { image_url: 'a.png', duration: 40, resolution: '4k' }).join('\n');
    for (const say of [/no setting "image_url"/, /3 to 30; not 40/, /720p, 1080p; not 4k/, /needs "start_image_url"/])
      assert.match(bad, say);
  } finally {
    server.close();
  }
});

test('the AI camera sends local pictures inside the request, also in a list', async () => {
  const s = await shop(),
    a = path.join(s.dir, 'a.png');
  fs.writeFileSync(a, 'picture');
  try {
    const input = { start_image_url: a, middle_image_urls: [a, 'https://x.test/b.png'] };
    await generate({ ...s.set, input, out: path.join(s.dir, 'c.mp4') });
    const sent = JSON.parse(s.seen[0].body);
    assert.match(sent.middle_image_urls[0], /^data:image\/png;base64,/);
    assert.equal(sent.middle_image_urls[1], 'https://x.test/b.png');
    const lost = { ...s.set, input: { image_url: path.join(s.dir, 'gone.png') }, out: path.join(s.dir, 'd.mp4') };
    await assert.rejects(generate(lost), /No such file/);
    assert.equal(s.paid(), 1);
  } finally {
    s.close();
  }
});

// how five makers wrote their prices in December 2026
const PAGES = {
  muse: 'Your request will cost **$0.08** per second of input video processed, plus **$0.08** per second of video generated. For multiple input videos, their processed durations are added together. For example, a 5-second input video and a 5-second output will cost **$0.80**.',
  wan: 'For every second of video you generate, you will be charged **$0.05** 480p, **$0.10** 720p, or **$0.20** 1080p. For example, a 5s video at 720p will cost **$0.50**. Pricing is subject to change.',
  kling:
    'Without video input, each second of output costs $0.157 at 720p, $0.235 at 1080p, or $0.549 at 4K. With video references or video elements, the rate is $0.094 per billable second at 720p, $0.141 at 1080p, or $0.329 at 4K. Billable seconds equal the input plus output duration, with a minimum of twice the output duration. HDR adds $0.047 per output second at 1080p or $0.078 per output second at 4K.',
  minimax:
    'Video costs $0.05 per second at 480p, $0.06 per second at 768p, $0.13 per second at 2K and $0.16 per second at 4K; the first 5 reference images are free and each additional image costs $0.08.',
  seedance:
    'For 480p, your request will cost roughly $0.2205 per second of generated video, for 720p roughly $0.4730, for 1080p roughly $1.164, and for 4K roughly $1.840 per second of generated video. Your request will cost $0.0214 per 1,000 tokens for 480p and 720p video, roughly $0.0234 per 1,000 tokens for 1080p and $0.0094 per 1,000 tokens for 4K. The number of tokens is roughly given by (height of output video * width of output video * (input video duration + output video duration) * 24) / 1024. If any video reference is provided, the whole request is billed at $0.0128 per 1,000 tokens for 480p and 720p, $0.0140 for 1080p and $0.0058 for 4K, and you are charged for both input and output video duration.',
};
test('prices are worked out from real pages, high rather than low', () => {
  const draft = { seconds: 5, video: 5, resolution: '720p' },
    alone = { seconds: 5, resolution: '720p' },
    hdr = (on) => ({ fields: { hdr: { fallback: on } } });
  assert.equal(estimate(PAGES.muse, draft), 0.8);
  assert.equal(estimate(PAGES.muse.replace('plus **$0.08**', 'plus **$0.20**'), draft), 2, 'the dearer of two rates');
  assert.equal(estimate(PAGES.wan, draft), 1);
  assert.equal(estimate(PAGES.wan, { ...alone, resolution: '1080p' }), 1);
  assert.equal(estimate(PAGES.kling, { ...alone, ...hdr(false) }), 0.785);
  assert.equal(estimate(PAGES.kling, { ...draft, ...hdr(false) }), 0.94);
  assert.equal(
    estimate(PAGES.kling, { ...draft, ...hdr(false), video: 2 }),
    0.94,
    'a short draft is billed as a long one',
  );
  assert.equal(estimate(PAGES.kling, { ...draft, ...hdr(true), resolution: '1080p' }), 1.88);
  assert.equal(estimate(PAGES.minimax, { ...draft, resolution: '768p', pictures: 3 }), 0.6);
  assert.equal(estimate(PAGES.minimax, { ...draft, resolution: '768p', pictures: 7 }), 0.76);
  near(estimate(PAGES.seedance, draft), 2.82, 0.01);
  near(estimate(PAGES.seedance, { ...draft, resolution: '1080p' }), 6.94, 0.01);
  near(estimate(PAGES.seedance, alone), 2.36, 0.01);
  const before = 'For 480p, it costs roughly **$0.2** per second, for 720p roughly **$0.4**, for 1080p roughly **$1**.';
  assert.equal(estimate(before, alone), 2);
  assert.equal(estimate('It costs $0.10 per second at 720p. A **5-second** video costs **$7** in total.', alone), 0.5);
  assert.equal(perPicture('Your request will cost $0.01 per generated image.'), 0.01);
});

test('one word that is not understood, and no price is guessed', () => {
  const ask = { seconds: 5, resolution: '1080p', fields: { audio: {}, generate_audio: { fallback: true } } };
  for (const page of [
    '',
    'Text tokens (per 1M): $5.00 input, $10.00 output.',
    'It costs $0.00111 per compute second.',
    'It costs $0.0005 per second of compute.',
    'It costs $0.00111 per A100-second.',
    'It costs $0.001 per second.',
    'It costs $0.10 per second at 720p. 1080p is billed at 1.5x.',
    'It costs $0.10 per second at 720p, and double at 1080p.',
    'It costs $0.05 per second at 480p and $0.10 at 720p.', // nothing about 1080p
    'It costs $0.05 per second. For example, 5 seconds cost $0.25. At 1080p the price is four times higher.',
    'It costs $0.10 per second. For example, 5 seconds cost $0.50 and audio adds $0.05 per second.',
    'It costs $0.10 per second, with a minimum charge of 10 seconds.',
    'It costs $0.10 per second, in blocks of 10 seconds.',
    'It costs $0.10 per second. Audio is billed separately.',
    'It costs $0.10 per second plus $0.05 per second for audio.',
    'It costs $0.10 per second plus $0.05 per second.',
    'It costs $0.10 per second. Audio adds $0.05 per second.', // one of its settings has no stated default
    'It costs $0.10 per second. Watermark adds $0.05 per second.',
    'Requests without video input cost $0.09 per second. Requests that include a video cost $0.15 per second.',
    'It costs $0.30 per request plus $0.10 per second.',
    'It costs $0.40 per video.',
  ])
    assert.equal(estimate(page, ask), null, page);
  const simple = 'It costs $0.10 per second.';
  assert.equal(estimate(simple, ask), 0.5);
  assert.equal(estimate(simple, { ...ask, seconds: NaN }), null, 'duration: auto');
  assert.equal(estimate(simple, { ...ask, settings: { num_videos: 4 } }), null, 'four films in one order');
  for (const page of [
    'Low quality costs $0.01 per image. High quality, the default, costs $0.17 per image.',
    'It costs $0.01 per image. 4K is billed at 1.5x.',
    'It costs $0.01 per megapixel.',
  ])
    assert.equal(perPicture(page), null, page);
});

const FILM = `export const size = '9:16', fps = 24;
export const cast = { ann: { draft: 'the orange figure', is: 'a nurse of fifty', pictures: 'ann.jpg' }, dog: { draft: 'the red dog', is: 'an old greyhound' } };
export const world = { place: 'a beach', light: 'dawn', pictures: ['beach.jpg'] };
export const shots = [
  { id: 'title', dur: 2 },
  { id: 'a', dur: 2.5, by: 'ai', roll: 'walk', does: 'She walks' },
  { id: 'b', dur: 3, by: 'ai', roll: 'walk', with: ['dog'], does: 'The dog looks up.', says: { who: 'she', line: 'Come.' } },
  { id: 'c', dur: 1.2, by: 'ai', with: [], does: 'An empty beach' },
];
export const cues = {};`;
/** A film with its drafts already filmed, without Blender */
async function readyFilm(dir) {
  fs.writeFileSync(path.join(dir, 'timeline.js'), FILM);
  fs.writeFileSync(path.join(dir, 'draft.py'), '# a set');
  for (const f of ['ann.jpg', 'beach.jpg']) fs.writeFileSync(path.join(dir, f), 'picture');
  const T = await timing(dir),
    home = path.join(dir, 'assets', 'drafts');
  fs.mkdirSync(home, { recursive: true });
  for (const r of rolls(T)) {
    fs.writeFileSync(path.join(home, `${r.id}.mp4`), 'draft');
    fs.writeFileSync(path.join(home, `${r.id}.json`), JSON.stringify({ key: draftKey(dir, T, r) }));
  }
}
const COPIES = {
  page: '## Pricing\n\nIt costs $0.10 per second of video, input and output, at 720p.\n\nFor more details, see x\n',
  api: {
    paths: {
      '/maker/model': { post: { requestBody: { content: { 'application/json': { schema: { $ref: '#/x/In' } } } } } },
    },
    components: {
      schemas: {
        In: {
          required: ['prompt', 'video_urls'],
          properties: {
            prompt: { type: 'string', description: 'Refer to @Image1 and @Video1' },
            video_urls: { type: 'array' },
            reference_image_urls: { type: 'array' },
            duration: { type: 'integer', minimum: 4, maximum: 30, default: 5 },
            resolution: { type: 'string', enum: ['720p', '1080p'], default: '1080p' },
            aspect_ratio: { type: 'string', enum: ['auto', '16:9', '9:16'], default: 'auto' },
          },
        },
      },
    },
  },
};

test('drafts: shots of one roll go together, last whole seconds, and the brief says who is who', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-crew-'));
  try {
    await readyFilm(dir);
    const T = await timing(dir),
      R = rolls(T);
    assert.deepEqual(
      R.map((r) => [r.id, r.start, r.seconds, r.shots.length]),
      [
        ['walk', 2, 6, 2],
        ['c', 7.5, 4, 1],
      ],
    );
    const s = await shop(undefined, COPIES);
    try {
      const f = await facts('maker/model', s.url),
        [walk, c] = await order(dir, f);
      assert.equal(walk.input.duration, 6);
      assert.equal(walk.input.aspect_ratio, '9:16');
      assert.equal(walk.input.resolution, '720p');
      assert.equal(walk.cost, 1.2, 'six seconds in and six out');
      assert.deepEqual(walk.input.video_urls, [path.join(dir, 'assets', 'drafts', 'walk.mp4')]);
      assert.deepEqual(walk.pictures, ['ann.jpg', 'beach.jpg']);
      for (const say of [
        /@Video1 is a rough 3D draft/,
        /the orange figure is a nurse of fifty\. Exactly as in @Image1/,
        /the red dog is an old greyhound\.\n/,
        /a beach\. Exactly as in @Image2/,
        /0 to 2\.5 s: She walks\./,
        /2\.5 to 5\.5 s: The dog looks up\. she says, quietly: "Come\."/,
      ])
        assert.match(walk.input.prompt, say);
      assert.doesNotMatch(c.input.prompt, /orange|red dog/, 'nobody who is not in the shot');
      fs.writeFileSync(path.join(dir, 'draft.py'), '# another set');
      await assert.rejects(order(dir, f), /older than draft\.py/);
      await assert.rejects(order(dir, { ...f, fields: { prompt: {} } }), /can't follow a draft/);
    } finally {
      s.close();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('filming drafts: the price first, never above the agreed amount, private uploads, numbered takes', async () => {
  const s = await shop(undefined, COPIES),
    said = [],
    site = process.env.FAL_SITE_URL;
  process.env.FAL_SITE_URL = s.url;
  try {
    await readyFilm(s.dir);
    const go = (o) => filmTakes(s.dir, { ...s.set, say: (x) => said.push(x), ...o });
    const look = await go({ takes: 2 });
    assert.equal(+look.total.toFixed(2), 4);
    assert.match(said.join('\n'), /about \$4\.00 in all/);
    assert.match(
      fs.readFileSync(path.join(s.dir, 'assets/takes/walk/brief.md'), 'utf8'),
      /Attach, in this order: assets\/drafts\/walk\.mp4/,
    );
    assert.equal(s.paid(), 0, 'looking is free');
    await assert.rejects(go({ takes: 2, limit: 3.9 }), /user agreed to \$3\.90/);
    assert.equal(s.paid(), 0);
    const one = await go({ takes: 2, limit: 2.4, shot: 'walk' });
    assert.deepEqual(one.takes.map((x) => path.basename(x.file)).sort(), ['take-1.mp4', 'take-2.mp4']);
    assert.equal(+one.spent.toFixed(2), 2.4);
    const more = await go({ takes: 1, limit: 2, shot: 'walk' });
    assert.equal(path.basename(more.takes[0].file), 'take-3.mp4', 'a new take never replaces one that was paid for');
    const order_ = JSON.parse(s.seen.find((x) => x.method === 'POST' && x.url === '/maker/model').body);
    assert.match(order_.video_urls[0], /\/file\/\d+\.mp4$/, 'the draft was uploaded');
    const up = s.seen.filter((x) => x.url.startsWith('/storage'));
    assert.ok(
      up.every((x) => /^file-\d+\.mp4$/.test(JSON.parse(x.body).file_name)),
      'file names stay private',
    );
    assert.ok(
      s.seen.filter((x) => x.method === 'PUT').every((x) => !x.key),
      'the key is not sent along with the file',
    );
    fs.rmSync(path.join(s.dir, 'ann.jpg'));
    await assert.rejects(go({ takes: 1, limit: 9 }), /pictures are missing/);
  } finally {
    if (site === undefined) delete process.env.FAL_SITE_URL;
    else process.env.FAL_SITE_URL = site;
    s.close();
  }
});

/** A film that is ready to order, a stand-in for the shop, and the environment put back afterwards */
async function counter(mood, run) {
  const s = await shop(mood, COPIES),
    site = process.env.FAL_SITE_URL;
  process.env.FAL_SITE_URL = s.url;
  try {
    await readyFilm(s.dir);
    await run(s, (o) => filmTakes(s.dir, { ...s.set, say: () => {}, limit: 20, ...o }));
  } finally {
    if (site === undefined) delete process.env.FAL_SITE_URL;
    else process.env.FAL_SITE_URL = site;
    s.close();
  }
}
const slips = (dir, id) =>
  fs.readdirSync(path.join(dir, 'assets/takes', id)).filter((f) => f.endsWith('.request.json'));

test('repeating the command collects what was ordered, and buys nothing', async () => {
  let slow = true;
  await counter(
    (req) => (req.url === '/s' && slow ? 503 : null),
    async (s, go) => {
      const first = await go({ takes: 2, poll: 1 });
      assert.match(first.failed[0].failed, /same command asks again/);
      assert.equal(first.failed.length, 4);
      assert.equal(s.paid(), 4);
      assert.equal(+first.spent.toFixed(2), 4, 'money is counted when it is spent, not when the film arrives');
      slow = false;
      // the order doesn't get lost when the draft changes and the roll gets another name
      fs.writeFileSync(path.join(s.dir, 'draft.py'), '# changed since');
      fs.writeFileSync(path.join(s.dir, 'timeline.js'), FILM.replaceAll("'walk'", "'stroll'"));
      const again = await go({ takes: 2 });
      assert.equal(again.takes.length, 4);
      assert.equal(s.paid(), 4, 'not one more order');
      assert.equal(+again.spent.toFixed(2), 4);
    },
  );
});

test('two commands at once order once', async () => {
  let asked = 0;
  await counter(
    (req) => {
      if (/llms/.test(req.url)) asked++;
      return null;
    },
    async (s, go) => {
      const first = go({ takes: 2 });
      while (!asked) await new Promise((r) => setTimeout(r, 1));
      const both = await Promise.allSettled([first, go({ takes: 2 })]);
      assert.ok(both.some((x) => x.status === 'fulfilled'));
      assert.equal(s.paid(), 4);
    },
  );
});

test('an order without an answer is never sent twice', async () => {
  let gone = true;
  await counter(
    (req) => (gone && req.method === 'POST' && req.url === '/maker/model' ? 'gone' : null),
    async (s, go) => {
      const r = await go({ takes: 1, shot: 'walk' });
      assert.match(r.failed[0].failed, /never confirmed this order/);
      assert.equal(s.paid(), 1);
      gone = false;
      await assert.rejects(go({ takes: 1, shot: 'walk' }), /ordering this right now/);
      const slip = path.join(s.dir, 'assets/takes/walk', slips(s.dir, 'walk')[0]),
        old = { ...JSON.parse(fs.readFileSync(slip)), sending: '2026-01-01T00:00:00Z' };
      fs.writeFileSync(slip, JSON.stringify(old));
      await assert.rejects(go({ takes: 1, shot: 'walk' }), /never confirmed this order/);
      assert.equal(s.paid(), 1);
      for (const f of slips(s.dir, 'walk')) fs.rmSync(path.join(s.dir, 'assets/takes/walk', f)); // the user looked, and it wasn't there
      assert.equal((await go({ takes: 1, shot: 'walk' })).takes.length, 1);
    },
  );
});

test('a refused order leaves nothing behind, and a job that failed is not waited for again', async () => {
  let mood = (req) => (req.method === 'POST' && req.url === '/maker/model' ? 422 : null);
  await counter(
    (req) => mood(req),
    async (s, go) => {
      assert.match((await go({ takes: 1, shot: 'walk' })).failed[0].failed, /422/);
      assert.deepEqual(slips(s.dir, 'walk'), []);
      mood = (req) => (req.url === '/r' ? 422 : null);
      assert.match((await go({ takes: 1, shot: 'walk' })).failed[0].failed, /Generation failed/);
      mood = () => null;
      const next = await go({ takes: 1, shot: 'walk' });
      assert.equal(path.basename(next.takes[0].file), 'take-2.mp4');
    },
  );
});

test('an unknown price stops the order, whatever limit was agreed', async () => {
  await counter(undefined, async (s, go) => {
    const f = path.join(s.dir, 'timeline.js'),
      film = fs.readFileSync(f, 'utf8');
    for (const [extra, says] of [
      ["export const ai = { input: { duration: 'auto' } };", /price is unknown/],
      ['export const ai = { takes: -3 };', /takes is a number/],
      ['export const ai = { takes: 1.5 };', /takes is a number/],
    ]) {
      const dir = tmp('price');
      fs.cpSync(s.dir, dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'timeline.js'), `${film}\n${extra}`);
      await assert.rejects(filmTakes(dir, { ...s.set, say: () => {}, limit: 0.01 }), says);
    }
    assert.equal(s.paid(), 0);
  });
});

test('no path of this computer leaves it, wherever it is written in the request', async () => {
  const s = await shop(),
    pic = path.join(s.dir, 'secret-name.png');
  fs.writeFileSync(pic, 'picture');
  fs.writeFileSync(path.join(s.dir, 'scan.heic'), 'x');
  try {
    const input = {
      prompt: 'a cup, like in cup.png',
      prompt_image_url: pic,
      mask_url: pic,
      elements: [{ frontal_image_url: pic, refs: [pic] }],
    };
    await generate({ ...s.set, input, out: path.join(s.dir, 'a.mp4') });
    const sent = s.seen.map((x) => x.url + x.body).join('\n');
    assert.doesNotMatch(sent, /secret-name/);
    assert.match(sent, /like in cup\.png/, 'words stay words');
    const odd = { ...s.set, input: { image_url: path.join(s.dir, 'scan.heic') }, out: path.join(s.dir, 'b.mp4') };
    await assert.rejects(generate(odd), /send pictures as jpg/);
    assert.equal(s.paid(), 1);
  } finally {
    s.close();
  }
});

test('a model that cannot make the shape of the film makes the nearest one', () => {
  const can = ['auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];
  assert.equal(nearest('4:5', can), '3:4');
  assert.equal(nearest('2.39:1', can), '21:9');
  assert.equal(nearest([1080, 1920], can), '9:16');
  assert.equal(nearest('9:16'), '9:16');
});

test('frames are filmed again when something in the picture changed, and only then', () => {
  const dir = tmp('recipe'),
    put = (f, text) => {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), text);
    };
  put('stage.py', "label = image('assets/label.png')\nprop(f.prop('old_chair')) # draw\n");
  put('assets/label.png', 'one');
  put('assets/props/old_chair/wood.jpg', 'oak');
  const first = recipe(dir, {});
  put('assets/logo.png', 'for the titles');
  put('assets/raw/walk.mp4', 'footage');
  put('assets/clips/a/00001.jpg', 'frame');
  assert.equal(recipe(dir, {}), first);
  put('assets/label.png', 'two!');
  const second = recipe(dir, {});
  assert.notEqual(second, first);
  put('assets/props/old_chair/wood.jpg', 'pine!');
  assert.notEqual(recipe(dir, {}), second);
  assert.notEqual(clean('门口'), clean('窗户'));
  assert.equal(clean('a/b c'), 'a-b-c');
});

test('cast pictures: only the ones that are missing, and only after a yes', async () => {
  const page = '## Pricing\n\nYour request will cost $0.01 per generated image.\n\nFor more details, see x\n',
    s = await shop(undefined, { page, api: {} }),
    site = process.env.FAL_SITE_URL;
  process.env.FAL_SITE_URL = s.url;
  try {
    await readyFilm(s.dir);
    fs.rmSync(path.join(s.dir, 'ann.jpg'));
    const said = [],
      r = await castPictures(s.dir, { ...s.set, say: (x) => said.push(x) });
    assert.equal(r.total, 0.01);
    assert.match(said.join('\n'), /ann\.jpg/);
    assert.doesNotMatch(said.join('\n'), /beach\.jpg/);
    assert.equal(s.paid(), 0);
  } finally {
    if (site === undefined) delete process.env.FAL_SITE_URL;
    else process.env.FAL_SITE_URL = site;
    s.close();
  }
});

test('dailies know a take that follows the draft from one that does not, and by how much it is late', () => {
  const move = (at, seed) =>
    Array.from({ length: 48 }, (_, i) => {
      const m = new Float32Array(144);
      for (let k = 0; k < 144; k++) m[k] = (Math.sin(k * 12.9 + i * 78.2 + seed) * 43758.5) % 1 ** 2;
      const row = Math.round(((i - at) / 48) * 15); // something walks down the picture
      if (row >= 0 && row < 16) for (let x = 2; x < 7; x++) m[row * 9 + x] += 14;
      return m.map(Math.abs);
    });
  const draft = move(0, 1);
  assert.ok(follows(draft, move(0, 5)).score > 0.8);
  const late = follows(draft, move(6, 9));
  near(late.late, 0.5, 0.09);
  const other = follows(draft, move(0, 3).reverse());
  assert.ok(other.score < 0.55, `${other.score}`);
});

test('props: found by word, fetched by name or because stage.py asks for them, checked, and never outside their folder', async () => {
  const dir = tmp('props'),
    md5 = (b) => createHash('md5').update(b).digest('hex'),
    file = (url, text) => ({ url: `https://dl.polyhaven.org/${url}`, md5: md5(Buffer.from(text)), text }),
    G = { gltf: { ...file('chair.gltf', '{}'), include: { 'textures/wood.jpg': file('wood.jpg', 'wood') } } },
    bodies = { 'chair.gltf': '{}', 'wood.jpg': 'wood', 'night.hdr': 'stars', 'bad.gltf': 'x' },
    real = globalThis.fetch,
    asked = [];
  globalThis.fetch = async (u) => {
    u = new URL(u);
    asked.push(u.href);
    if (u.pathname === '/assets')
      return Response.json(
        u.searchParams.get('type') === 'models'
          ? {
              old_chair: {
                name: 'Old Chair',
                categories: ['furniture'],
                authors: { Ann: 'all' },
                dimensions: [500, 500, 900],
              },
              bad: { name: 'Bad' },
            }
          : u.searchParams.get('type') === 'hdris'
            ? { night_sky: { name: 'Night Sky', authors: { Bo: 'all' } } }
            : {},
      );
    if (u.pathname === '/files/old_chair') return Response.json({ gltf: { '2k': G } });
    if (u.pathname === '/files/night_sky')
      return Response.json({ hdri: { '2k': { hdr: file('night.hdr', 'stars') } } });
    if (u.pathname === '/files/bad')
      return Response.json({
        gltf: {
          '2k': { gltf: { ...file('bad.gltf', 'x'), include: { '../../../evil.sh': file('wood.jpg', 'wood') } } },
        },
      });
    return new Response(bodies[u.pathname.slice(1)]);
  };
  try {
    const { search, fetchProps, askedFor, forget } = await import('../skills/opus-cinema/scripts/lib/props.mjs');
    forget(path.join(dir, 'catalogue.json'));
    assert.deepEqual(
      (await search(['chair'])).map((a) => a.id),
      ['old_chair'],
    );
    fs.writeFileSync(path.join(dir, 'stage.py'), "prop(f.prop('old_chair'))\nsky(f.hdri('night_sky'), 0.1)\n");
    assert.deepEqual(askedFor(dir), ['old_chair', 'night_sky']);
    await fetchProps(dir, askedFor(dir));
    assert.equal(fs.readFileSync(path.join(dir, 'assets/props/old_chair/textures/wood.jpg'), 'utf8'), 'wood');
    assert.equal(fs.readFileSync(path.join(dir, 'assets/props/night_sky/night_sky.hdr'), 'utf8'), 'stars');
    assert.match(fs.readFileSync(path.join(dir, 'assets/props/CREDITS.md'), 'utf8'), /Old Chair by Ann, CC0/);
    assert.deepEqual(askedFor(dir), []);
    const half = tmp('props3'); // the connection drops between the first file and the second
    fs.copyFileSync(path.join(dir, 'stage.py'), path.join(half, 'stage.py'));
    bodies['wood.jpg'] = 'wo';
    await assert.rejects(fetchProps(half, ['old_chair']), /arrived damaged/);
    assert.ok(askedFor(half).includes('old_chair'), 'half a chair is no chair');
    bodies['wood.jpg'] = 'wood';
    await fetchProps(half, ['old_chair']);
    assert.deepEqual(askedFor(half), ['night_sky']);
    await assert.rejects(fetchProps(dir, ['bad']), /outside its folder/);
    await assert.rejects(fetchProps(dir, ['nothing']), /No prop "nothing"/);
    bodies['chair.gltf'] = 'broken on the way';
    await assert.rejects(fetchProps(tmp('props2'), ['old_chair']), /arrived damaged/);
  } finally {
    globalThis.fetch = real;
  }
});

test('a film that still plays drafts knows it', async () => {
  const { standIns } = await import('../skills/opus-cinema/scripts/lib/media.mjs'),
    dir = tmp('standins'),
    put = (n, c) => {
      fs.mkdirSync(path.join(dir, 'assets/clips', n), { recursive: true });
      fs.writeFileSync(path.join(dir, 'assets/clips', n, 'clip.json'), JSON.stringify(c));
    };
  assert.deepEqual(standIns(dir), []);
  put('a', { source: 'draft.py' });
  put('b', { source: 'stage.py', draft: true });
  put('c', { source: 'stage.py', draft: false });
  put('d', { source: 'take-1.mp4', take: 'assets/takes/d/take-1.mp4' });
  assert.deepEqual(
    standIns(dir).map((c) => c.id),
    ['a', 'b'],
  );
});
