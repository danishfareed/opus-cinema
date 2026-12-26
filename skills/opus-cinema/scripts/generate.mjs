#!/usr/bin/env node
// Text or image to video through fal.ai, paid from the user's own key. It lives outside `oc` on purpose: the skill may
// run `oc` freely, and this must ask every time.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Hint } from './lib/home.mjs';
import { MODEL, nearest, order, ratio, writeBriefs } from './lib/crew.mjs';
import { estimate, perPicture } from './lib/price.mjs';

const ME = `node "${fileURLToPath(import.meta.url)}"`,
  USE = `The AI camera, paid from the user's own fal.ai account. Without --approved every command only shows the price.

  node generate.mjs film <film> [--shot id] [--takes 2] [--model id] [--approved 4]
        turns the drafts of a film into real-looking takes: assets/takes/<shot>/take-1.mp4 …
        Without --approved: the price list, and a brief per shot that also works on any video website or connector
  node generate.mjs cast <film> [--model id] [--approved 0.05]
        makes the pictures that timeline.js names under cast and world and that don't exist yet
  node generate.mjs facts <model>          today's price and every setting, from the model's own page. Free
  node generate.mjs shot.json --out assets/raw/door.mp4 --approved 0.80 [--takes 2]
        any other request: { "model": "<id>", "input": { "prompt": "…", "start_image_url": "out/set-door-2.00.png" } }

--approved  the most the user agreed to spend on this command, in dollars. Without their yes, don't use it
--each      dollars for one take, worked out by you, when a price page is too unusual to calculate with
The key is read from FAL_KEY. Files you name are uploaded for the model and expire after a day.
If something was interrupted, run the same command again: it collects what was ordered and orders nothing new.`;

