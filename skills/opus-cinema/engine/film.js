// The film contract. A film is a pure function of time: seek(T) must draw the same frame every time,
// in any order, because the renderer asks several browser tabs for frames out of sequence.
import { clamp, layout } from './motion.js';
export * from './motion.js';

export const SIZES = {
  '9:16': [1080, 1920],
  '16:9': [1920, 1080],
  '1:1': [1080, 1080],
  '4:5': [1080, 1350],
  '2.39:1': [1920, 804],
};

// Working margins (px on a 1080-wide vertical canvas) that clear the buttons, captions and tab bars of
// TikTok, Reels and Shorts together. They are deliberately conservative, not an official spec.
export const SAFE = {
  '9:16': { top: 220, right: 140, bottom: 420, left: 72 },
  '4:5': { top: 90, right: 72, bottom: 110, left: 72 },
  '1:1': { top: 72, right: 72, bottom: 72, left: 72 },
  '16:9': { top: 72, right: 110, bottom: 84, left: 110 },
  '2.39:1': { top: 48, right: 110, bottom: 48, left: 110 },
};

/** Engine modules that own a canvas register here: begin() runs before the shots draw, end() after (and may wait for the graphics card). */
export const hooks = [];

const nearest = (w, h) =>
  Object.entries(SIZES).sort((a, b) => Math.abs(a[1][0] / a[1][1] - w / h) - Math.abs(b[1][0] / b[1][1] - w / h))[0][0];

/**
 * film({ size, fps, shots, look, samples, shutter, cues, audio, frame, ready })
 *  shots:   [{ id, dur, overlap?, at?, draw({ t, p, T, dur, shot }) }]  and an optional <section data-shot="id">
 *  frame:   called on every seek after the shots, for overlays that live across cuts (captions, progress)
 *  look:    a grade name or recipe, applied at encode time (see references/color.md)
 *  samples: whole-page motion-blur samples per frame. Leave at 1 when the 3D/GLSL stage does its own.
 */
export function film(spec) {
  const [width, height] = Array.isArray(spec.size) ? spec.size : SIZES[spec.size ?? '9:16'];
  const fps = spec.fps ?? 30;
  const shots = layout(spec.shots ?? [{ id: 'film', dur: spec.duration }]);
  const duration = spec.duration ?? Math.max(...shots.map((s) => s.end));
  const aspect = nearest(width, height),
    k = Math.min(width, height) / 1080;
  const safe = Object.fromEntries(
    Object.entries({ ...SAFE[aspect], ...spec.safe }).map(([s, v]) => [s, Math.round(v * k)]),
  );

  const root =
    document.querySelector('#film') ??
    document.body.appendChild(Object.assign(document.createElement('main'), { id: 'film' }));
  const base = document.createElement('style');
  base.textContent = `
    :where(html,body){margin:0;background:#000;overflow:hidden}
    #film{position:absolute;left:0;top:0;width:${width}px;height:${height}px;overflow:hidden;transform-origin:0 0;
      --w:${width}px;--h:${height}px;--safe-top:${safe.top}px;--safe-right:${safe.right}px;--safe-bottom:${safe.bottom}px;--safe-left:${safe.left}px;
      -webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;font-kerning:normal}
    :where(#film>[data-shot]){position:absolute;inset:0;overflow:hidden}
    :where(#film .safe){position:absolute;top:var(--safe-top);right:var(--safe-right);bottom:var(--safe-bottom);left:var(--safe-left)}
    :where(#film canvas.stage){position:absolute;inset:0;width:100%;height:100%;display:block}
    :where(#film *){box-sizing:border-box}`;
  document.head.prepend(base);
  for (const s of shots)
    s.el = typeof s.el === 'string' ? root.querySelector(s.el) : (s.el ?? root.querySelector(`[data-shot="${s.id}"]`));

  const api = {
    width,
    height,
    fps,
    duration,
    safe,
    root,
    aspect,
    samples: spec.samples ?? 1,
    shutter: spec.shutter ?? 180,
    look: spec.look ?? null,
    audio: spec.audio ?? null,
    weight: spec.weight ?? 'light',
    shots: shots.map(({ id, start, end }) => ({ id, start, end })),
    cues: spec.cues ?? {},
    now: 0,
    async seek(T) {
      T = clamp(T, 0, duration);
      api.now = T;
      const live = shots.filter(
        (s) => T >= s.start - 1e-6 && (T < s.end - 1e-6 || (s.end >= duration - 1e-6 && T >= s.end - 1e-6)),
      );
      for (const s of shots) if (s.el) s.el.style.display = live.includes(s) ? '' : 'none';
      for (const h of hooks) h.begin?.(T);
      for (const s of live) await s.draw?.({ t: T - s.start, p: clamp((T - s.start) / s.dur), T, dur: s.dur, shot: s });
      await spec.frame?.({ T, live: live.map((s) => s.id) });
      for (const h of hooks) await h.end?.(T);
      for (const a of document.getAnimations()) {
        a.pause();
        a.currentTime = T * 1000;
      } // CSS/WAAPI obey film time too
      await Promise.all(
        [...root.querySelectorAll('img')].filter((i) => !i.complete).map((i) => i.decode().catch(() => {})),
      );
    },
  };
  api.ready = (async () => {
    await Promise.all(
      [...document.fonts].map((f) =>
        f.load().catch(() => {
          throw new Error(`Font failed to load: ${f.family} ${f.weight}`);
        }),
      ),
    );
    await document.fonts.ready;
    await spec.ready?.(api);
    await api.seek(0);
    return true;
  })();
  window.film = api;
  if (!window.__OC_RENDER__) api.ready.then(() => player(api));
  return api;
}

