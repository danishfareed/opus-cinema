// Builds the gallery site (the gh-pages branch) from finished masters: node tools/gallery.mjs dist site
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ff, probe, still as picture } from '../skills/opus-cinema/scripts/lib/home.mjs';

const [from = 'dist', to = 'site'] = process.argv.slice(2);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  styles = path.join(root, 'skills/opus-cinema/styles'),
  films = path.join(root, 'skills/opus-cinema/films'),
  docs = path.join(root, 'docs');
const field = (text, k) => new RegExp(`^${k}: (.*)$`, 'm').exec(text)?.[1] ?? '';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const fresh = (f, master) => fs.existsSync(f) && fs.statSync(f).mtimeMs > fs.statSync(master).mtimeMs;
const encode = (master, out, width, crf, sound = '128k') =>
  ff(
    [
      '-y',
      '-i',
      master,
      '-vf',
      `scale=${width}:-2:flags=lanczos`,
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      `${crf}`,
    ].concat(['-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', sound, '-movflags', '+faststart', out]),
  );
fs.mkdirSync(path.join(to, 'films'), { recursive: true });
fs.mkdirSync(docs, { recursive: true });

// The filmed ones: large on the page, and one wide picture each for the README.
const repo = 'https://github.com/danishfareed/opus-cinema/tree';
const lead = {
  'the-call': {
    at: [0.7, 3.5, 6.9], // three shots side by side, moving
    moving: 3.2,
    poster: 2.2,
    title: 'The Call',
    film: 'A payphone rings on an empty street at night. Somebody has to answer it.',
    source: [`${repo}/v2.0.0/skills/opus-cinema/films/the-call`, 'The script, the set and the sound, in version 2.0'],
    text: `<p>Three shots, no words. Claude wrote the story, lit the street, filmed it with a virtual camera and made every sound, on a laptop.</p>
    <p>It was made with version 2.0. The house fronts, the phone, the lamps and the car are free scans of real objects from Poly Haven. The studio no longer uses those. Claude builds everything itself now, and this street will be rebuilt that way.</p>
    <p class="dim">Turn the sound on. The end is something you hear.</p>`,
  },
  'the-other-cup': {
    at: [0.6, 1.9, 4.0, 4.9, 6.3, 7.4],
    poster: 6.4,
    title: 'The Other Cup',
    film: 'She still lays the table for two.',
    slate: 'Built from nothing: no downloads, no other AI model',
    source: [`${repo}/main/skills/opus-cinema/starters/movie`, 'The script, the set and the sound of this film'],
    text: `<p>Two shots, seven seconds. The room, the wood, the plaster, the sky, the woman and the music are all code that Claude wrote.</p>
    <p class="dim">Every new project can start from this scene. Say what should happen in it instead.</p>`,
  },
  keeper: {
    at: [2.0, 7.6, 9.0, 11.5, 14.2, 17.6],
    poster: 17.6,
    slate: 'A rehearsal. It has not been filmed yet',
    text: `<p>This is how every film starts: each movement, lens, cut and sound is decided with coloured figures, in minutes. Only then does Claude light it and film it.</p>
    <p class="dim">For this one it still has to learn to build wet skin, a heavy coat and a breaking sea.</p>`,
  },
};
const reels = [];
for (const [name, l] of Object.entries(lead)) {
  const master = path.join(from, `${name}.mp4`);
  if (!fs.existsSync(master)) {
    console.warn(`no master for ${name}`);
    continue;
  }
  const md = l.film ? '' : fs.readFileSync(path.join(films, name, 'FILM.md'), 'utf8'),
    v = (await probe(master)).video,
    at = (ext) => path.join(to, 'films', `${name}.${ext}`),
    strip = path.join(docs, `${name}.${l.moving ? 'webp' : 'jpg'}`);
  if (!fresh(at('mp4'), master)) await encode(master, at('mp4'), Math.min(v.width, 720), 22, '160k');
  if (!fresh(at('jpg'), master))
    await ff([
      '-y',
      '-ss',
      `${l.poster}`,
      '-i',
      master,
      '-frames:v',
      '1',
      '-vf',
      picture(v, '720:-2', 'jpg'),
      '-q:v',
      '3',
      at('jpg'),
    ]);
  if (!fresh(strip, master)) {
    const each = `${Math.floor(1200 / l.at.length / 2) * 2}:-2`,
      gap = `pad=iw+8:ih:0:0:color=0x11100e`;
    const graph = l.at.map(
      (_, i) =>
        `[${i}:v]${l.moving ? 'fps=12,' : ''}${picture(v, each, l.moving ? 'png' : 'jpg')}${i < l.at.length - 1 ? `,${gap}` : ''}[p${i}]`,
    );
    await ff([
      '-y',
      ...l.at.flatMap((t) => ['-ss', `${t}`, ...(l.moving ? ['-t', `${l.moving}`] : []), '-i', master]),
      '-filter_complex',
      `${graph.join(';')};${l.at.map((_, i) => `[p${i}]`).join('')}hstack=inputs=${l.at.length}${l.moving ? ',format=bgra' : ''}`,
      ...(l.moving
        ? ['-c:v', 'libwebp_anim', '-loop', '0', '-q:v', '60', '-compression_level', '6']
        : ['-frames:v', '1', '-q:v', '3']),
      '-an',
      strip,
    ]);
  }
  reels.push({
    name,
    w: v.width,
    h: v.height,
    source: [`${repo}/main/skills/opus-cinema/films/${name}`, 'The script, the set and the sound of this film'],
    ...l,
    title: l.title ?? /^# (.*)$/m.exec(md)[1],
    film: l.film ?? field(md, 'film'),
  });
}

