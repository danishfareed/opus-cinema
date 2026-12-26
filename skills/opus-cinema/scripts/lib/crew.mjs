// What an AI camera gets: the draft, the pictures of the cast, and a brief written from timeline.js. No money here.
import fs from 'node:fs';
import path from 'node:path';
import { Hint } from './home.mjs';
import { timing } from './audio.mjs';
import { clean, draftKey, wantedRolls } from './shoot.mjs';
import { estimate } from './price.mjs';
import { SIZES } from '../../engine/motion.js';

export const MODEL = 'meta/muse-video-2/video-to-video'; // good and cheap in December 2026. timeline.js may name another

/** '4:5', '2.39:1' or [1080, 1920] → width divided by height */
export const ratio = (x) => {
  const [w, h] = Array.isArray(x) ? x : (SIZES[x] ?? String(x).split(':').map(Number));
  return w / h;
};
const COMMON = ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'];
/** The shape a model can make that is closest to the film's */
export const nearest = (size, options) =>
  (options ?? COMMON)
    .filter((x) => ratio(x) > 0)
    .sort((a, b) => Math.abs(Math.log(ratio(a) / ratio(size))) - Math.abs(Math.log(ratio(b) / ratio(size))))[0];
const first = (fields, names) => names.find((n) => fields[n]);
const stop = (s) =>
  String(s)
    .trim()
    .replace(/\s*[.;,]*$/, '.');
const clock = (s) => `${+s.toFixed(1)}`;

/**
 * The words that go with a draft. A video model reads the draft for everything that can be seen in it, so the brief
 * says what cannot: who the stand-ins are, what the light and the air are like, what it was filmed on.
 */
export function brief(T, roll, { cast, at = '@Image', video = '@Video1', pictures }) {
  const w = T.world ?? {},
    many = roll.shots.length > 1,
    shown = (list) => list.map((p) => `${at}${pictures.indexOf(p) + 1}`).join(' and '),
    out = [];
  out.push(
    `${video} is a rough 3D draft of this ${many ? 'scene' : 'shot'}, and it is the plan. Follow it exactly: the camera's path, height and lens, the framing, ${many ? 'the cuts and when they come, ' : ''}where everyone and everything stands, how big they are, and the moment each of them moves.`,
    `Only the plan comes from the draft, never its look. Every flat colour and simple shape becomes the real thing, filmed by a real camera: real skin, cloth, hair, water, metal and dust, real weight, real light.`,
  );
  const who = Object.values(cast).map(
    (c) => `- ${c.draft} is ${stop(c.is)}${c.pictures.length ? ` Exactly as in ${shown(c.pictures)}.` : ''}`,
  );
  if (who.length) out.push(`Who and what the stand-ins are:\n${who.join('\n')}`);
  if (w.place)
    out.push(`The place: ${stop(w.place)}${w.pictures?.length ? ` Exactly as in ${shown([w.pictures].flat())}.` : ''}`);
  const t0 = roll.start,
    told = roll.shots.map((s) => {
      const line = `${stop(s.does)}${s.feels ? ` ${stop(s.feels)}` : ''}${s.says ? ` ${s.says.who} says, ${s.says.how ?? 'quietly'}: "${s.says.line}"` : ''}`;
      return many ? `- ${clock(s.start - t0)} to ${clock(s.end - t0)} s: ${line}` : line;
    });
  out.push(`What happens:\n${told.join('\n')}`);
  if (w.light) out.push(`Light: ${stop(w.light)}`);
  if (w.film) out.push(`Filmed on: ${stop(w.film)}`);
  if (w.sound) out.push(`Sound: ${stop(w.sound)} No music.`);
  out.push(
    `Never: ${[
      'the look of a game, a toy or an animation',
      ...(many ? ['cuts that the draft does not have'] : ['a cut']),
      'people or objects that the draft does not have',
      'writing, logos or watermarks',
      ...(w.never ? [].concat(w.never) : []),
    ].join('; ')}.`,
  );
  return out.join('\n\n');
}

