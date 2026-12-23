#!/usr/bin/env node
// Text or image to video through fal.ai, paid from the user's own key. It lives outside `oc` on purpose: the skill may
// run `oc` freely, and this must ask every time.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Hint } from './lib/home.mjs';

const USE = `AI footage, paid from the user's own fal.ai account.

  node generate.mjs shot.json --out assets/raw/shot-03.mp4 --approved "2 clips, 0.80 USD"

shot.json: { "model": "<id from the model's page>", "input": { "prompt": "…", "duration": 5 } }
--approved: the amount the user said yes to, in their words. Without a yes, don't run this.
The key is read from FAL_KEY. An interrupted job is picked up again by the same command, without paying twice.`;

/** Queue a job, wait for it, save the clip. A receipt next to the clip makes an interrupted job resumable. */
export async function generate({
  model,
  input,
  out,
  base = process.env.FAL_QUEUE_URL || 'https://queue.fal.run',
  key = process.env.FAL_KEY,
  poll = 4000,
  limit = 900000,
  log = () => {},
}) {
  if (!key) throw new Hint('Set FAL_KEY to your own fal.ai key. Everything else in this skill works without it.');
  if (!/^[\w.-]+(\/[\w.-]+)+$/.test(model ?? '') || !input)
    throw new Hint('shot.json needs { "model": "<fal model id>", "input": { "prompt": "..." } }');
  if (!/\.(mp4|mov|webm)$/i.test(out)) out += '.mp4';
  if (fs.existsSync(out)) throw new Hint(`${out} already exists. Choose another --out`);
  const receipt = out + '.request.json',
    note = (x) => fs.writeFileSync(receipt, JSON.stringify(x, null, 1));

  const send = async (u, o = {}) => {
    if (new URL(u).origin !== new URL(base).origin) throw new Hint(`Refusing to send the key to ${new URL(u).origin}`);
    const r = await fetch(u, { ...o, headers: { authorization: `Key ${key}`, 'content-type': 'application/json' } }),
      text = await r.text();
    if (!r.ok)
      throw Object.assign(new Hint(`fal.ai answered ${r.status}: ${text.slice(0, 300)}`), { status: r.status });
    return JSON.parse(text);
  };

  let job = fs.existsSync(receipt) ? JSON.parse(fs.readFileSync(receipt)) : null;
  if (job && JSON.stringify([job.model, job.input]) !== JSON.stringify([model, input]))
    throw new Hint(`${receipt} belongs to a different shot that was paid for. Choose another --out`);
  if (job) log(`picking up ${job.request_id}, already paid for`);
  else {
    const body = structuredClone(input);
    for (const k of Object.keys(body))
      if (/image|frame/.test(k) && typeof body[k] === 'string' && fs.existsSync(body[k])) {
        const e = path.extname(body[k]).slice(1).toLowerCase();
        body[k] = `data:image/${e === 'jpg' ? 'jpeg' : e};base64,${fs.readFileSync(body[k]).toString('base64')}`;
      }
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); // before paying, not after
    const { request_id, status_url, response_url } = await send(`${base}/${model}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    job = { model, input, request_id, status_url, response_url };
    note(job);
    log(`queued ${request_id}`);
  }

  const t0 = Date.now();
  let s,
    misses = 0;
  do {
    await new Promise((r) => setTimeout(r, poll));
    if (Date.now() - t0 > limit)
      throw new Hint(`Not finished after ${Math.round(limit / 60000)} min. Run the same command later to pick it up`);
    try {
      s = await send(job.status_url);
      misses = 0;
      log(s.status);
    } catch (e) {
      if (/Refusing/.test(e.message) || ++misses > 10) throw e; // the network has bad moments; the job goes on without us
      s = { status: 'IN_PROGRESS' };
      log(`no answer (${e.message.split('\n')[0].slice(0, 80)}), trying again`);
    }
  } while (s.status === 'IN_QUEUE' || s.status === 'IN_PROGRESS');
  if (s.error) {
    note({ ...job, failed: s.error });
    throw new Hint(`Generation failed: ${JSON.stringify(s.error).slice(0, 300)}\nTo try again, choose another --out`);
  }

  const answer = await send(job.response_url),
    find = (o) => {
      if (typeof o === 'string') return /^https?:.*\.(mp4|mov|webm)(\?|$)/i.test(o) ? o : null;
      if (o && typeof o === 'object') {
        if (typeof o.video?.url === 'string') return o.video.url;
        for (const v of Object.values(o)) {
          const f = find(v);
          if (f) return f;
        }
      }
      return null;
    },
    url = find(answer);
  if (!url) throw new Hint(`No video in the answer: ${JSON.stringify(answer).slice(0, 300)}`);
  const v = await fetch(url);
  if (!v.ok) throw new Hint(`Download failed (${v.status}). Run the same command again; it won't pay twice`);
  fs.writeFileSync(out + '.part', Buffer.from(await v.arrayBuffer()));
  fs.renameSync(out + '.part', out);
  note({ ...job, done: true });
  return { file: out, seconds: Math.round((Date.now() - t0) / 1000) };
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '.')).href) {
  const args = process.argv.slice(2),
    take = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? undefined : args.splice(i, 2)[1];
    },
    out = take('--out'),
    approved = take('--approved');
  try {
    if (args.length !== 1) throw new Hint(USE);
    if (!approved)
      throw new Hint('This costs the user money. Tell them the total, get a yes, then add --approved "<that amount>".');
    const { model, input } = JSON.parse(fs.readFileSync(args[0])); // nothing else in the file is trusted
    const r = await generate({
      model,
      input,
      out: out ?? args[0].replace(/(\.json)?$/, '.mp4'),
      log: (m) => process.stderr.write(`  ${m}\n`),
    });
    console.log(`${path.relative(process.cwd(), r.file) || r.file}  ${r.seconds}s`);
  } catch (e) {
    console.error(e instanceof Hint ? e.message : `generate failed: ${e.message}`);
    process.exitCode = 1;
  }
}