/** fetch, with words instead of "fetch failed" and a second and third chance for anything that only reads */
async function ask(url, o = {}) {
  for (let k = 0; ; k++)
    try {
      return await fetch(url, o);
    } catch (e) {
      if (k > 1 || (o.method ?? 'GET') !== 'GET')
        throw Object.assign(
          new Hint(
            `No answer from ${new URL(url).host} (${e.cause?.code ?? e.message}). Check the connection and run it again`,
          ),
          { code: e.cause?.code },
        );
      await new Promise((r) => setTimeout(r, 600 * (k + 1)));
    }
}
const ID = /^[\w.-]+(\/[\w.-]+)+$/;
/** What a model costs and accepts today. Prices and settings change monthly, so they are read, never remembered. */
export async function facts(model, site = process.env.FAL_SITE_URL || 'https://fal.ai') {
  if (!ID.test(model ?? '')) throw new Hint('Give the model id from its page, for example maker/model/image-to-video');
  const page = await ask(`${site}/models/${model}/llms.txt`);
  if (!page.ok) throw new Hint(`No page for ${model} (${page.status}). Look it up at ${site}/explore/models`);
  const text = await page.text(),
    price = (/^## Pricing\s*\n([\s\S]*?)(?=^#|^For more details)/m.exec(text)?.[1] ?? '').replace(/\*\*/g, '').trim(),
    fields = {};
  const api = await ask(`${site}/api/openapi/queue/openapi.json?endpoint_id=${model}`);
  if (api.ok) {
    const j = await api.json(),
      ref = j.paths?.[`/${model}`]?.post?.requestBody?.content?.['application/json']?.schema?.$ref,
      shape = ref && j.components?.schemas?.[ref.split('/').at(-1)];
    for (const [name, f] of Object.entries(shape?.properties ?? {})) {
      const kinds = [f, ...(f.anyOf ?? [])];
      fields[name] = {
        required: !!shape.required?.includes(name),
        type: kinds.map((x) => x.type).find((x) => x && x !== 'null') ?? 'object',
        options: kinds.map((x) => x.enum).find(Boolean),
        min: kinds.map((x) => x.minimum).find((x) => x !== undefined),
        max: kinds.map((x) => x.maximum).find((x) => x !== undefined),
        fallback: f.default,
        about: f.description ?? '',
      };
    }
  }
  return { model, price, fields };
}
/** Mistakes that would waste money or be refused, in words */
export function mistakes({ fields }, input) {
  const bad = [];
  if (!Object.keys(fields).length) return bad;
  for (const [k, v] of Object.entries(input)) {
    const f = fields[k];
    if (!f) bad.push(`it has no setting "${k}". It has: ${Object.keys(fields).join(', ')}`);
    else if (f.options && v !== null && !f.options.includes(v))
      bad.push(`${k} can be ${f.options.join(', ')}; not ${v}`);
    else if (typeof v === 'number' && (v < f.min || v > f.max))
      bad.push(`${k} goes from ${f.min} to ${f.max}; not ${v}`);
  }
  for (const [k, f] of Object.entries(fields)) if (f.required && !(k in input)) bad.push(`it needs "${k}"`);
  return bad;
}
const TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
};
const WORDS = /prompt|^text$|caption|lyrics|script/i; // in these a file name is only a word
/** Every file named anywhere in the input becomes something the model can read. Small ones travel inside the request */
async function attach(v, upload, key = '', n = { i: 0 }) {
  if (Array.isArray(v)) return Promise.all(v.map((x) => attach(x, upload, key, n)));
  if (v && typeof v === 'object')
    return Object.fromEntries(
      await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await attach(x, upload, k, n)])),
    );
  if (
    typeof v !== 'string' ||
    (WORDS.test(key) && !/url|image|video|audio|file/i.test(key)) ||
    /^(https?|data):/.test(v)
  )
    return v;
  const type = TYPES[path.extname(v).slice(1).toLowerCase()],
    here = /[./\\]/.test(v) && fs.existsSync(v) && fs.statSync(v).isFile();
  if (!type && here) throw new Hint(`${v}: send pictures as jpg, png or webp, film as mp4 or mov, sound as wav or mp3`);
  if (!type) return v;
  if (!here) throw new Hint(`No such file: ${v}`);
  const bytes = fs.readFileSync(v);
  if (bytes.length < 200000 && type.startsWith('image')) return `data:${type};base64,${bytes.toString('base64')}`;
  return upload(bytes, type, `file-${++n.i}${path.extname(v).toLowerCase()}`); // not its real name: that is nobody's business
}
/** No answer, but certainly no order either: the request never left, or it was refused */
const never = (e) =>
  e.status
    ? e.status < 500 && e.status !== 408
    : /ENOTFOUND|ECONNREFUSED|EAI_AGAIN|CONNECT_TIMEOUT|CERT/.test(e.code ?? '');
const unsure = (receipt, job) =>
  Date.now() - Date.parse(job?.sending) < 120000
    ? `Another command is ordering this right now, or was stopped a moment ago (${receipt}). Try again in two minutes`
    : `fal.ai never confirmed this order, so it may have been paid or not. Look at the requests in your account on fal.ai.
If it's there, save its film as ${receipt.replace(/\.request\.json$/, '')}. Then, or if it isn't there, delete ${receipt} and run the command again.`;

