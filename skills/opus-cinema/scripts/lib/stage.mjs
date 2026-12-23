// Opens a film in a real browser and photographs it at exact moments.
import http from 'node:http';
import { pipeline } from 'node:stream';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { HOME, SKILL, need, Hint } from './home.mjs';

const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp4: 'video/mp4',
  webm: 'video/webm',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  hdr: 'application/octet-stream',
  glb: 'model/gltf-binary',
};
export const IMPORTS = {
  opus: '/@opus/film.js',
  'opus/': '/@opus/',
  three: '/@nm/three/build/three.module.js',
  'three/addons/': '/@nm/three/examples/jsm/',
  'three/examples/jsm/': '/@nm/three/examples/jsm/',
  'three-mesh-bvh': '/@nm/three-mesh-bvh/build/index.module.js',
  'three-gpu-pathtracer': '/@nm/three-gpu-pathtracer/build/index.module.js',
};

export function serve(root, port = 0) {
  root = fs.realpathSync(root);
  const inside = (base, p) => {
    const f = path.resolve(base, '.' + path.posix.normalize('/' + p));
    return f === base || f.startsWith(base + path.sep) ? f : null;
  };
  const send = (f, r, part) => pipeline(fs.createReadStream(f, part), r, () => {}); // one unreadable file must not end the render
  const srv = http.createServer((q, r) => {
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(q.headers.host ?? '')) {
      r.writeHead(403).end(); // another website must not be able to read the film through this server
      return;
    }
    let u;
    try {
      u = decodeURIComponent(q.url.split('?')[0]);
    } catch {
      r.writeHead(400).end();
      return;
    }
    const f = u.startsWith('/@opus/')
      ? inside(path.join(SKILL, 'engine'), u.slice(7))
      : u.startsWith('/@nm/')
        ? inside(path.join(HOME, 'node_modules'), u.slice(5))
        : inside(root, u === '/' ? 'film.html' : u);
    if (u === '/favicon.ico') {
      r.writeHead(204).end();
      return;
    }
    let st;
    try {
      st = f && fs.statSync(f);
    } catch {}
    if (!st?.isFile()) {
      r.writeHead(404).end('not found');
      return;
    }
    const type = TYPES[path.extname(f).slice(1).toLowerCase()] ?? 'application/octet-stream',
      head = { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    if (type === 'text/html') {
      let h;
      try {
        h = fs.readFileSync(f, 'utf8');
      } catch {
        r.writeHead(403).end();
        return;
      }
      if (!/type=["']?importmap/.test(h)) {
        const tag = `<script type="importmap">${JSON.stringify({ imports: IMPORTS })}</script>`;
        h = /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, (m) => m + tag) : tag + h;
      }
      r.writeHead(200, head).end(h);
      return;
    }
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? '');
    if (m && (m[1] || m[2])) {
      const s = m[1] ? +m[1] : Math.max(0, st.size - +m[2]),
        e = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      if (s > e) {
        r.writeHead(416).end();
        return;
      }
      r.writeHead(206, { ...head, 'content-range': `bytes ${s}-${e}/${st.size}`, 'content-length': e - s + 1 });
      send(f, r, { start: s, end: e });
      return;
    }
    r.writeHead(200, { ...head, 'content-length': st.size });
    send(f, r);
  });
  return new Promise((ok, no) => {
    srv.on('error', no);
    srv.listen(port, '127.0.0.1', () =>
      ok({
        url: `http://127.0.0.1:${srv.address().port}`,
        close: () => {
          srv.closeAllConnections?.();
          srv.close();
        },
      }),
    );
  });
}

export async function launch() {
  const { chromium } = need('playwright-core');
  const args = [
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    '--disable-lcd-text',
    '--font-render-hinting=none',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--disable-gpu-watchdog',
    '--disable-domain-blocking-for-3d-apis',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--autoplay-policy=no-user-gesture-required',
    ...(process.platform === 'darwin'
      ? ['--use-angle=metal']
      : process.platform === 'win32'
        ? ['--use-angle=d3d11']
        : []),
  ];
  const tries = process.env.OPUS_CINEMA_CHROME
      ? [{ executablePath: process.env.OPUS_CINEMA_CHROME }]
      : [{ channel: 'chrome' }, {}, { channel: 'msedge' }],
    errs = [];
  for (const o of tries)
    try {
      return await chromium.launch({ ...o, headless: true, args });
    } catch (e) {
      errs.push(
        /missing dependencies/i.test(e.message)
          ? `Chromium needs some system libraries. Run: sudo "${process.execPath}" "${path.join(HOME, 'node_modules/playwright-core/cli.js')}" install-deps chromium`
          : e.message.trim().split('\n')[0],
      );
    }
  throw new Hint(`No browser found. Run: oc setup\n  ${errs.join('\n  ')}`);
}

