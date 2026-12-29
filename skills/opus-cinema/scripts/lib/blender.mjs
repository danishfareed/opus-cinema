// The film camera: Blender, kept in our own folder, driven without a window. Nothing on the user's system changes.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { HOME, Hint } from './home.mjs';

export const VERSION = '5.2.6';
const BUILDS = {
  'darwin-arm64': ['macos-arm64.dmg', '443a85db32d012141f7420a656f6eea6199a93e29fa32d306de087bb4b48abde'],
  'linux-x64': ['linux-x64.tar.xz', 'cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e'],
  'win32-x64': ['windows-x64.zip', '005457c5228eb777adadc3587a8d8eef864cac730b92001f6cffd1918c1f033e'],
  'win32-arm64': ['windows-arm64.zip', '8f53dbbbbae93344e283a7e8e083cdcb25f17fead12dd4517810db0ea6de4c11'],
};
const home = () => path.join(HOME, `blender-${VERSION}`),
  binary = {
    darwin: ['Blender.app', 'Contents', 'MacOS', 'Blender'],
    linux: ['blender'],
    win32: ['blender.exe'],
  }[process.platform] ?? ['blender'];

/** Where Blender is, or null. OPUS_CINEMA_BLENDER points to one that is already installed. */
export function blenderPath() {
  if (process.env.OPUS_CINEMA_BLENDER) return process.env.OPUS_CINEMA_BLENDER;
  const f = path.join(home(), ...binary);
  return fs.existsSync(f) ? f : null;
}
export const needBlender = () => {
  const f = blenderPath();
  if (!f) throw new Hint('The film camera is not installed. Run: oc setup --camera  (about 350 MB to download)');
  return f;
};

/** Download the official build, compare it with the published checksum, unpack it. */
export async function installBlender(log = () => {}) {
  if (blenderPath()) return false;
  const build = BUILDS[`${process.platform}-${process.arch}`];
  if (!build)
    throw new Hint(
      `Blender ${VERSION} has no build for ${process.platform} ${process.arch}. If you have Blender 5 already, set OPUS_CINEMA_BLENDER to its program file`,
    );
  fs.mkdirSync(HOME, { recursive: true });
  const [name, sum] = build,
    file = `blender-${VERSION}-${name}`,
    url = `https://download.blender.org/release/Blender${VERSION.replace(/\.\d+$/, '')}/${file}`,
    work = fs.mkdtempSync(path.join(HOME, 'blender-new-')),
    archive = path.join(work, file),
    fresh = path.join(work, 'app');
  try {
    log(`downloading ${file} from blender.org`);
    const r = await fetch(url);
    if (!r.ok) throw new Hint(`blender.org answered ${r.status} for ${url}`);
    const hash = createHash('sha256'),
      total = +r.headers.get('content-length');
    let got = 0,
      said = 0;
    await pipeline(
      Readable.fromWeb(r.body),
      async function* (source) {
        for await (const b of source) {
          hash.update(b);
          got += b.length;
          if (total && got / total >= said + 0.25) log(`  ${Math.round((said += 0.25) * 100)}%`);
          yield b;
        }
      },
      fs.createWriteStream(archive),
    );
    if (hash.digest('hex') !== sum) throw new Hint(`${file} arrived damaged (wrong checksum). Run the setup again`);
    fs.mkdirSync(fresh);
    if (process.platform === 'darwin') {
      const disk = path.join(work, 'disk');
      fs.mkdirSync(disk);
      execFileSync('hdiutil', ['attach', '-nobrowse', '-readonly', '-quiet', '-mountpoint', disk, archive]);
      try {
        execFileSync('cp', ['-R', path.join(disk, 'Blender.app'), fresh]);
      } finally {
        const off = (...how) => execFileSync('hdiutil', ['detach', '-quiet', ...how, disk]);
        try {
          off();
        } catch {
          off('-force'); // Spotlight likes to hold on to new disks
        }
      }
    } else {
      // Windows has a tar that reads zip. Git Bash puts another one in front of it that doesn't
      const tar =
        process.platform === 'win32'
          ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
          : 'tar';
      execFileSync(tar, ['-xf', archive, '-C', fresh, '--strip-components=1']);
    }
    fs.renameSync(fresh, home());
    return true;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/**
 * Run one of our Python files inside Blender. Scripts inside downloaded files stay switched off (-Y), and so do the
 * user's own add-ons and settings (--factory-startup). `line` gets every line it prints.
 */
export function blender(script, args, { line = () => {} } = {}) {
  return new Promise((ok, no) => {
    const c = spawn(
        needBlender(),
        ['-b', '--factory-startup', '-Y', '--python-exit-code', '3', '--python', script, '--', ...args],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      ),
      tail = [];
    let rest = '';
    const read = (d) => {
      const L = (rest + d).split(/\r?\n/);
      rest = L.pop();
      for (const l of L) {
        if (l.trim()) tail.push(l);
        if (tail.length > 40) tail.shift();
        line(l);
      }
    };
    c.stdout.on('data', read);
    c.stderr.on('data', read);
    c.on('error', no);
    c.on('close', (code, signal) => {
      if (code === 0) return ok();
      const from = tail.findLastIndex((l) => /^Traceback/.test(l)),
        what = code === null ? `Blender crashed (${signal})` : 'The set could not be filmed'; // a crash has no exit code
      no(new Hint(`${what}:\n${tail.slice(Math.max(0, from)).join('\n')}`));
    });
  });
}
