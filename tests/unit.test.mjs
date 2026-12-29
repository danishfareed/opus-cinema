// Fast checks of the maths, the mixer and the edit tools. No browser, no downloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as M from '../skills/opus-cinema/engine/motion.js';
import { lines, phrases } from '../skills/opus-cinema/engine/captions.js';
import { edit, ramp } from '../skills/opus-cinema/engine/footage.js';
import { grade, resolve, LOOKS, cube, graph } from '../skills/opus-cinema/scripts/lib/looks.mjs';
import { Studio, chord, midi, voices, drums, fx, SR, wav } from '../skills/opus-cinema/scripts/lib/synth.mjs';
import { spoken, subtitles, time } from '../skills/opus-cinema/scripts/lib/pauses.mjs';
import { tighten, trfText } from '../skills/opus-cinema/scripts/lib/media.mjs';
import { blend, studio } from '../skills/opus-cinema/engine/light.js';
import { clean, recipe, wantedShots } from '../skills/opus-cinema/scripts/lib/shoot.mjs';
import { turnsOf } from '../skills/opus-cinema/scripts/lib/check.mjs';
import { lostIn } from '../skills/opus-cinema/scripts/lib/render.mjs';

const peak = (x, from, to) => {
  let p = 0;
  for (let i = Math.floor(from * SR); i < to * SR; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
};
const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `oc-${name}-`));
/** Something that sounds like a voice at these moments, in a quiet room */
const talk = (seconds, said, rate = 16000) =>
  new Float32Array(rate * seconds).map(
    (_, i) => Math.sin(i * 0.12) * (said.some(([a, b]) => i / rate >= a && i / rate < b) ? 0.3 : 0.0005),
  );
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

test('speech is found by its loudness, and nothing else is mistaken for it', () => {
  const said = [
    [0.1, 0.5],
    [0.62, 1.0], // a breath: the same sentence
    [1.6, 2],
    [3, 3.4],
  ];
  const near2 = (got, want) => {
    assert.equal(got.length, want.length, JSON.stringify(got));
    got.forEach((x, i) => (near(x.s, want[i][0], 0.05), near(x.e, want[i][1], 0.05)));
  };
  near2(spoken(talk(4, said)), [
    [0.1, 1],
    [1.6, 2],
    [3, 3.4],
  ]);
  // a click in the pause is no word, a quiet room is no speech, and music all the way through has no pauses to find
  const click = talk(4, said);
  click.fill(0.5, 2.5 * 16000, 2.52 * 16000);
  assert.equal(spoken(click).length, 3);
  assert.deepEqual(spoken(new Float32Array(16000)), []);
  const music = talk(4, said).map((v, i) => v + Math.sin(i * 0.3) * 0.3);
  assert.deepEqual(spoken(music), [{ s: 0, e: 4 }]);
});

test('a script is laid over the recording: every line starts where its sound starts', () => {
  const script =
    '# for the kitchen film\nShe pours *two* cups.\n\nNobody comes, nobody ever comes.\nThen the door opens.';
  const spans = [
    { s: 0.3, e: 1.5 },
    { s: 2.1, e: 2.9 },
    { s: 3.2, e: 4.4 }, // a breath inside the second line, at its comma
    { s: 5, e: 6.2 },
  ];
  const w = time(script, spans),
    first = (word) => w.find((x) => x.w === word);
  assert.equal(
    w.map((x) => x.w).join(' '),
    'She pours two cups. Nobody comes, nobody ever comes. Then the door opens.',
  );
  assert.deepEqual([first('She').s, first('Nobody').s, first('nobody').s, first('Then').s], [0.3, 2.1, 3.2, 5]);
  assert.deepEqual([first('cups.').line, first('comes.').line, w.at(-1).line], [0, 1, 2]);
  w.forEach((x, i) => assert.ok(x.e > x.s && (!i || x.s >= w[i - 1].e), `${x.w} ${x.s} ${x.e}`));
  // fewer words than sounds, no words, no sound, and a long talk
  assert.equal(time('Two words', spans).length, 2);
  assert.deepEqual([time('', spans), time('Hello', [])], [[], []]);
  const many = Array.from({ length: 400 }, (_, i) => ({ s: i * 3, e: i * 3 + 2.4 })),
    lines = many.map((_, i) => `This is the sentence with the number ${i}.`).join('\n'),
    long = time(lines, many);
  for (let i = 0; i < 400; i++) near(long.find((x) => x.line === i).s, i * 3, 1e-6);
});