/** Queue a job, wait for it, save what comes back. A receipt next to it makes an interrupted job resumable. */
export async function generate({
  model,
  input,
  out,
  base = process.env.FAL_QUEUE_URL || 'https://queue.fal.run',
  store = process.env.FAL_STORE_URL || 'https://rest.fal.ai',
  key = process.env.FAL_KEY,
  poll = 4000,
  limit = 900000,
  log = () => {},
  ordered = () => {}, // called in the moment money is spent
}) {
  if (!key) throw new Hint('Set FAL_KEY to your own fal.ai key. Everything else in this skill works without it.');
  if (!ID.test(model ?? '') || !input)
    throw new Hint('shot.json needs { "model": "<fal model id>", "input": { "prompt": "..." } }');
  if (!/\.(mp4|mov|webm|png|jpe?g|webp)$/i.test(out)) out += '.mp4';
  const wanted = /\.(png|jpe?g|webp)$/i.test(out) ? /\.(png|jpe?g|webp)(\?|$)/i : /\.(mp4|mov|webm)(\?|$)/i;
  if (fs.existsSync(out)) throw new Hint(`${out} already exists. Choose another --out`);
  const receipt = out + '.request.json',
    note = (x) => fs.writeFileSync(receipt, JSON.stringify(x, null, 1));

  const send = async (u, o = {}) => {
    if (![base, store].some((x) => new URL(x).origin === new URL(u).origin))
      throw new Hint(`Refusing to send the key to ${new URL(u).origin}`);
    const r = await ask(u, {
        ...o,
        headers: { authorization: `Key ${key}`, 'content-type': 'application/json', ...o.headers },
      }),
      text = await r.text();
    if (!r.ok)
      throw Object.assign(new Hint(`fal.ai answered ${r.status}: ${text.slice(0, 300)}`), { status: r.status });
    return JSON.parse(text);
  };
  const upload = async (bytes, type, name) => {
    const a = await send(`${store}/storage/upload/initiate?storage_type=fal-cdn-v3`, {
      method: 'POST',
      headers: { 'X-Fal-Object-Lifecycle': JSON.stringify({ expiration_duration_seconds: 86400 }) },
      body: JSON.stringify({ content_type: type, file_name: name }),
    });
    const r = await ask(a.upload_url, { method: 'PUT', headers: { 'content-type': type }, body: bytes }); // no key here
    if (!r.ok) throw new Hint(`Upload failed (${r.status}). Nothing was paid`);
    return a.file_url;
  };

  let job = fs.existsSync(receipt) ? JSON.parse(fs.readFileSync(receipt)) : null;
  if (job && !job.request_id) throw new Hint(unsure(receipt, job));
  if (job && JSON.stringify([job.model, job.input]) !== JSON.stringify([model, input]))
    throw new Hint(`${receipt} belongs to a different shot that was paid for. Choose another --out`);
  if (job) log(`picking up ${job.request_id}, already paid for`);
  else {
    const body = await attach(input, upload);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); // before paying, not after
    try {
      fs.writeFileSync(receipt, JSON.stringify({ model, input, sending: new Date().toISOString() }), { flag: 'wx' });
    } catch (e) {
      throw e.code === 'EEXIST' ? new Hint(`Another command is ordering ${out} right now`) : e;
    }
    let a;
    try {
      a = await send(`${base}/${model}`, { method: 'POST', body: JSON.stringify(body) });
      if (!a.request_id || !a.status_url || !a.response_url)
        throw new Hint('fal.ai gave an answer without an order in it');
    } catch (e) {
      if (!never(e)) throw new Hint(`${e.message}\n${unsure(receipt)}`);
      fs.rmSync(receipt);
      throw e;
    }
    job = { model, input, request_id: a.request_id, status_url: a.status_url, response_url: a.response_url };
    note(job);
    ordered();
    log(`queued ${job.request_id}`);
  }

  const stuck = (why) =>
    new Hint(
      `${why}\nThe order is kept, and the same command asks again. If it stays like this, look for the film in your account on fal.ai, then delete ${receipt}`,
    );
  const t0 = Date.now();
  let s,
    misses = 0;
  do {
    await new Promise((r) => setTimeout(r, poll));
    if (Date.now() - t0 > limit)
      throw new Hint(
        `Not finished after ${Math.round(limit / 60000)} min. Run the same command later: it collects this and orders nothing new`,
      );
    try {
      s = await send(job.status_url);
      misses = 0;
      log(s.status);
    } catch (e) {
      if (/Refusing/.test(e.message)) throw e;
      if (++misses > 10) throw stuck(e.message); // the network has bad moments; the job goes on without us
      s = { status: 'IN_PROGRESS' };
      log(`no answer (${e.message.split('\n')[0].slice(0, 80)}), trying again`);
    }
  } while (s.status === 'IN_QUEUE' || s.status === 'IN_PROGRESS');
  const failed = (why) => {
    note({ ...job, failed: why });
    return new Hint(
      `Generation failed: ${(typeof why === 'string' ? why : JSON.stringify(why)).slice(0, 300)}\nThis order is closed. A film gets a new take next time; a single request needs another --out`,
    );
  };
  if (s.error) throw failed(s.error);

  const answer = await send(job.response_url).catch((e) => {
      if (e.status < 500 && ![401, 403, 408, 429].includes(e.status)) throw failed(e.message);
      throw stuck(e.message);
    }),
    find = (o) => {
      if (typeof o === 'string') return /^https?:/.test(o) && wanted.test(o) ? o : null;
      if (o && typeof o === 'object') {
        const known = o.video?.url ?? o.images?.[0]?.url ?? o.image?.url;
        if (typeof known === 'string') return known;
        for (const v of Object.values(o)) {
          const f = find(v);
          if (f) return f;
        }
      }
      return null;
    },
    url = find(answer);
  if (!url) throw stuck(`Nothing to save in the answer: ${JSON.stringify(answer)}`);
  const v = await ask(url);
  if (!v.ok) throw stuck(`Download failed (${v.status})`);
  fs.writeFileSync(out + '.part', Buffer.from(await v.arrayBuffer()));
  fs.renameSync(out + '.part', out);
  note({ ...job, done: true });
  return { file: out, seconds: Math.round((Date.now() - t0) / 1000) };
}

