// Fast checks of the maths, the mixer and the edit tools. No browser, no downloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import * as M from '../skills/opus-cinema/engine/motion.js';
import { phrases } from '../skills/opus-cinema/engine/captions.js';
import { edit, ramp } from '../skills/opus-cinema/engine/footage.js';
import { grade, resolve, LOOKS, cube, graph } from '../skills/opus-cinema/scripts/lib/looks.mjs';
import { Studio, chord, midi, voices, drums, fx, SR, wav } from '../skills/opus-cinema/scripts/lib/synth.mjs';
import { snap } from '../skills/opus-cinema/scripts/lib/speech.mjs';
import { tighten, trfText } from '../skills/opus-cinema/scripts/lib/media.mjs';
import { blend, studio } from '../skills/opus-cinema/engine/light.js';
import { generate } from '../skills/opus-cinema/scripts/generate.mjs';
import { turnsOf } from '../skills/opus-cinema/scripts/lib/check.mjs';
import { lostIn } from '../skills/opus-cinema/scripts/lib/render.mjs';

const peak = (x, from, to) => {
  let p = 0;
  for (let i = Math.floor(from * SR); i < to * SR; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
};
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
async function shop(mood = () => null) {
  const seen = [],
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-gen-'));
  let polls = 0;
  const server = http.createServer((req, res) => {
    let body = '';
    req
      .on('data', (d) => (body += d))
      .on('end', () => {
        const base = `http://127.0.0.1:${server.address().port}`,
          json = (o) => res.end(JSON.stringify(o));
        seen.push({ method: req.method, url: req.url, key: req.headers.authorization, body });
        const trouble = mood(req, seen);
        if (trouble) res.writeHead(trouble).end('no');
        else if (req.method === 'POST') json({ request_id: 'r1', status_url: `${base}/s`, response_url: `${base}/r` });
        else if (req.url === '/s') json({ status: ['IN_QUEUE', 'IN_PROGRESS', 'COMPLETED'][Math.min(polls++, 2)] });
        else if (req.url === '/r') json({ video: { url: `${base}/clip.mp4` } });
        else res.end('film');
      });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    seen,
    dir,
    paid: () => seen.filter((x) => x.method === 'POST').length,
    set: { model: 'maker/model', base: `http://127.0.0.1:${server.address().port}`, key: 'k', poll: 5 },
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
