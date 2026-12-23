// Builds the gallery site (the gh-pages branch) from finished masters: node tools/gallery.mjs dist site
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ff, probe, still as picture } from '../skills/opus-cinema/scripts/lib/home.mjs';

const [from = 'dist', to = 'site'] = process.argv.slice(2);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  styles = path.join(root, 'skills/opus-cinema/styles');
const field = (text, k) => new RegExp(`^${k}: (.*)$`, 'm').exec(text)?.[1] ?? '';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
fs.mkdirSync(path.join(to, 'films'), { recursive: true });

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
  const fresh = (f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > fs.statSync(master).mtimeMs;
  if (!fresh(film))
    await ff([
      '-y',
      '-i',
      master,
      '-vf',
      `scale=${wide ? '960:-2' : '540:-2'}:flags=lanczos`,
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '26',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      film,
    ]);
  if (!fresh(poster))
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
  if (!fresh(loop))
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
// the trailer: a video and a poster for the page, a silent loop for the top of the README
const trailer = path.join(from, 'trailer.mp4');
if (fs.existsSync(trailer)) {
  const v = (await probe(trailer)).video,
    at = (f) => path.join(to, 'films', f);
  await ff([
    '-y',
    '-i',
    trailer,
    '-vf',
    'scale=1280:-2:flags=lanczos',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '24',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    at('trailer.mp4'),
  ]);
  await ff([
    '-y',
    '-ss',
    '20.6',
    '-i',
    trailer,
    '-frames:v',
    '1',
    '-vf',
    picture(v, '1280:-2', 'jpg'),
    '-q:v',
    '3',
    at('trailer.jpg'),
  ]);
  await ff([
    '-y',
    '-ss',
    '1.2',
    '-to',
    '25',
    '-i',
    trailer,
    '-vf',
    `fps=10,${picture(v, '760:-2', 'png')},format=bgra`,
    '-c:v',
    'libwebp_anim',
    '-loop',
    '0',
    '-q:v',
    '46',
    '-compression_level',
    '6',
    '-an',
    at('trailer.webp'),
  ]);
}
const card = (c) => `<figure class="${c.wide ? 'wide' : ''}" id="${c.name}">
  <video src="films/${c.name}.mp4" poster="films/${c.name}.jpg" width="${c.w}" height="${c.h}" preload="none" playsinline loop controls aria-label="${esc(c.film)}"></video>
  <figcaption><h2>${c.name}</h2><p>${esc(c.film)}</p><p class="feel">${esc(c.feels)}</p><p class="use">For ${esc(c.uses)}.</p><code>“… in the ${c.name} style”</code></figcaption>
</figure>`;
const html = fs
  .readFileSync(path.join(root, 'tools/gallery.html'), 'utf8')
  .replace('<!--CARDS-->', () => cards.map(card).join('\n'))
  .replaceAll('<!--N-->', String(cards.length));
fs.writeFileSync(path.join(to, 'index.html'), html);
fs.writeFileSync(path.join(to, '.nojekyll'), '');

// The README shows the same films: small moving pictures in docs/, and a grid between two markers.
const docs = path.join(root, 'docs'),
  page = 'https://danishfareed.github.io/opus-cinema/',
  file = path.join(root, 'README.md');
fs.mkdirSync(docs, { recursive: true });
for (const n of [...cards.map((c) => c.name), 'trailer'])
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
console.log(`${cards.length} films → ${to}/index.html`);
