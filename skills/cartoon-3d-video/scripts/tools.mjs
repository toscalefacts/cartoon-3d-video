// tools.mjs: finds ffmpeg and a Chromium-family browser on Windows, macOS and Linux
// (including cloud sandboxes such as Claude's code-execution environment), and drives
// the browser over the DevTools protocol through a pipe (no WebSocket, works on Node 18+).
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
const NM = path.join(HERE, 'node_modules');
export const DEPS = path.join(HERE, '.deps'); // optional extras installed by setup.mjs
const NM2 = path.join(DEPS, 'node_modules');
const exe = (p) => { try { return p && fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; } };
const runs = (cmd, a = ['-version']) => { try { return spawnSync(cmd, a, { stdio: 'ignore', timeout: 20000 }).status === 0; } catch { return false; } };

// ------------------------------------------------------------------ ffmpeg
let _ff;
export function ffmpegPath() {
  if (_ff) return _ff;
  const cands = [process.env.FFMPEG_PATH, 'ffmpeg'];
  // npm package "ffmpeg-static" (optional)
  for (const nm of [NM2, NM]) cands.push(path.join(nm, 'ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'));
  for (const c of cands) if (c && (c === 'ffmpeg' ? runs('ffmpeg') : exe(c) && runs(c))) return (_ff = c);
  // pip package "imageio-ffmpeg" (bundles a static ffmpeg)
  for (const py of ['python3', 'python']) {
    try {
      const p = execFileSync(py, ['-c', 'import imageio_ffmpeg as m; print(m.get_ffmpeg_exe())'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 }).trim();
      if (exe(p)) return (_ff = p);
    } catch { /* not installed */ }
  }
  throw new Error('ffmpeg not found. Run: node scripts/setup.mjs  (or install ffmpeg, or set FFMPEG_PATH)');
}

export function ff(args, opts = {}) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + String(r.stderr || '').slice(-2000));
  return r;
}

// media duration in seconds, read from ffmpeg's own header dump (no ffprobe needed)
export function duration(file) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const m = String(r.stderr).match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  if (!m) throw new Error('cannot read duration of ' + file);
  return +m[1] * 3600 + +m[2] * 60 + parseFloat(m[3]);
}

// stream summary for verification: { duration, video: {w,h}, audio: bool }
export function probe(file) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const s = String(r.stderr), v = s.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
  return { duration: duration(file), video: v ? { w: +v[1], h: +v[2] } : null, audio: /Audio:/.test(s) };
}

// ------------------------------------------------------------------ browser
function globFirst(dir, test, depth = 4) {
  if (!dir || !fs.existsSync(dir) || depth < 0) return null;
  let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
  for (const e of entries) { const p = path.join(dir, e.name); if (e.isFile() && test(e.name, p)) return p; }
  for (const e of entries) if (e.isDirectory()) { const r = globFirst(path.join(dir, e.name), test, depth - 1); if (r) return r; }
  return null;
}

export async function browserPath() {
  const env = { lib: null };
  const fixed = [process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    '/usr/bin/microsoft-edge', '/opt/google/chrome/chrome'];
  for (const p of fixed) if (exe(p)) return { path: p, env };
  // browsers downloaded by setup.mjs, Puppeteer or Playwright
  const names = new Set(['chrome', 'chrome.exe', 'chrome-headless-shell', 'chrome-headless-shell.exe', 'headless_shell', 'Chromium', 'Google Chrome for Testing']);
  const home = os.homedir();
  for (const root of [path.join(HERE, '.browser'), path.join(home, '.cache', 'puppeteer'), path.join(home, '.cache', 'ms-playwright'),
    path.join(home, 'Library', 'Caches', 'ms-playwright'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright')]) {
    const p = globFirst(root, (n) => names.has(n), 6);
    if (p) return { path: p, env };
  }
  // @sparticuz/chromium: a Linux x64 headless Chromium shipped inside an npm package
  const sp = [NM2, NM].map((nm) => path.join(nm, '@sparticuz', 'chromium')).find((d) => fs.existsSync(d));
  if (process.platform === 'linux' && sp) {
    const esm = (f) => pathToFileURL(path.join(sp, 'build', 'esm', f)).href;
    const mod = await import(esm('index.js'));
    const C = mod.default || mod;
    const p = await C.executablePath();
    // the package only unpacks its bundled system libraries (nss, nspr, ...) on Amazon Linux: do it here too
    const libDir = path.join(os.tmpdir(), 'al2023', 'lib');
    if (!fs.existsSync(libDir)) { const { inflate } = await import(esm('lambdafs.js')); await inflate(path.join(sp, 'bin', 'al2023.tar.br')); }
    const lib = [libDir].filter((d) => fs.existsSync(d)).join(':');
    return { path: p, env: { lib: lib || null }, sparticuz: true };
  }
  throw new Error('No Chrome/Chromium/Edge found. Run: node scripts/setup.mjs  (or set CHROME_PATH)');
}

// Launch the browser and talk CDP over --remote-debugging-pipe (fd 3 = in, fd 4 = out).
export async function launchBrowser({ gpu = true } = {}) {
  const b = await browserPath();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c3dv-chrome-'));
  const linux = process.platform === 'linux';
  const flags = ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio', '--hide-scrollbars', '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--font-render-hinting=none',
    ...(linux ? ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote'] : []),
    ...(gpu ? [] : ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader']), 'about:blank'];
  if (b.sparticuz) flags.splice(flags.indexOf('--headless=new'), 1, '--headless=shell', '--single-process');
  const env = { ...process.env };
  if (b.env.lib) env.LD_LIBRARY_PATH = [b.env.lib, env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  const proc = spawn(b.path, flags, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], env });
  let errBuf = ''; proc.stderr.on('data', (d) => { errBuf = (errBuf + d).slice(-4000); });
  const input = proc.stdio[3], output = proc.stdio[4];
  let id = 0, chunks = []; const pending = new Map();
  output.on('data', (d) => {
    let start = 0;
    for (let i = 0; i < d.length; i++) if (d[i] === 0) {
      chunks.push(d.subarray(start, i)); start = i + 1;
      const m = JSON.parse(Buffer.concat(chunks).toString('utf8')); chunks = [];
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    }
    if (start < d.length) chunks.push(d.subarray(start));
  });
  let dead = null;
  proc.on('exit', (c) => { dead = new Error(`browser exited (${c})\n${errBuf.slice(-1500)}`); for (const p of pending.values()) p.rej(dead); pending.clear(); });
  input.on('error', () => {});
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    if (dead) return rej(dead);
    const i = ++id; pending.set(i, { res, rej });
    input.write(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  await Promise.race([send('Browser.getVersion'), new Promise((_, j) => setTimeout(() => j(new Error('browser did not start\n' + errBuf.slice(-1500))), 45000))]);
  const close = () => { try { proc.kill(); } catch {} setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }, 1500); };
  return { send, close, path: b.path };
}

export async function openPage(cdp, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const ev = (expr) => cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sessionId).then((r) => {
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  });
  await cdp.send('Page.navigate', { url }, sessionId);
  const t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 150));
    let st; try { st = await ev('({ready: !!window.__ready, errors: window.__errors || [], webgl: window.__webgl})'); } catch { continue; }
    if (st.errors.length) throw new Error('page error: ' + st.errors.join('\n'));
    if (st.ready) break;
    if (Date.now() - t0 > 90000) throw new Error('page did not become ready (is three installed? run: node scripts/setup.mjs)');
  }
  return { ev, frame: async (f, q) => { const d = await ev(`__frame(${f}, ${q})`); return Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'); } };
}