const cards = [];
for (const name of fs.readdirSync(styles).filter((n) => fs.existsSync(path.join(styles, n, 'STYLE.md')))) {
  const master = path.join(from, `${name}.mp4`);
  if (!fs.existsSync(master)) {
    console.warn(`no master for ${name}`);
    continue;
  }
  const md = fs.readFileSync(path.join(styles, name, 'STYLE.md'), 'utf8'),
    v = await probe(master),
    wide = v.video.width > v.video.height;
  const film = path.join(to, 'films', `${name}.mp4`),
    poster = path.join(to, 'films', `${name}.jpg`),
    loop = path.join(to, 'films', `${name}.webp`),
    still = +(field(md, 'poster') || v.duration * 0.45);
  if (!fresh(film, master)) await encode(master, film, wide ? 960 : 540, 26);
  if (!fresh(poster, master))
    await ff([
      '-y',
      '-ss',
      String(still),
      '-i',
      master,
      '-frames:v',
      '1',
      '-vf',
      picture(v.video, `${wide ? 960 : 540}:-2`, 'jpg'),
      '-q:v',
      '3',
      poster,
    ]);
  if (!fresh(loop, master))
    await ff([
      '-y',
      '-ss',
      String(Math.max(0, still - 1.6)),
      '-t',
      '3.2',
      '-i',
      master,
      '-vf',
      `fps=12,${picture(v.video, `${wide ? 640 : 220}:-2`, 'png')},format=bgra`,
      '-c:v',
      'libwebp_anim',
      '-loop',
      '0',
      '-q:v',
      '52',
      '-compression_level',
      '6',
      '-an',
      loop,
    ]);
  cards.push({
    name,
    wide,
    feels: field(md, 'feels'),
    uses: field(md, 'for'),
    method: field(md, 'method'),
    film: field(md, 'film').replace(/^[a-z]/, (l) => l.toUpperCase()),
    w: v.video.width,
    h: v.video.height,
  });
}
const card = (c) => `<figure class="${c.wide ? 'wide' : ''}" id="${c.name}">
  <video src="films/${c.name}.mp4" poster="films/${c.name}.jpg" width="${c.w}" height="${c.h}" preload="none" playsinline loop controls aria-label="${esc(c.film)}"></video>
  <figcaption><h2>${c.name}</h2><p>${esc(c.film)}</p><p class="feel">${esc(c.feels)}</p><p class="use">For ${esc(c.uses)}.</p><code>“… in the ${c.name} style”</code></figcaption>
</figure>`;
const reel = (r) => `<section class="reel"${r === reels[0] ? '' : ` id="${r.name}"`}>
  <video src="films/${r.name}.mp4" poster="films/${r.name}.jpg" width="${r.w}" height="${r.h}" preload="metadata" playsinline controls aria-label="${esc(r.title)}"></video>
  <div>
    ${r.slate ? `<p class="slate">${r.slate}</p>` : ''}
    <h2>${esc(r.title)}</h2>
    <p>${esc(r.film)}</p>
    ${r.text}
    <p><a href="${r.source[0]}">${r.source[1]}</a></p>
  </div>
</section>`;
const html = fs
  .readFileSync(path.join(root, 'tools/gallery.html'), 'utf8')
  .replace('<!--FIRST-->', () => (reels[0] ? reel(reels[0]) : ''))
  .replace('<!--REELS-->', () => reels.slice(1).map(reel).join('\n'))
  .replace('<!--CARDS-->', () => cards.map(card).join('\n'))
  .replaceAll('<!--N-->', String(cards.length));
