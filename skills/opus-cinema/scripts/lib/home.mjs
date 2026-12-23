// Where the toolchain lives, and how the scripts find it. One shared install, so film folders stay small.
import { createRequire } from 'node:module';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const HOME =
  process.env.OPUS_CINEMA_HOME ||
  (process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA || os.homedir(), 'opus-cinema')
    : path.join(os.homedir(), '.cache', 'opus-cinema'));
export const VOICE = path.join(HOME, 'voice');
export const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CORE = {
  three: '0.188.0',
  'playwright-core': '1.66.1',
  'ffmpeg-static': '5.3.0',
  '@ffprobe-installer/ffprobe': '2.1.2',
  'three-gpu-pathtracer': '0.0.28',
  'three-mesh-bvh': '0.10.1',
};
export const SPEECH = { 'kokoro-js': '1.2.1', '@huggingface/transformers': '3.8.1' };
const run = promisify(execFile);

export class Hint extends Error {} // an error whose message already tells the reader what to do
export const has = (pkg, base = HOME) => fs.existsSync(path.join(base, 'node_modules', pkg, 'package.json'));
export const need = (pkg, base = HOME) => {
  if (!has(pkg, base))
    throw new Hint(
      `${pkg} is not installed. Run: node "${path.join(SKILL, 'scripts', 'oc.mjs')}" setup${base === VOICE ? ' --voice' : ''}`,
    );
  return createRequire(path.join(base, 'package.json'))(pkg);
};
export const needPath = (pkg, base = VOICE) => {
  if (!has(pkg, base)) throw new Hint(`Voice tools are not installed. Run: oc setup --voice`);
  return pathToFileURL(createRequire(path.join(base, 'package.json')).resolve(pkg)).href;
};

export async function install(pkgs, base) {
  fs.mkdirSync(base, { recursive: true });
  const f = path.join(base, 'package.json');
  if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify({ name: 'opus-cinema-toolchain', private: true }, null, 2));
  const list = Object.entries(pkgs)
    .filter(([p, v]) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(base, 'node_modules', p, 'package.json'))).version !== v;
      } catch {
        return true;
      }
    })
    .map(([p, v]) => `${p}@${v}`);
  if (!list.length) return [];
  await new Promise((ok, no) => {
    const c = spawn('npm', ['install', '--no-audit', '--no-fund', '--save-exact', ...list], {
      cwd: base,
      stdio: ['ignore', 'inherit', 'inherit'],
      shell: process.platform === 'win32',
    });
    c.on('error', no);
    c.on('exit', (k) => (k ? no(new Hint('npm install failed; see the output above')) : ok()));
  });
  return list;
}

