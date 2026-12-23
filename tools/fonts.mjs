// Writes skills/opus-cinema/FONTS.md: every bundled font, its copyright line and its licence. Run after adding a style.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../skills/opus-cinema'),
  used = new Map();
for (const kind of ['styles', 'starters']) {
  for (const film of fs.readdirSync(path.join(skill, kind))) {
    const css = path.join(skill, kind, film, 'fonts/fonts.css');
    if (!fs.existsSync(css)) continue;
    for (const m of fs.readFileSync(css, 'utf8').matchAll(/font-family:\s*"([^"]+)"/g))
      used.set(m[1], (used.get(m[1]) ?? new Set()).add(film));
  }
}
const get = async (url) => {
  const r = await fetch(url);
  return r.ok ? r.text() : null;
};
const rows = [],
  texts = new Map();
for (const family of [...used.keys()].sort()) {
  const id = family.toLowerCase().replace(/\s+/g, '-');
  const licence =
    (await get(`https://cdn.jsdelivr.net/npm/@fontsource/${id}/LICENSE`)) ??
    (await get(`https://cdn.jsdelivr.net/npm/@fontsource-variable/${id}/LICENSE`));
  if (!licence) throw new Error(`No licence text found for ${family}`);
  const line =
      licence
        .split('\n')
        .map((l) => l.trim())
        .find((l) => /^copyright.*\d{4}/i.test(l)) ??
      JSON.parse((await get(`https://cdn.jsdelivr.net/npm/@fontsource/${id}/metadata.json`)) ?? '{}').license
        ?.attribution ??
      '',
    type = /SIL OPEN FONT LICENSE/i.test(licence) ? 'OFL-1.1' : /Apache License/i.test(licence) ? 'Apache-2.0' : null;
  if (!line) throw new Error(`No copyright line found for ${family}`);
  if (!type) throw new Error(`Unknown licence for ${family}`);
  if (!texts.has(type))
    texts.set(
      type,
      licence
        .split('\n')
        .slice(type === 'OFL-1.1' ? licence.split('\n').findIndex((l) => /SIL OPEN FONT LICENSE Version/i.test(l)) : 0)
        .join('\n')
        .trim(),
    );
  rows.push(
    `| ${family} | ${line
      .split(/\s+\S+-Italic\S*:/)[0]
      .split(/ (?:This Font Software|All rights reserved)/i)[0]
      .split(/\s+[\w-]+\.ttf:/)[0]
      .replace(/\|/g, '/')} | ${type} | ${[...used.get(family)].join(', ')} |`,
  );
}
fs.writeFileSync(
  path.join(skill, 'FONTS.md'),
  `# Fonts in this package\n\nThe films carry small font files so that they look the same on every machine. They come from [Fontsource](https://fontsource.org) and keep their own licences.\n\n| Family | Copyright | Licence | Used in |\n|---|---|---|---|\n${rows.join('\n')}\n\n${[...texts].map(([t, text]) => `## ${t}\n\n\`\`\`\n${text}\n\`\`\`\n`).join('\n')}`,
);
console.log(`${rows.length} families`);
