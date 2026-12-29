// Speech without a speech model. Loudness says where a voice is heard, the user's text says what it says, and the
// pauses fix the two to each other. Exact at every pause, estimated by word length in between.

/** Where somebody speaks: [{ s, e }] in seconds. Silences shorter than `pause` belong to the sentence. */
export function spoken(x, rate = 16000, { pause = 0.2, shortest = 0.09 } = {}) {
  const H = rate / 100,
    n = Math.floor(x.length / H),
    lev = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < H; j++) s += x[i * H + j] ** 2;
    lev[i] = 10 * Math.log10(s / H + 1e-9);
  }
  const sorted = [...lev].sort((a, b) => a - b),
    loud = sorted[Math.floor(n * 0.9)] ?? -90,
    floor = Math.max(loud - 50, sorted[Math.floor(n * 0.05)] ?? -90);
  if (loud < -60) return []; // nothing there
  if (!(loud - floor > 14)) return [{ s: 0, e: +(x.length / rate).toFixed(3) }]; // music or noise all the way through: no silence to measure against
  const line = floor + (loud - floor) * 0.3,
    out = [];
  for (let i = 0; i < n; i++) {
    if (lev[i] < line) continue;
    const last = out.at(-1);
    if (last && i - last[1] < pause * 100) last[1] = i + 1;
    else out.push([i, i + 1]);
  }
  return out
    .filter(([a, b]) => b - a >= shortest * 100) // a click is not a word
    .map(([a, b]) => ({ s: Math.max(0, a / 100 - 0.03), e: Math.min(x.length / rate, b / 100 + 0.03) }))
    .map(({ s, e }) => ({ s: +s.toFixed(3), e: +e.toFixed(3) }));
}

const weight = (w) => {
  const digits = (w.match(/\p{N}/gu) ?? []).length; // "1984" is said much longer than it is written
  return w.replace(/[^\p{L}\p{N}]/gu, '').length + digits * 2.5 + 1.5;
};
/** Words spread over one stretch of speech, long words longer */
const spread = (words, s, e) => {
  const all = words.reduce((a, w) => a + weight(w.w), 0);
  let t = s;
  return words.map((w) => {
    const from = t;
    t += ((e - s) * weight(w.w)) / all;
    return { ...w, s: +from.toFixed(3), e: +t.toFixed(3) };
  });
};

/** A script as words. One line is one breath; `# ` lines are notes; *stars* mark stress and are not shown. */
export const wordsOf = (text) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !/^\[[\d.]+s?\]$/.test(l))
    .flatMap((l, line) => {
      const w = l.replace(/[*_]/g, '').split(/\s+/);
      return w.map((x, i) => ({ w: x, line, stop: i === w.length - 1 ? 2 : /[.!?…,;:—]["'”’)]?$/.test(x) ? 1 : 0 }));
    });

/** The user's text laid over the speech: which words belong to which stretch, so that breaks in the text meet the pauses. */
export function time(text, spans) {
  const words = wordsOf(text),
    N = words.length;
  if (!N || !spans.length) return [];
  let S = spans.map((x) => ({ ...x }));
  while (S.length > N) {
    // more stretches than words: join the two that are closest together
    let k = 1;
    for (let i = 2; i < S.length; i++) if (S[i].s - S[i - 1].e < S[k].s - S[k - 1].e) k = i;
    S[k - 1].e = S[k].e;
    S.splice(k, 1);
  }
  const K = S.length,
    sum = [0];
  for (const w of words) sum.push(sum.at(-1) + weight(w.w));
  const long = S.reduce((a, x) => a + x.e - x.s, 0),
    pace = long / sum[N];
  // best[k][i]: the first k stretches carry the first i words. Only cuts near the expected place are tried
  let best = new Map([[0, 0]]),
    done = 0;
  const from = [];
  for (let k = 1; k <= K; k++) {
    const len = S[k - 1].e - S[k - 1].s,
      next = new Map(),
      back = new Map();
    done += len;
    // two guesses of where this stretch ends: by the clock of the whole recording, and going on from the best way so far.
    // In a long talk they drift apart, because nobody speaks at one speed
    const so = [...best].reduce((a, b) => (b[1] < a[1] ? b : a))[0],
      ends = [
        sum.findIndex((v) => v * pace >= done - 1e-9),
        sum.findIndex((v) => (v - sum[so]) * pace >= len - 1e-9),
      ].map((i) => (i < 0 ? N : i)),
      lo = k === K ? N : Math.max(k, Math.min(N - (K - k), Math.min(...ends) - 40)),
      hi = k === K ? N : Math.min(N - (K - k), Math.max(lo, Math.max(...ends) + 40));
    for (let i = lo; i <= hi; i++) {
      const cut = i === N ? 0 : [0.9, 0.12, 0][words[i - 1].stop]; // breathing in the middle of a phrase is rare
      for (const [j, c] of best) {
        if (j >= i) continue;
        const off = (sum[i] - sum[j]) * pace - len,
          v = c + (off * off) / (len + 0.35) + cut;
        if (v < (next.get(i) ?? Infinity)) {
          next.set(i, v);
          back.set(i, j);
        }
      }
    }
    best = next;
    from.push(back);
  }
  const out = [];
  for (let k = K, i = N; k > 0; k--) {
    const j = from[k - 1].get(i);
    out.unshift(...spread(words.slice(j, i), S[k - 1].s, S[k - 1].e));
    i = j;
  }
  return out.map(({ w, s, e, line }) => ({ w, s, e, line }));
}

const clock = (t) =>
  t
    .replace(',', '.')
    .split(':')
    .reduce((a, v) => a * 60 + +v, 0);
/** Subtitles the user already has (.srt or .vtt, from YouTube, a phone, a meeting): their times are kept. */
export function subtitles(text) {
  const out = [];
  let last = '',
    line = 0;
  for (const block of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const L = block.split('\n'),
      i = L.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = L[i].split('-->').map((x) => clock(x.trim().split(/\s/)[0])),
      said = L.slice(i + 1)
        .map((l) => l.replace(/<[^>]*>/g, '').trim())
        .filter((l) => l && l !== last); // YouTube repeats the line before
    if (!said.length || !(b > a)) continue;
    last = said.at(-1);
    out.push(
      ...spread(
        said
          .join(' ')
          .split(/\s+/)
          .map((w) => ({ w })),
        a,
        b,
      ).map((w) => ({ ...w, line })),
    );
    line++;
  }
  return out;
}
