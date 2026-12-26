// Footage in, references studied, fonts fetched.
import fs from 'node:fs';
import path from 'node:path';
import { ff, probe, loudness, Hint, still } from './home.mjs';
import { cutsOf, energy, sheet } from './eyes.mjs';
import { beats } from './audio.mjs';
import { inFilter } from './looks.mjs';

const slug = (s) =>
  path
    .basename(s)
    .replace(/\.\w+$/, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 40) || 'clip';
/** The bundled ffmpeg writes the stabiliser's motion file in a binary form that it cannot read back. This turns it into the text form it can. */
export function trfText(b) {
  if (b.toString('latin1', 0, 4) !== 'TRF1') return b.toString();
  const out = ['VID.STAB 1'];
  let o = 24;
  while (o + 8 <= b.length) {
    const frame = b.readInt32LE(o),
      n = b.readInt32LE(o + 4),
      list = [];
    o += 8;
    for (let i = 0; i < n; i++, o += 26)
      list.push(
        `(LM ${[0, 2, 4, 6, 8].map((k) => b.readInt16LE(o + k)).join(' ')} ${b.readDoubleLE(o + 10).toFixed(6)} ${b.readDoubleLE(o + 18).toFixed(6)})`,
      );
    out.push(`Frame ${frame} (List ${n} [${list.join(',')}])`);
  }
  return out.join('\n') + '\n';
}
/** video → a folder of exact frames plus audio, ready for clip() in footage.js */
export async function clip(file, dir, { name, from = 0, to, fps = 30, max = 1920, stabilise = false } = {}) {
  const i = await probe(file);
  if (!i.video) throw new Hint(`${file} has no picture`);
  if (name !== undefined && !/^[\p{L}\p{N}_-][\p{L}\p{N} ._-]*$/u.test(name))
    throw new Hint('--name is a plain name, not a path');
  const n = name ?? slug(file),
    home = path.resolve(dir, 'assets', 'clips', n),
    out = home + '.part', // finished first, then put in place, so a failed import never costs you the old one
    end = Math.min(+(to ?? i.duration), i.duration),
    len = end - from;
  if (!(len > 0)) throw new Hint(`Nothing between ${from}s and ${end}s`);
  if (path.resolve(file).startsWith(home + path.sep))
    throw new Hint(`Move ${path.basename(file)} out of ${home} first: that folder is replaced by its frames`);
  if (fs.existsSync(home)) {
    let old = {};
    try {
      old = JSON.parse(fs.readFileSync(path.join(home, 'clip.json')));
    } catch {}
    if (old.source !== path.basename(file))
      throw new Hint(`assets/clips/${n} already holds ${old.source ?? 'something else'}. Give this one another --name`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const k = Math.min(1, max / Math.max(i.video.width, i.video.height)),
    w = Math.round((i.video.width * k) / 2) * 2,
    h = Math.round((i.video.height * k) / 2) * 2,
    cut = ['-ss', String(from), '-t', String(len), '-i', file],
    hdr = /smpte2084|arib-std-b67/.test(i.video.transfer ?? ''),
    vf = [];
  if (stabilise) {
    const trf = path.join(out, 'move.trf');
    await ff([...cut, '-vf', `vidstabdetect=shakiness=6:accuracy=12:result=${inFilter(trf)}`, '-f', 'null', '-']);
    fs.writeFileSync(trf, trfText(fs.readFileSync(trf)));
    vf.push(`vidstabtransform=input=${inFilter(trf)}:smoothing=24:zoom=2:interpol=bicubic`);
  }
  if (hdr)
    vf.push(
      'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p',
    ); // phone HDR → normal colour
  vf.push(`fps=${fps}`, still(hdr ? { ...i.video, space: 'bt709' } : i.video, `${w}:${h}`, 'jpg'));
  await ff([...cut, '-vf', vf.join(','), '-q:v', '2', path.join(out.replace(/%/g, '%%'), '%05d.jpg')]);
  fs.rmSync(path.join(out, 'move.trf'), { force: true });
  let audio = null;
  if (i.audio) {
    audio = `assets/clips/${n}/audio.wav`;
    await ff(['-y', ...cut, '-vn', '-ac', '2', '-ar', '48000', path.join(out, 'audio.wav')]);
  }
  const frames = fs.readdirSync(out).filter((f) => f.endsWith('.jpg')).length,
    meta = {
      name: n,
      fps,
      frames,
      width: w,
      height: h,
      duration: +(frames / fps).toFixed(3),
      audio,
      from,
      source: path.basename(file),
      hdr,
    };
  fs.writeFileSync(path.join(out, 'clip.json'), JSON.stringify(meta, null, 1));
  fs.rmSync(home, { recursive: true, force: true });
  fs.renameSync(out, home);
  return { dir: home, ...meta };
}

const FILLER = /^(um+|uh+|erm*|hmm+|mm+|ah+|you know|i mean)$/i;
/** Word timings → the pieces worth keeping: silences and fillers out, breaths kept. */
export function tighten(words, { gap = 0.32, pad = 0.07, dropFillers = true } = {}) {
  const W = words.filter((w) => !(dropFillers && FILLER.test(w.w.replace(/[.,!?]/g, '')))),
    keep = [];
  for (const w of W) {
    const k = keep.at(-1),
      prevEnd = k && k.to - pad;
    const cutBetween = k && words.some((x) => x.s >= prevEnd - 1e-3 && x.e <= w.s + 1e-3 && !W.includes(x));
    if (k && w.s - prevEnd <= gap && !cutBetween) k.to = w.e + pad;
    else keep.push({ from: Math.max(k ? k.to : 0, w.s - pad), to: w.e + pad });
  }
  let at = 0;
  const out = keep.map((k) => {
      const r = { from: +k.from.toFixed(3), to: +k.to.toFixed(3), at: +at.toFixed(3) };
      at += k.to - k.from;
      return r;
    }),
    map = (t) => {
      const k = out.find((x) => t >= x.from - 1e-3 && t <= x.to + 1e-3);
      return k ? k.at + t - k.from : null;
    };
  return {
    keep: out,
    duration: +at.toFixed(3),
    words: W.map((w) => ({
      w: w.w,
      s: +(map(w.s) ?? 0).toFixed(3),
      e: +(map(Math.min(w.e, out.find((x) => w.s >= x.from - 1e-3 && w.s <= x.to + 1e-3)?.to ?? w.e)) ?? 0).toFixed(3),
    })),
  };
}

/** Take a reference video apart: rhythm, light, colour, loudness. The numbers behind "make it feel like this". */
export async function study(file, { out } = {}) {
  const i = await probe(file),
    src = { kind: 'video', meta: { ...i.video, duration: i.duration } },
    dir = out ?? path.join(process.cwd(), 'study-' + slug(file));
  fs.mkdirSync(dir, { recursive: true });
  const px0 = path.join(dir, '.proxy.mp4');
  await ff([
    '-y',
    '-i',
    file,
    '-vf',
    'scale=360:-2',
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '20',
    px0,
  ]); // everything below reads this small copy
  const W = 48,
    H = Math.max(2, Math.round((W * i.video.height) / i.video.width / 2) * 2),
    [cuts, en, pix, aud, bt] = await Promise.all([
      cutsOf(px0, { fps: i.video.fps }),
      energy(px0, src),
      ff(['-i', px0, '-vf', `fps=2,scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']),
      i.audio ? loudness(file) : null,
      i.audio ? beats(file).catch(() => null) : null,
    ]);
  const { oklab, unlab, toHex } = await import('../../engine/motion.js'),
    px = pix.stdout,
    P = [];
  for (let k = 0; k < px.length; k += 3 * 11) P.push(oklab([px[k] / 255, px[k + 1] / 255, px[k + 2] / 255])); // k-means palette in OKLab
  let C = [...Array(7)].map((_, k) => P[Math.floor(((k + 0.5) / 7) * P.length)].slice());
  let sizes;
  for (let it = 0; it < 14; it++) {
    const s = C.map(() => [0, 0, 0, 0]);
    for (const p of P) {
      let b = 0,
        d = 9;
      C.forEach((c, j) => {
        const q = (p[0] - c[0]) ** 2 + 2.2 * ((p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2);
        if (q < d) {
          d = q;
          b = j;
        }
      });
      s[b][0] += p[0];
      s[b][1] += p[1];
      s[b][2] += p[2];
      s[b][3]++;
    }
    C = C.map((c, j) => (s[j][3] ? s[j].slice(0, 3).map((v) => v / s[j][3]) : c));
    sizes = s.map((x) => x[3]);
  }
  const Ls = P.map((p) => p[0]).sort((a, b) => a - b),
    D = [0, ...cuts, i.duration].map((t, k, a) => a[k + 1] - t).slice(0, -1),
    onBeat =
      bt && cuts.length ? cuts.filter((t) => bt.beats.some((b) => Math.abs(b - t) < 0.07)).length / cuts.length : null;
  const r = {
    file: path.basename(file),
    size: `${i.video.width}x${i.video.height}`,
    fps: +i.video.fps.toFixed(2),
    duration: +i.duration.toFixed(2),
    shots: D.length,
    averageShot: +(i.duration / D.length).toFixed(2),
    shortest: +Math.min(...D).toFixed(2),
    longest: +Math.max(...D).toFixed(2),
    first3sCuts: cuts.filter((t) => t < 3).length,
    cuts: cuts.map((t) => +t.toFixed(2)),
    movement: +(en.move.reduce((a, b) => a + b, 0) / en.move.length).toFixed(4),
    blacks: +Ls[Math.floor(Ls.length * 0.02)].toFixed(3),
    whites: +Ls[Math.floor(Ls.length * 0.98)].toFixed(3),
    colourfulness: +(P.reduce((s, p) => s + Math.hypot(p[1], p[2]), 0) / P.length).toFixed(3),
    palette: C.map((c, j) => [toHex(unlab(c)), +(sizes[j] / P.length).toFixed(2)]).sort((a, b) => b[1] - a[1]),
    loudness: aud?.lufs ?? null,
    bpm: bt?.bpm ?? null,
    cutsOnBeat: onBeat === null ? null : +onBeat.toFixed(2),
  };
  await sheet(px0, { out: path.join(dir, 'sheet.png'), n: 28 });
  fs.rmSync(px0, { force: true });
  fs.writeFileSync(path.join(dir, 'study.json'), JSON.stringify(r, null, 1));
  return { dir, ...r };
}

/** Open-licence fonts from Fontsource, stored in the film folder so renders never depend on the machine. */
export async function font(family, dir, { weights, subset = 'latin', italic = false, axes = false } = {}) {
  const id = family.toLowerCase().trim().replace(/\s+/g, '-'),
    get = async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Hint(`${family}: ${r.status} from ${new URL(u).host}. Check the name at fontsource.org`);
      return r;
    },
    m = await (await get(`https://api.fontsource.org/v1/fonts/${id}`)).json();
  if (!m.subsets.includes(subset)) throw new Hint(`${m.family} has no "${subset}" set. Has: ${m.subsets.join(', ')}`);
  const d = path.join(dir, 'fonts');
  fs.mkdirSync(d, { recursive: true });
  const css = [],
    files = [],
    style = italic && m.styles.includes('italic') ? 'italic' : 'normal';
  const save = async (u, f) => {
    fs.writeFileSync(path.join(d, f), Buffer.from(await (await get(u)).arrayBuffer()));
    files.push(f);
  };
  if (axes) {
    // width, slant and optical size as well as weight: for type that stretches
    const range = m.variable && (await (await get(`https://api.fontsource.org/v1/variable/${id}`)).json()).axes;
    if (!range) throw new Hint(`${m.family} is not a variable font`);
    const url = (kind) => `https://cdn.jsdelivr.net/fontsource/fonts/${id}:vf@latest/${subset}-${kind}-${style}.woff2`;
    let kind = null;
    for (const k of ['full', 'standard', 'wght'])
      if ((await fetch(url(k), { method: 'HEAD' })).ok) {
        kind = k;
        break;
      }
    if (!kind) throw new Hint(`${m.family} has no variable file for "${subset}"`);
    const f = `${id}-${subset}-axes${style === 'italic' ? '-italic' : ''}.woff2`;
    await save(url(kind), f);
    const w = range.wght ? `font-weight:${range.wght.min} ${range.wght.max};` : '',
      s = range.wdth && kind !== 'wght' ? `font-stretch:${range.wdth.min}% ${range.wdth.max}%;` : '';
    css.push(`@font-face{font-family:"${m.family}";src:url("${f}") format("woff2");${w}${s}font-style:${style}}`);
  } else if (m.variable && !weights) {
    const f = `${id}-${subset}-var${style === 'italic' ? '-italic' : ''}.woff2`;
    await save(`https://cdn.jsdelivr.net/fontsource/fonts/${id}:vf@latest/${subset}-wght-${style}.woff2`, f);
    css.push(
      `@font-face{font-family:"${m.family}";src:url("${f}") format("woff2");font-weight:${Math.min(...m.weights)} ${Math.max(...m.weights)};font-style:${style}}`,
    );
  } else
    for (const w of (weights
      ? String(weights).split(',').map(Number)
      : m.weights.filter((x) => ![400, 700].some((k) => m.weights.includes(k)) || [400, 700].includes(x))
    ).filter((x, i, a) => a.indexOf(x) === i)) {
      if (!m.weights.includes(w)) throw new Hint(`${m.family} has weights ${m.weights.join(', ')}`);
      const f = `${id}-${subset}-${w}${style === 'italic' ? '-italic' : ''}.woff2`;
      await save(`https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/${subset}-${w}-${style}.woff2`, f);
      css.push(
        `@font-face{font-family:"${m.family}";src:url("${f}") format("woff2");font-weight:${w};font-style:${style}}`,
      );
    }
  const cf = path.join(d, 'fonts.css'),
    old = fs.existsSync(cf)
      ? fs
          .readFileSync(cf, 'utf8')
          .split('\n')
          .filter((l) => l && !css.includes(l))
      : [];
  fs.writeFileSync(cf, [...old, ...css].join('\n') + '\n');
  return { family: m.family, files, licence: m.license, css: 'fonts/fonts.css' };
}

/** Clips that only stand in for something: a rough draft, or a set filmed small. A finished film has none. */
export function standIns(dir) {
  const home = path.join(dir, 'assets', 'clips');
  if (!fs.existsSync(home)) return [];
  return fs.readdirSync(home).flatMap((n) => {
    const f = path.join(home, n, 'clip.json'),
      c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {};
    if (c.source === 'draft.py')
      return [{ id: n, note: 'is still the rough draft: film it and pick a take, or give it to the set' }];
    if (c.source === 'stage.py' && c.draft)
      return [{ id: n, note: 'was filmed small, for a look: oc shoot without --draft' }];
    return [];
  });
}