test('subtitles keep their own times', () => {
  const srt =
      '1\r\n00:00:01,000 --> 00:00:02,500\r\nHello <i>there</i>\r\n\r\n2\r\n00:01:00,000 --> 00:01:01,000\r\nBye\r\n',
    w = subtitles(srt);
  assert.deepEqual(
    w.map((x) => x.w),
    ['Hello', 'there', 'Bye'],
  );
  assert.deepEqual([w[0].s, w[1].e, w[2].s, w[2].line], [1, 2.5, 60, 1]);
  assert.equal(
    subtitles('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nOne\n\n00:02.000 --> 00:03.000\nOne\nTwo\n').length,
    2,
  );
});

test('tighten takes out the silence and moves the words with it', () => {
  const spans = [
      { s: 0.5, e: 1.2 },
      { s: 1.4, e: 2 }, // too short a pause to cut
      { s: 4, e: 5 },
    ],
    words = [
      { w: 'light', s: 0.5, e: 1.1 },
      { w: 'bends.', s: 4.2, e: 5 },
      { w: 'cough', s: 3, e: 3.2 },
    ],
    r = tighten(spans, { words });
  assert.equal(r.keep.length, 2);
  near(r.duration, 1.64 + 1.14);
  assert.deepEqual(
    r.words.map((x) => x.w),
    ['light', 'bends.'],
  );
  const at = edit(r.keep),
    second = at(r.words[1].s);
  assert.equal(second.piece, 1);
  near(second.source, 4.2);
});

test('words on screen without a voice arrive at reading speed and stay', () => {
  const w = lines([
    [1, 5, 'It goes red'],
    [5, 6, 'because the blue has gone away'],
  ]);
  assert.deepEqual([w[0].s, w[2].e, w[3].s, w.at(-1).e], [1, 5, 5, 6]);
  assert.ok(w[2].s < 2);
  assert.equal(phrases(w, { maxChars: 60, maxWords: 20 }).length, 2, 'a new line is a new phrase');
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

test('frames are filmed again when something in the picture changed, and only then', () => {
  const dir = tmp('recipe'),
    put = (f, text) => {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), text);
    };
  put('stage.py', "label = image('assets/label.png')\nprop(f.file('assets', 'old_chair', 'chair.gltf')) # draw\n");
  put('assets/label.png', 'one');
  put('assets/old_chair/wood.jpg', 'oak');
  const first = recipe(dir, {});
  put('assets/logo.png', 'for the titles');
  put('assets/raw/walk.mp4', 'footage');
  put('assets/clips/a/00001.jpg', 'frame');
  assert.equal(recipe(dir, {}), first);
  put('assets/label.png', 'two!');
  const second = recipe(dir, {});
  assert.notEqual(second, first);
  put('assets/old_chair/wood.jpg', 'pine!');
  assert.notEqual(recipe(dir, {}), second);
  assert.notEqual(clean('门口'), clean('窗户'));
  assert.equal(clean('a/b c'), 'a-b-c');
});

test('Blender films every shot that is not footage or code', () => {
  const T = { shots: [{ id: 'title', by: 'code' }, { id: 'a' }, { id: 'b', by: 'set' }, { id: 'c', by: 'footage' }] };
  assert.deepEqual(
    wantedShots(T).map((s) => s.id),
    ['a', 'b'],
  );
  assert.deepEqual(
    wantedShots(T, 'b').map((s) => s.id),
    ['b'],
  );
  assert.throws(() => wantedShots(T, 'c'), /No shot "c"/);
  assert.throws(() => wantedShots({ shots: [{ id: 'title', by: 'code' }] }), /filmed on a set/);
});

test('a film that still plays its rehearsal knows it', async () => {
  const { standIns } = await import('../skills/opus-cinema/scripts/lib/media.mjs'),
    dir = tmp('standins'),
    put = (n, c) => {
      fs.mkdirSync(path.join(dir, 'assets/clips', n), { recursive: true });
      fs.writeFileSync(path.join(dir, 'assets/clips', n, 'clip.json'), JSON.stringify(c));
    };
  assert.deepEqual(standIns(dir), []);
  put('a', { source: 'stage.py', draft: 'rehearsal' });
  put('b', { source: 'stage.py', draft: true });
  put('c', { source: 'stage.py', draft: false });
  put('d', { source: 'holiday.mov' });
  assert.deepEqual(
    standIns(dir).map((c) => c.id),
    ['a', 'b'],
  );
});