const BOOT = (o) => {
  // runs before the film: marks the render, and makes stray randomness repeat for the same frame
  // A canvas whose graphics context is lost shows black. Remember every context the film makes, so that such a frame is drawn again.
  window.__ocGone = () => !!window.__ocLost || window.__ocGL.some((g) => g.isContextLost()); // has the graphics card dropped this film?
  const made = (window.__ocGL = []),
    get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const c = get.apply(this, a);
    if (c?.isContextLost && !made.includes(c)) made.push(c);
    return c;
  };
  window.__OC_RENDER__ = o;
  let s = 1;
  window.__ocSeed = (t) => {
    s = (Math.round(t * 1e4) * 2654435761 + 12345) >>> 0;
  };
  window.__ocRandom = 0;
  Math.random = () => {
    window.__ocRandom++;
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Which decoder ffmpeg needs for a captured frame. */
export const codecOf = (b) => (b[0] === 0xff ? 'mjpeg' : 'png');

/** Open a film folder. fast = JPEG frames: half the time, for drafts and measurements. Returns { meta, frame(t) → PNG buffer, eval, close, errors } using `tabs` parallel pages. */
export async function openFilm(
  dir,
  { scale = 1, samples = 1, tabs = 1, alpha = false, still = false, fast = false } = {},
) {
  dir = path.resolve(dir);
  if (/\.html$/.test(dir)) dir = path.dirname(dir);
  if (/\.(mp4|mov|m4v|webm|mkv|gif)$/i.test(dir) && !fs.existsSync(dir))
    throw new Hint(`No such video: ${dir}. Make it first: oc render <film>, or oc render <film> --draft`);
  if (!fs.existsSync(path.join(dir, 'film.html')))
    throw new Hint(`No film.html in ${dir}. Start one with: oc new <folder>`);
  const srv = await serve(dir),
    errors = [],
    pages = [],
    browsers = [];
  const close = async () => {
    await Promise.all(browsers.map((b) => b.close().catch(() => {})));
    srv.close();
  };
  const up = async (p, first = 0) => {
    // a busy graphics card refuses new pages for a while; a broken film fails for another reason, at once
    for (let wait = Math.max(1500, first); ; wait *= 2) {
      p.bad.length = 0;
      const e = await p.boot().then(
        () => null,
        (x) => x,
      );
      if (!e) return;
      if (wait > 20000 || !/WebGL|context/i.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, wait));
    }
  };
  /** A film with a broken shader is not a film: say so, with the lines that matter. */
  const broken = (p) => {
    const glsl = p.bad.find((m) => /Shader Error/.test(m));
    if (glsl)
      throw new Hint(
        `A shader does not compile:\n  ${glsl
          .split('\n')
          .filter((l) => /ERROR:|^\s*>/.test(l))
          .slice(0, 8)
          .join('\n  ')}`,
      );
  };
  const open = async (b, vp) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: Math.max(1, scale) }),
      p = await ctx.newPage(),
      bad = [];
    p.on('pageerror', (e) => bad.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') bad.push(m.text());
    });
    p.on('response', (r) => {
      if (r.status() === 404) bad.push('404 ' + r.url().replace(srv.url, ''));
    });
    p.bad = bad;
    await p.addInitScript(BOOT, { samples, scale, still });
    p.boot = async () => {
      await p.goto(srv.url + '/film.html', { waitUntil: 'load', timeout: 120000 });
      const ok = await p
        .waitForFunction(() => window.film?.ready, null, { timeout: 120000 })
        .then(
          () => true,
          () => false,
        );
      if (!ok)
        throw new Hint(
          `The film never became ready.\n  ${bad.slice(0, 6).join('\n  ') || 'film({...}) was not called'}`,
        );
      await p
        .evaluate(() => window.film.ready)
        .catch((e) => {
          throw new Hint(
            `The film failed while loading: ${e.message.split('\n')[0]}\n  ${bad.slice(0, 5).join('\n  ')}`,
          );
        });
      if (scale < 1) await p.addStyleTag({ content: `#film{transform:scale(${scale})}` }); // browsers ignore a pixel ratio below 1, so small frames shrink the page itself
      if (alpha) await p.addStyleTag({ content: 'html,body,#film{background:transparent!important}' });
    };
    await up(p);
    const cdp = await ctx.newCDPSession(p);
    if (alpha) await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    p.cdp = cdp;
    errors.push(...bad);
    return p;
  };
  try {
    browsers.push(await launch());
    const first = await open(browsers[0], { width: 1080, height: 1920 });
    const meta = await first.evaluate(() => {
      const { width, height, fps, duration, shots, cues, safe, samples, shutter, look, audio, weight, aspect } =
        window.film;
      return { width, height, fps, duration, shots, cues, safe, samples, shutter, look, audio, weight, aspect };
    });
    const vp = {
      width: Math.round(meta.width * Math.min(1, scale)),
      height: Math.round(meta.height * Math.min(1, scale)),
    };
    await first.setViewportSize(vp);
    pages.push(first);
    meta.frames = Math.round(meta.duration * meta.fps);
    meta.dir = dir;
    const n = Math.max(1, meta.weight === 'heavy' ? Math.min(tabs, 2) : tabs);
    await Promise.all(
      [...Array(n - 1)].map(async () => {
        const b = await launch();
        browsers.push(b);
        const p = await open(b, vp);
        pages.push(p);
      }),
    );
    const clip = scale < 1 ? { clip: { x: 0, y: 0, ...vp, scale: 1 } } : {}; // Chrome never makes a page narrower than 500px, so say how much of it is the film
    const photograph = (p) =>
      p.cdp.send(
        'Page.captureScreenshot',
        fast
          ? { format: 'jpeg', quality: 90, captureBeyondViewport: false, ...clip }
          : { format: 'png', optimizeForSpeed: !still, captureBeyondViewport: false, ...clip },
      );
    const within = (promise, ms) => {
      let timer;
      const late = new Promise(
        (_, no) => (timer = setTimeout(() => no(new Error('GPU_LOST: no picture came back')), ms)),
      );
      return Promise.race([promise, late]).finally(() => clearTimeout(timer));
    };
    /** Draw time t, photograph it, and make sure the graphics card was still there afterwards. */
    const attempt = async (p, t, go) => {
      await p.evaluate(
        async ([T, go]) => {
          window.__ocTry = go;
          window.__ocSeed(T);
          await window.film.seek(T);
          if (window.__ocGone()) throw new Error('GPU_LOST');
        },
        [t, go],
      );
      const picture = await within(photograph(p), 45000).catch(async () => {
        await new Promise((r) => setTimeout(r, 1200)); // an overloaded machine can miss one
        return within(photograph(p), 45000);
      });
      if (
        await within(
          p.evaluate(() => window.__ocGone()),
          10000,
        )
      )
        throw new Error('GPU_LOST');
      return Buffer.from(picture.data, 'base64');
    };
    const shoot = async (p, t) => {
      for (let go = 1; ; go++) {
        let error;
        try {
          const png = await attempt(p, t, go);
          broken(p);
          return png;
        } catch (e) {
          error = e;
        }
        broken(p);
        if (!/GPU_LOST|premultipliedAlpha|context lost/i.test(error.message))
          throw error instanceof Hint
            ? error
            : new Hint(`Frame at ${t.toFixed(3)}s failed: ${error.message.split('\n').slice(0, 3).join(' ')}`);
        if (go > 5)
          throw new Hint(
            `The graphics card kept dropping the film at ${t.toFixed(2)}s (overloaded or out of memory). Close heavy programs, or use --tabs 1 or a smaller --scale.`,
          );
        await new Promise((r) => setTimeout(r, 1500 * go));
        await up(p, 1500 * go);
      }
    };
    return { meta, pages, errors, url: srv.url, close, frame: (t) => shoot(first, t), shoot };
  } catch (e) {
    await close();
    throw e;
  }
}
/** Parallel browser tabs: half the cores, less when the machine is already busy or short of memory. */
export const defaultTabs = () => {
  if (+process.env.OC_TABS) return +process.env.OC_TABS;
  const cores = os.cpus().length,
    idle = Math.max(cores * 0.25, cores - os.loadavg()[0]);
  return Math.max(1, Math.min(6, Math.floor(cores / 2), Math.ceil(idle / 2), Math.floor(os.totalmem() / 2.5e9)));
};
