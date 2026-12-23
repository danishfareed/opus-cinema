// Makes the trailer's clips from finished masters: node tools/trailer/build.mjs dist
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clip } from '../../skills/opus-cinema/scripts/lib/media.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)),
  from = path.resolve(process.argv[2] ?? 'dist');
const lead = ['nocturne', 'flour', 'skylight', 'clay', 'dossier', 'ledger', 'ferro'];
const all = fs
  .readdirSync(from)
  .filter((f) => f.endsWith('.mp4') && f !== 'trailer.mp4')
  .map((f) => f.slice(0, -4));
const order = [...lead.filter((n) => all.includes(n)), ...all.filter((n) => !lead.includes(n))];
for (const name of order) {
  const file = path.join(from, `${name}.mp4`),
    made = path.join(here, 'assets/clips', name, 'clip.json');
  if (fs.existsSync(made) && fs.statSync(made).mtimeMs > fs.statSync(file).mtimeMs) continue;
  await clip(file, here, { name, fps: 30, max: 1080, to: 14 });
  console.log(name);
}
fs.writeFileSync(path.join(here, 'films.json'), JSON.stringify(order));