const usd = (x) => `$${x < 0.1 ? x.toFixed(3).replace(/0$/, '') : x.toFixed(2)}`;
/** What this film has cost so far, by our own estimates */
const spent = (dir, add) => {
  const f = path.join(dir, 'assets', 'takes', 'spent.json'),
    all = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : [];
  if (add) {
    all.push(add);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(all, null, 1));
  }
  return all.reduce((s, x) => s + x.dollars, 0);
};
/** Jobs side by side, four at most. One that fails doesn't take the others with it. */
async function together(jobs) {
  const out = Array(jobs.length);
  let k = 0;
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (k < jobs.length) {
        const i = k++;
        out[i] = await jobs[i]().catch((e) => ({ failed: e.message }));
      }
    }),
  );
  return out;
}
const guard = (total, limit, price) => {
  if (!(total > 0) || !(limit > 0)) throw new Hint(`Not sent, nothing paid: the price is unknown.\n${price}`);
  if (total > limit + 1e-9)
    throw new Hint(
      `Not sent, nothing paid. This costs about ${usd(total)} and the user agreed to ${usd(limit)}.\n${price}`,
    );
};
const check = (f, model, input) => {
  const bad = mistakes(f, input ?? {});
  if (bad.length) throw new Hint(`Not sent, nothing paid. ${model}:\n  ${bad.join('\n  ')}`);
};
const WAYS = `Three ways to film it:
  1. a fal.ai key of the user in FAL_KEY, and their yes to the price: the same command with --approved
  2. a video connector in this session, if there is one: give it the brief and the files it names
  3. any video website the user already pays for: brief.md says what to paste and attach`;