export const takesOf = (dir, r) => path.join(dir, 'assets', 'takes', clean(r.id));
/** timeline.js + a model's rules → everything one roll needs, ready to send */
export async function order(dir, facts, { shot, needDraft = true } = {}) {
  dir = path.resolve(dir);
  const T = await timing(dir),
    f = facts.fields,
    ai = T.ai ?? {},
    list = wantedRolls(T, shot);
  const videoField = first(f, ['video_urls', 'reference_video_urls', 'video_url', 'reference_video_url']),
    pictureField = first(f, ['reference_image_urls', 'image_urls']);
  if (Object.keys(f).length && !videoField)
    throw new Hint(
      `${facts.model} can't follow a draft: it takes no video. Look for one that does, usually called video-to-video or reference-to-video.`,
    );
  return list.map((r) => {
    const raw = r.shots.map((s) => ({ ...T.plan.find((x) => x.id === s.id), ...s })),
      silent = raw.find((s) => !s.does);
    if (silent) throw new Hint(`Shot "${silent.id}" has no does: say in a sentence or two what happens in it`);
    const names = [...new Set(raw.flatMap((s) => s.with ?? Object.keys(T.cast ?? {})))],
      cast = Object.fromEntries(
        names.map((n) => {
          const c = T.cast?.[n];
          if (!c?.draft || !c?.is)
            throw new Hint(`cast.${n} needs draft: 'the orange figure' and is: 'who that really is'`);
          return [n, { ...c, pictures: [c.pictures ?? []].flat() }];
        }),
      ),
      pictures = [...new Set([...Object.values(cast).flatMap((c) => c.pictures), ...[T.world?.pictures ?? []].flat()])],
      lost = pictures.filter((p) => !fs.existsSync(path.join(dir, p))),
      file = path.join(dir, 'assets', 'drafts', `${clean(r.id)}.mp4`),
      note = file.replace(/mp4$/, 'json');
    if (needDraft) {
      if (!fs.existsSync(file) || !fs.existsSync(note))
        throw new Hint(`No draft of "${r.id}" yet: oc draft ${dir} --shot ${r.id}`);
      if (JSON.parse(fs.readFileSync(note)).key !== draftKey(dir, T, r))
        throw new Hint(
          `The draft of "${r.id}" is older than draft.py or timeline.js. Film it again: oc draft ${dir} --shot ${r.id}`,
        );
    }
    const about = f.prompt?.about ?? '',
      style = /@Image/.test(about) || !/\bImage 1\b/.test(about) ? ['@Image', '@Video1'] : ['Image ', 'Video 1'],
      input = {
        prompt: brief(T, { ...r, shots: raw }, { cast, at: style[0], video: style[1], pictures }),
        [videoField ?? 'video_urls']: /s$/.test(videoField ?? 's') ? [file] : file,
        ...(pictures.length && { [pictureField ?? 'reference_image_urls']: pictures.map((p) => path.join(dir, p)) }),
      };
    if (f.duration) {
      const o = f.duration.options?.filter((x) => parseFloat(x) >= r.seconds);
      if (f.duration.options && !o.length)
        throw new Hint(
          `"${r.id}" lasts ${r.seconds} s. ${facts.model} makes at most ${Math.max(...f.duration.options.map(parseFloat).filter(Boolean))} s: split the roll`,
        );
      input.duration = o
        ? o.sort((a, b) => parseFloat(a) - parseFloat(b))[0]
        : Math.max(f.duration.min ?? 0, r.seconds);
    }
    if (f.aspect_ratio?.options) input.aspect_ratio = nearest(T.size ?? '9:16', f.aspect_ratio.options);
    if (f.resolution?.options)
      input.resolution =
        f.resolution.options.find((x) => /^7(20|68)p$/i.test(x)) ?? f.resolution.fallback ?? f.resolution.options[0];
    Object.assign(input, ai.input);
    return {
      id: r.id,
      shots: r.shots,
      start: r.start,
      seconds: r.seconds,
      draft: file,
      pictures,
      lost,
      input,
      takes: takesOf(dir, r),
      cost: estimate(facts.price ?? '', {
        seconds: parseFloat(input.duration ?? r.seconds),
        video: r.seconds,
        resolution: input.resolution,
        pictures: pictures.length,
        settings: input,
        fields: f,
      }),
    };
  });
}

/** The same package for somebody who films on a website, or for a connector: a page of words and the files to attach */
export function writeBriefs(orders) {
  return orders.map((o) => {
    fs.mkdirSync(o.takes, { recursive: true });
    const f = path.join(o.takes, 'brief.md'),
      home = path.resolve(o.takes, '..', '..', '..'),
      rel = (p) => path.relative(home, p).replaceAll('\\', '/');
    fs.writeFileSync(
      f,
      `# ${o.id}: ${o.seconds} s, ${o.input.aspect_ratio ?? ''}\n\nAttach, in this order: ${[rel(o.draft) + ' (the video)', ...o.pictures].join(', ')}\n\nSave what comes back as ${rel(o.takes)}/take-1.mp4, take-2.mp4 …\n\n---\n\n${o.input.prompt}\n`,
    );
    return f;
  });
}