/** ffmpeg arrives through an install script, and npm 12 (or `ignore-scripts`) doesn't run those. Do that step ourselves when it's missing. */
export function mend() {
  if (!process.env.OPUS_CINEMA_FFMPEG && !fs.existsSync(ffmpegPath()))
    execFileSync(process.execPath, ['install.js'], {
      cwd: path.join(HOME, 'node_modules', 'ffmpeg-static'),
      stdio: 'inherit',
    });
  if (!process.env.OPUS_CINEMA_FFPROBE && process.platform !== 'win32') fs.chmodSync(ffprobePath(), 0o755);
}
export const ffmpegPath = () => process.env.OPUS_CINEMA_FFMPEG || need('ffmpeg-static');
export const ffprobePath = () => process.env.OPUS_CINEMA_FFPROBE || need('@ffprobe-installer/ffprobe').path;
/** Run ffmpeg; resolves with { stdout, stderr }. Input can be a Buffer. */
export function ff(args, { input = null, quiet = true } = {}) {
  return new Promise((ok, no) => {
    const c = spawn(
        ffmpegPath(),
        ['-hide_banner', '-nostdin', ...(quiet ? ['-loglevel', 'error'] : []), ...args].filter(
          (a) => !(input && a === '-nostdin'),
        ),
        { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] },
      ),
      out = [],
      err = [];
    c.stdout.on('data', (d) => out.push(d));
    c.stderr.on('data', (d) => err.push(d));
    c.on('error', no);
    c.on('close', (k) =>
      k
        ? no(new Error('ffmpeg: ' + Buffer.concat(err).toString().trim().split('\n').slice(-6).join('\n')))
        : ok({ stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString() }),
    );
    if (input) {
      c.stdin.on('error', () => {});
      c.stdin.end(input);
    }
  });
}
export async function probe(file) {
  if (!fs.existsSync(file)) throw new Hint(`No such file: ${file}`);
  const { stdout } = await run(ffprobePath(), ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {
    maxBuffer: 1e8,
  });
  const j = JSON.parse(stdout),
    v = j.streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic !== 1),
    a = j.streams.find((s) => s.codec_type === 'audio'),
    rate = (r) => {
      const [n, d] = (r || '0/1').split('/').map(Number);
      return d ? n / d : 0;
    };
  const rot =
    Math.abs(+(v?.side_data_list?.find((s) => 'rotation' in s)?.rotation ?? v?.tags?.rotate ?? 0)) % 180 === 90;
  return {
    duration: +(j.format.duration ?? v?.duration ?? 0),
    size: +j.format.size,
    video: v && {
      width: rot ? v.height : v.width,
      height: rot ? v.width : v.height,
      fps: rate(v.avg_frame_rate) || rate(v.r_frame_rate),
      codec: v.codec_name,
      pix: v.pix_fmt,
      space: v.color_space,
      transfer: v.color_transfer,
      frames: +v.nb_frames || null,
    },
    audio: a && { codec: a.codec_name, rate: +a.sample_rate, channels: a.channels },
  };
}
/**
 * The end of a -vf chain that turns video into pictures with the same colours. Two things go wrong without it: a JPEG
 * is always read with the BT.601 formula, though HD video is written with BT.709, and a PNG carries the video's
 * gamma along, which makes a browser show it darker.
 */
export const still = (v, size, kind) => {
  const hdr = /smpte2084|arib-std-b67/.test(v.transfer ?? ''), // keeps its tags, so that the browser can tone it down
    known = v.space && v.space !== 'unknown',
    from = known ? 'auto' : Math.max(v.width, v.height) >= 1280 ? 'bt709' : 'bt601', // what players assume
    rgb = `scale=${size}:in_color_matrix=${from}:flags=lanczos+accurate_rnd+full_chroma_int,format=rgb24`;
  return kind === 'jpg'
    ? `${rgb},scale=out_color_matrix=bt601:out_range=pc:flags=accurate_rnd,format=yuvj420p`
    : `${rgb}${hdr ? '' : ',setparams=color_primaries=bt709:color_trc=iec61966-2-1'}`;
};
/** Decode any media to stereo Float32 at 48 kHz */
export async function pcm(file, { rate = 48000, mono = false } = {}) {
  const { stdout } = await ff(['-i', file, '-vn', '-ac', mono ? '1' : '2', '-ar', String(rate), '-f', 'f32le', '-']);
  const f = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length >> 2) * 4));
  if (mono) return f;
  const n = f.length >> 1,
    L = new Float32Array(n),
    R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = f[i * 2];
    R[i] = f[i * 2 + 1];
  }
  return [L, R];
}
/** Integrated loudness, range and true peak (EBU R128) */
export async function loudness(file) {
  const { stderr } = await ff(['-i', file, '-vn', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], {
    quiet: false,
  });
  const g = (re) => +(re.exec(stderr.slice(stderr.lastIndexOf('Summary')))?.[1] ?? NaN);
  return { lufs: g(/I:\s+(-?[\d.]+|-inf) LUFS/), range: g(/LRA:\s+([\d.]+) LU/), peak: g(/Peak:\s+(-?[\d.]+) dBFS/) };
}