fs.writeFileSync(path.join(to, 'index.html'), html);
fs.writeFileSync(path.join(to, '.nojekyll'), '');

// The README shows the same films: small moving pictures in docs/, and a grid between two markers.
// what a link to the page looks like in a chat: the three shots side by side
const call = path.join(from, 'the-call.mp4'),
  card_ = path.join(to, 'films', 'card.jpg');
if (fs.existsSync(call) && !fresh(card_, call)) {
  const v = (await probe(call)).video;
  // prettier-ignore
  await ff(['-y', ...[2.2, 4.6, 7.3].flatMap((t) => ['-ss', `${t}`, '-i', call]), '-filter_complex',
    `${[0, 1, 2].map((i) => `[${i}:v]${picture(v, '400:-2', 'jpg')},crop=400:630[p${i}]`).join(';')};[p0][p1][p2]hstack=inputs=3`, '-frames:v', '1', '-q:v', '3', card_]);
}
const page = 'https://danishfareed.github.io/opus-cinema/',
  file = path.join(root, 'README.md');
for (const n of cards.map((c) => c.name))
  if (fs.existsSync(path.join(to, 'films', `${n}.webp`)))
    fs.copyFileSync(path.join(to, 'films', `${n}.webp`), path.join(docs, `${n}.webp`));
const cell = (c) =>
  `<td align="center" valign="top"${c.span ? ` colspan="${c.span}"` : ' width="20%"'}><a href="${page}#${c.name}"><img src="docs/${c.name}.webp" width="${c.span ? 126 * c.span : 160}" alt="${esc(c.film)}"></a><br><b>${c.name}</b></td>`;
const tall = cards.filter((c) => !c.wide),
  rows = [];
for (let i = 0; i < tall.length; i += 5) rows.push(tall.slice(i, i + 5));
for (const c of cards.filter((c) => c.wide)) {
  // a wide film fills the rest of the last row, or takes one of its own
  const left = 5 - rows.at(-1).reduce((n, c) => n + (c.span ?? 1), 0);
  if (left > 2) rows.at(-1).push({ ...c, span: left });
  else rows.push([{ ...c, span: 5 }]);
}
const grid = `<table>\n${rows.map((r) => `<tr>\n${r.map(cell).join('\n')}\n</tr>`).join('\n')}\n</table>`;
fs.writeFileSync(
  file,
  fs
    .readFileSync(file, 'utf8')
    .replace(/(<!--GRID-->)[\s\S]*(<!--\/GRID-->)/, (_, a, b) => `${a}\n${grid}\n${b}`)
    .replace(/(<!--N-->)\d*/g, (_, a) => a + cards.length),
);
console.log(`${reels.length} films, ${cards.length} drawn styles → ${to}/index.html`);