// Live preview when the page is opened by a person: space = play, arrows = one frame, shift+arrows = one shot.
function player(f) {
  const fit = () => {
    const k = Math.min(innerWidth / f.width, (innerHeight - 44) / f.height);
    f.root.style.transform = `translate(${(innerWidth - f.width * k) / 2}px,0) scale(${k})`;
  };
  addEventListener('resize', fit);
  fit();
  const bar = document.createElement('div');
  bar.style.cssText =
    'position:fixed;left:0;right:0;bottom:0;height:44px;background:#111;color:#ccc;font:12px ui-monospace,monospace;display:flex;align-items:center;gap:12px;padding:0 14px;z-index:9';
  bar.innerHTML =
    '<button style="all:unset;cursor:pointer;width:44px">play</button><input type=range min=0 step=any style="flex:1"><span style="width:190px;text-align:right"></span>';
  document.body.append(bar);
  const [btn, range, label] = bar.children;
  range.max = f.duration;
  const sound = f.audio ? Object.assign(new Audio(f.audio), { preload: 'auto' }) : null;
  let T = 0,
    playing = false,
    last = 0,
    busy = false;
  const show = async () => {
    if (busy) return;
    busy = true;
    await f.seek(T);
    busy = false;
    range.value = T;
    const s = f.shots.findLast((x) => T >= x.start);
    label.textContent = `${T.toFixed(2)} / ${f.duration.toFixed(2)}  ${s?.id ?? ''}`;
  };
  const toggle = () => {
    playing = !playing;
    btn.textContent = playing ? 'pause' : 'play';
    last = performance.now();
    if (sound) {
      sound.currentTime = T;
      playing ? sound.play().catch(() => {}) : sound.pause();
    }
    if (playing) tick();
  };
  const tick = async () => {
    if (!playing) return;
    const n = performance.now();
    T += (n - last) / 1000;
    last = n;
    if (T >= f.duration) {
      T = 0;
      if (sound) sound.currentTime = 0;
    }
    await show();
    requestAnimationFrame(tick);
  };
  btn.onclick = toggle;
  range.oninput = () => {
    T = +range.value;
    if (sound) sound.currentTime = T;
    show();
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      toggle();
    }
    const d = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    if (e.shiftKey) {
      const st = f.shots.map((s) => s.start);
      T = d > 0 ? (st.find((x) => x > T + 1e-3) ?? T) : (st.findLast((x) => x < T - 1e-3) ?? 0);
    } else T = clamp(T + d / f.fps, 0, f.duration);
    show();
  });
  show();
}