/** Every draft of a film → takes. Without a limit: what it would cost, and the briefs. */
export async function filmTakes(
  dir,
  { shot, takes, model, limit, each, log = () => {}, say = console.log, ...net } = {},
) {
  const { timing } = await import('./lib/audio.mjs'),
    T = await timing(path.resolve(dir));
  model ??= T.ai?.model ?? MODEL;
  takes ??= T.ai?.takes ?? 2;
  if (!Number.isInteger(takes) || takes < 1 || takes > 8) throw new Hint('takes is a number from 1 to 8');

  // what was ordered and never arrived comes first, and alone: whoever repeats a command wants that, not a second bill
  const home = path.resolve(dir),
    waiting = unfinished(home); // of the whole film, also of rolls that have another name by now
  if (waiting.length && limit) {
    const sure = waiting.filter((x) => x.request_id),
      open = waiting.filter((x) => !x.request_id).map((x) => ({ failed: unsure(x.out + '.request.json', x) }));
    if (!sure.length) throw new Hint(open[0].failed);
    say(
      `Collecting ${sure.length} already ordered: ${sure.map((x) => x.name).join(', ')}. Nothing new is ordered or paid. For more takes, run it again after this.`,
    );
    const done = await together(
      sure.map((x) => async () => {
        const note = (m) => log(`${x.name}: ${m}`);
        return { ...(await generate({ ...net, model: x.model, input: x.input, out: x.out, log: note })), id: x.id };
      }),
    );
    return {
      takes: done.filter((x) => x.file),
      failed: [...done.filter((x) => x.failed), ...open],
      spent: spent(home),
    };
  }
  const f = await facts(model),
    list = await order(dir, f, { shot }),
    lost = [...new Set(list.flatMap((o) => o.lost))];
  for (const o of list) {
    o.each = each ?? o.cost;
    const { [Object.keys(o.input).find((k) => /video/.test(k))]: _, ...rest } = o.input;
    check(
      {
        ...f,
        fields: Object.fromEntries(
          Object.entries(f.fields).map(([k, x]) => [k, k in rest ? x : { ...x, required: false }]),
        ),
      },
      model,
      rest,
    );
  }
  const total = list.every((o) => o.each > 0) ? list.reduce((s, o) => s + o.each * takes, 0) : null;
  say(`${model}${takes > 1 ? `, ${takes} takes of each` : ''}`);
  for (const o of list)
    say(
      `  ${o.id.padEnd(16)} ${String(o.seconds).padStart(3)} s  ${o.input.resolution ?? ''} ${o.input.aspect_ratio ?? ''}  ${!(o.each > 0) ? 'price unknown' : `${takes} × ${usd(o.each)} = ${usd(takes * o.each)}`}`,
    );
  say(
    total === null
      ? `\nWork out the price of one take from this, and add --each <dollars>:\n${f.price}`
      : `  about ${usd(total)} in all`,
  );
  const shape = list[0].input.aspect_ratio;
  if (shape && ratio(shape) > 0 && Math.abs(Math.log(ratio(shape) / ratio(T.size ?? '9:16'))) > 0.03)
    say(`\n${model} can't make ${T.size}. It films in ${shape}, and the edit cuts off the rest: keep the edges empty.`);
  if (waiting.length)
    say(`\n${waiting.length} already ordered and not collected yet. With --approved, the next run only collects them.`);
  if (lost.length)
    say(`\nMissing pictures: ${lost.join(', ')}\nPut the user's own there, or make them: ${ME} cast ${dir}`);
  if (!limit) {
    say(
      `\nBriefs: ${writeBriefs(list)
        .map((x) => path.relative(process.cwd(), x))
        .join(', ')}\n\n${WAYS}`,
    );
    return { list, total };
  }
  if (lost.length) throw new Hint('Not sent, nothing paid: pictures are missing');
  if (total === null) throw new Hint('Not sent, nothing paid: the price is unknown');
  guard(total, limit, f.price);
  if (unfinished(home).length)
    throw new Hint('Not sent, nothing paid: another command has just ordered takes of this film');
  const jobs = list.flatMap((o) => {
    fs.mkdirSync(o.takes, { recursive: true });
    let next = Math.max(0, ...fs.readdirSync(o.takes).map((n) => +(/^take-(\d+)/.exec(n)?.[1] ?? 0)));
    return Array.from({ length: takes }, () => {
      const out = path.join(o.takes, `take-${++next}.mp4`),
        name = `${o.id}/${path.basename(out)}`;
      return async () => {
        const ordered = () => spent(home, { what: name, model, dollars: o.each });
        return {
          ...(await generate({ ...net, model, input: o.input, out, ordered, log: (m) => log(`${name}: ${m}`) })),
          id: o.id,
        };
      };
    });
  });
  const done = await together(jobs);
  return {
    list,
    total,
    takes: done.filter((x) => x.file),
    failed: done.filter((x) => x.failed),
    spent: spent(home),
  };
}
/** Orders of this film that nobody has collected yet */
function unfinished(home) {
  const all = path.join(home, 'assets', 'takes');
  return (fs.existsSync(all) ? fs.readdirSync(all, { withFileTypes: true }) : [])
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      fs
        .readdirSync(path.join(all, d.name))
        .filter((n) => n.endsWith('.request.json'))
        .map((n) => {
          const take = n.replace('.request.json', '');
          return {
            ...JSON.parse(fs.readFileSync(path.join(all, d.name, n))),
            id: d.name,
            name: `${d.name}/${take}`,
            out: path.join(all, d.name, take),
          };
        }),
    )
    .filter((r) => !r.done && !r.failed && !fs.existsSync(r.out));
}

