// What a take will cost, read from the sentences on a model's own page. A guess here would be somebody's money, so the
// rule is: every word has to be understood. One that isn't, and the answer is null: a person works it out (--each).

const MONEY = /\$(\d+(?:\.\d+)?)|\b(\d{3,4}p|[248]K)\b/gi,
  WORDS = new Set(
    `a about any approximately and are at be billable by charged cost costs duration durations each element elements equal every
    for generate generated generating if in input is it may of or output per plus processed provided rate reference references
    request roughly second seconds the to video videos when will with without you your`.split(/\s+/),
  ),
  // sentences that say nothing new, and one that is always taken into account
  KNOWN = [
    /^pricing is subject to change\.?$/i,
    /^for multiple input videos, their processed durations are added together\.?$/i,
    /^a \d+[- ]second video costs \$[\d.]+(?: in total)?\.?$/i,
    /^billable seconds equal the input plus output duration(?:, with a minimum of twice the output duration)?\.?$/i,
  ];
const understood = (s, more = []) =>
  s
    .replace(MONEY, ' ')
    .toLowerCase()
    .split(/[\s,;:()]+/)
    .map((w) => w.replace(/\.$/, ''))
    .every((w) => !w || WORDS.has(w) || more.includes(w));

/** "$1 at 720p or $2 at 1080p" and "for 720p $1, for 1080p $2" → the rate for one size, or the dearest if no size is known */
function rate(text, want) {
  const marks = [...text.matchAll(MONEY)].map((m) => ({ money: m[1] && +m[1], size: m[2]?.toLowerCase() })),
    money = marks.filter((m) => m.money);
  if (!money.length) return null;
  if (!marks.some((m) => m.size) || !want) return Math.max(...money.map((m) => m.money));
  const before = marks[0].size && marks.findIndex((m) => m.money) > 0,
    fit = money.filter((m) => {
      const k = marks.indexOf(m);
      for (const x of before ? marks.slice(0, k).reverse() : marks.slice(k + 1)) {
        if (x.money) return false;
        if (x.size === want) return true;
      }
      return false;
    });
  return fit.length ? Math.max(...fit.map((m) => m.money)) : null; // a size without a price has no price
}
/** The page's sentences without its worked examples. null: an example that hides a rule */
function sentences(price) {
  const all = price
      .replace(/\*\*/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .split(/(?<=[.;])\s+(?=[A-Z])/),
    examples = all.filter((s) => /^for example/i.test(s));
  if (examples.some((s) => /\bper\b|\beach\b|\badd|\bextra|\bplus\b/i.test(s))) return null;
  return all.filter((s) => !examples.includes(s));
}
const several = (fields, settings) =>
  Object.keys({ ...fields, ...settings }).some(
    (k) => /^num_(?!frames|inference)/.test(k) && +(settings[k] ?? fields[k]?.fallback ?? 1) > 1,
  );

/**
 * Dollars for one take, a little high rather than low, or null. seconds: of the take. video: seconds of draft that go in.
 * settings: what is sent. fields: what the model does when nothing is said.
 */
export function estimate(price, { seconds, video = 0, resolution, pictures = 0, settings = {}, fields = {} }) {
  const want = String(resolution ?? '').toLowerCase(),
    list = sentences(price ?? '');
  if (!list || !(seconds > 0) || !(video >= 0) || several(fields, settings)) return null;
  const all = seconds + (video && Math.max(video, seconds)), // what goes in is billed too, often as if it were as long as the take
    plain = [],
    own = [],
    tokens = { plain: null, own: null, formula: false };
  let extra = 0;
  for (let s of list) {
    if (KNOWN.some((k) => k.test(s))) continue;
    // "HDR adds $0.05 per output second at 1080p": only when that setting is on
    const adds = /^(?:the )?([a-z]+) adds (.*\bper (?:output )?second\b.*)$/i.exec(s);
    if (adds) {
      const names = Object.keys(fields).filter(
          (f) => f.split('_').includes(adds[1].toLowerCase()) && !/urls?$/.test(f),
        ),
        state = names.map((f) => settings[f] ?? fields[f].fallback),
        sum = rate(adds[2], want);
      if (!names.length || state.some((v) => v === undefined || v === null) || !understood(adds[2])) return null;
      if (state.some((v) => v && !/^(none|off|false)$/i.test(v))) {
        if (!sum) return null;
        extra += sum * all;
      }
      continue;
    }
    // "; the first 5 reference images are free and each additional image costs $0.08"
    s = s.replace(
      /[;,.]? ?the first (\d+) reference images are free and each additional image costs \$(\d+(?:\.\d+)?)/i,
      (_, n, sum) => {
        extra += sum * Math.max(0, pictures - n);
        return '';
      },
    );
    // one maker bills in tokens and says how to count them
    if (
      /^the number of tokens is roughly given by \(height of output video \* width of output video \* \(input video duration \+ output video duration\) \* 24\) \/ 1024\.?$/i.test(
        s,
      )
    ) {
      tokens.formula = true;
      continue;
    }
    const withVideo = /^(with|if any) video\b/i.test(s);
    if (/per 1,000 tokens/i.test(s)) {
      const t = s.replace(/per 1,000 tokens/gi, 'per');
      if (!understood(t, ['whole', 'billed', 'both', 'tokens'])) return null;
      tokens[withVideo ? 'own' : 'plain'] = rate(t, want);
      continue;
    }
    if (!understood(s)) return null;
    if (
      /\bplus \$|\bplus (about|roughly) \$/i.test(s) &&
      !/per second of input video(?: processed)?,? plus (?:\w+ )?\$[\d.]+ per second of (?:output video|video generated|generated video)/i.test(
        s,
      )
    )
      return null; // two prices for the same second?
    if (!s.includes('$')) return null;
    if (!/\bsecond\b/i.test(s)) return null;
    (withVideo ? own : plain).push(s);
  }
  if (tokens.formula) {
    const [w, h] = { '480p': [864, 480], '720p': [1280, 720], '1080p': [1920, 1080], '4k': [3840, 2160] }[want] ?? [],
      each = video ? tokens.own : tokens.plain;
    return w && each ? +(((w * h * (seconds + video) * 24) / 1024 / 1000) * each * 1.02 + extra).toFixed(4) : null;
  }
  if (tokens.own || tokens.plain) return null;
  const split = own.length || plain.some((s) => /^without/i.test(s)),
    use = split ? (video ? own : plain) : plain,
    rates = use.map((s) => rate(s, want));
  if (!rates.length || rates.some((r) => !r)) return null;
  const each = Math.max(...rates);
  return each < 0.01 ? null : +(each * all + extra).toFixed(4); // a film for less than a cent a second is a misunderstanding
}

/** Dollars for one picture, or null */
export function perPicture(price, fields = {}) {
  const list = sentences(price ?? '');
  if (!list || several(fields, { num_images: 1 })) return null;
  const s = list.filter((x) => !KNOWN.some((k) => k.test(x))),
    sums = [...(s[0] ?? '').matchAll(MONEY)];
  return s.length === 1 &&
    sums.length === 1 &&
    sums[0][1] &&
    /per (generated )?image|each image/i.test(s[0]) &&
    understood(s[0], ['image', 'images'])
    ? +sums[0][1]
    : null;
}