/** Pictures of who and where, for everybody that timeline.js gives a picture that isn't there yet */
export async function castPictures(
  dir,
  { model = 'meta/muse-image-2', limit, each, log = () => {}, say = console.log, ...net } = {},
) {
  const { timing } = await import('./lib/audio.mjs'),
    T = await timing(path.resolve(dir)),
    f = await facts(model),
    want = [],
    add = (file, prompt, shape) =>
      file &&
      !fs.existsSync(path.join(dir, file)) &&
      !want.some((w) => w.file === file) &&
      want.push({ file, prompt, shape });
  for (const c of Object.values(T.cast ?? {}))
    for (const p of [c.pictures ?? []].flat())
      add(
        p,
        `A reference photograph for a film crew. The same subject three times, side by side, on one plain mid-grey background: first a close view of the face or of the most telling part, then the whole from the front, then the whole from the side. The subject: ${c.is}. A real photograph with a 50 mm lens in soft even daylight, sharp from edge to edge, natural skin and materials with their flaws, neutral colour. No writing, no logos, nothing else in the picture.`,
        nearest('16:9', f.fields.aspect_ratio?.options),
      );
  const w = T.world ?? {};
  for (const p of [w.pictures ?? []].flat())
    add(
      p,
      `A photograph of a film location, with nobody in it. ${w.place}. ${w.light ?? ''} ${w.film ?? ''} A real place, wide view, sharp, true materials with wear and dirt. No writing, no logos.`,
      nearest(T.size ?? '9:16', f.fields.aspect_ratio?.options),
    );
  if (!want.length) return { made: [], total: 0 };
  const one = each ?? perPicture(f.price, f.fields);
  for (const x of want) say(`  ${x.file}`);
  if (one === null)
    throw new Hint(`Work out the price of one picture from this, and add --each <dollars>:\n${f.price}`);
  const total = one * want.length;
  say(`${model}: ${want.length} × ${usd(one)} = about ${usd(total)}`);
  if (!limit) {
    say(
      `\nThe user's own photos can go there instead: then nothing is made or paid. Otherwise ask, and add --approved ${Math.max(0.01, total).toFixed(2)}`,
    );
    return { made: [], total };
  }
  guard(total, limit, f.price);
  const o = f.fields,
    done = await together(
      want.map((x) => async () => {
        const input = { prompt: x.prompt };
        if (o.num_images) input.num_images = 1;
        if (o.aspect_ratio) input.aspect_ratio = x.shape;
        if (o.output_format?.options?.includes('jpeg')) input.output_format = 'jpeg';
        check(f, model, input);
        const out = path.join(dir, x.file),
          receipt = out + '.request.json',
          old = fs.existsSync(receipt) && JSON.parse(fs.readFileSync(receipt));
        if (old?.failed) fs.rmSync(receipt);
        const r = await generate({
          ...net,
          ...(old?.request_id && !old.failed ? { model: old.model, input: old.input } : { model, input }), // paid for already
          out,
          ordered: () => spent(path.resolve(dir), { what: x.file, model, dollars: one }),
          log: (m) => log(`${x.file}: ${m}`),
        });
        fs.rmSync(receipt, { force: true });
        return r;
      }),
    );
  return {
    made: done.filter((x) => x.file),
    failed: done.filter((x) => x.failed),
    total,
    spent: spent(path.resolve(dir)),
  };
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '.')).href) {
  const args = process.argv.slice(2),
    take = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? undefined : args.splice(i, 2)[1];
    },
    out = take('--out'),
    approved = take('--approved'),
    count = take('--takes'),
    shot = take('--shot'),
    model = take('--model'),
    price = take('--each'),
    log = (m) => process.stderr.write(`  ${m}\n`),
    number = (v, name) => {
      if (v === undefined) return undefined;
      const x = Number(String(v).replace(/^\$/, ''));
      if (!(x > 0)) throw new Hint(`${name} is an amount in dollars`);
      return x;
    };
  try {
    const limit = number(approved, '--approved'),
      each = number(price, '--each'),
      takes = count === undefined ? undefined : +count;
    if (takes !== undefined && !(Number.isInteger(takes) && takes > 0 && takes < 9))
      throw new Hint('--takes is a number from 1 to 8');
    const report = (r, files) => {
      for (const x of files ?? []) console.log(`${path.relative(process.cwd(), x.file) || x.file}  ${x.seconds}s`);
      for (const x of r.failed ?? []) console.log(`failed: ${x.failed}`);
      if (r.spent) console.log(`This film has cost about ${usd(r.spent)} so far`);
      if (r.failed?.length) process.exitCode = 1;
    };
    if (args[0] === 'facts' && args.length === 2) {
      const f = await facts(args[1]);
      console.log(`${f.model}\n${f.price || 'No price on its page: ask the user to look'}\n`);
      for (const [k, x] of Object.entries(f.fields))
        console.log(
          `  ${(k + (x.required ? ' *' : '')).padEnd(26)} ${x.options?.join(' | ') ?? x.type}${x.min !== undefined ? ` ${x.min} to ${x.max}` : ''}${x.fallback !== undefined && x.fallback !== null ? `  (${x.fallback})` : ''}`,
        );
      console.log('\n* needed. In brackets: what you get if you say nothing');
    } else if (args[0] === 'film' && args.length === 2) {
      const r = await filmTakes(args[1], { shot, takes, model, limit, each, log });
      report(r, r.takes);
      if (r.takes?.length) console.log('Now look at them next to the draft: oc dailies');
    } else if (args[0] === 'cast' && args.length === 2) {
      const r = await castPictures(args[1], { model, limit, each, log });
      if (!r.total) console.log('Every picture that timeline.js names is there');
      report(r, r.made);
    } else {
      if (args.length !== 1 || !/\.json$/.test(args[0])) throw new Hint(USE);
      if (!limit)
        throw new Hint('This costs the user money. Tell them the total, get a yes, then add --approved <dollars>.');
      const { model: m, input } = JSON.parse(fs.readFileSync(args[0])), // nothing else in the file is trusted
        f = await facts(m),
        n = takes ?? 1,
        withFilm = /"[^"]*\.(mp4|mov|webm)["?]|"[^"]*video_urls?":/i.test(JSON.stringify(input ?? {})), // how long is it? Not known here
        one =
          each ??
          (withFilm
            ? null
            : estimate(f.price, {
                seconds: parseFloat(input?.duration ?? f.fields.duration?.fallback),
                resolution: input?.resolution ?? f.fields.resolution?.fallback,
                pictures: JSON.stringify(input ?? {}).match(/\.(png|jpe?g|webp)["?]/gi)?.length ?? 0,
                settings: input,
                fields: f.fields,
              }));
      check(f, m, input);
      if (!(one > 0))
        throw new Hint(`Not sent. Work out the price of one take from this, and add --each <dollars>:\n${f.price}`);
      guard(one * n, limit, f.price);
      const file = out ?? args[0].replace(/\.json$/, '.mp4');
      const done = await together(
        Array.from(
          { length: n },
          (_, i) => () =>
            generate({ model: m, input, out: n > 1 ? file.replace(/(\.\w+)?$/, `-take${i + 1}$1`) : file, log }),
        ),
      );
      report(
        { failed: done.filter((x) => x.failed) },
        done.filter((x) => x.file),
      );
    }
  } catch (e) {
    console.error(e instanceof Hint ? e.message : `generate failed: ${process.env.OC_DEBUG ? e.stack : e.message}`);
    process.exitCode = 1;
  }
}
