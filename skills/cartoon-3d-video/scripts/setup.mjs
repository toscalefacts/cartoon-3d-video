#!/usr/bin/env node
// setup.mjs: one-time setup. Checks the toolchain and installs what is missing, without admin
// rights and without touching the system (everything goes into this scripts/ folder or the user's pip).
//
//   node setup.mjs           check + install missing pieces
//   node setup.mjs --check   only report, install nothing
//
// Pieces: three.js (npm), ffmpeg (system, or npm "ffmpeg-static", or pip "imageio-ffmpeg"),
// a Chromium browser (system Chrome/Edge/Chromium, or npm "@sparticuz/chromium" on Linux x64,
// or Chrome Headless Shell downloaded with @puppeteer/browsers).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { HERE, DEPS, ffmpegPath, browserPath, launchBrowser } from './tools.mjs';

const check = process.argv.includes('--check');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
// extras go to scripts/.deps so they never disturb (or get pruned by) the main install
const addDep = (pkg) => { fs.mkdirSync(DEPS, { recursive: true }); if (!fs.existsSync(path.join(DEPS, 'package.json'))) fs.writeFileSync(path.join(DEPS, 'package.json'), '{"private":true}'); return run(npm, ['install', pkg, '--no-audit', '--no-fund', '--prefix', DEPS]); };
const run = (cmd, args) => {
  console.log('  $ ' + [cmd, ...args].join(' '));
  const r = spawnSync(cmd, args, { cwd: HERE, stdio: 'inherit', shell: process.platform === 'win32' });
  return r.status === 0;
};
const report = {};

const major = parseInt(process.versions.node, 10);
report.node = `${process.versions.node}${major < 18 ? '  (too old: Node 18+ needed)' : ''}`;
if (major < 18) { console.log(report); process.exit(1); }

// 1. three.js
if (!fs.existsSync(path.join(HERE, 'node_modules', 'three'))) {
  if (check) report.three = 'missing';
  else { console.log('Installing three.js ...'); run(npm, ['install', '--no-audit', '--no-fund']); }
}
report.three ??= fs.existsSync(path.join(HERE, 'node_modules', 'three')) ? 'ok' : 'FAILED';

// 2. ffmpeg
const tryFf = () => { try { return ffmpegPath(); } catch { return null; } };
let ffp = tryFf();
if (!ffp && !check) {
  console.log('ffmpeg not found. Trying npm "ffmpeg-static" ...');
  addDep('ffmpeg-static@5');
  ffp = tryFf();
  if (!ffp) {
    console.log('Trying pip "imageio-ffmpeg" ...');
    for (const py of ['python3', 'python']) {
      if (run(py, ['-m', 'pip', 'install', '--user', '--quiet', 'imageio-ffmpeg']) || run(py, ['-m', 'pip', 'install', '--user', '--quiet', '--break-system-packages', 'imageio-ffmpeg'])) break;
    }
    ffp = tryFf();
  }
}
report.ffmpeg = ffp || 'MISSING (install ffmpeg or set FFMPEG_PATH)';

// 3. browser
const tryBr = async () => { try { return (await browserPath()).path; } catch { return null; } };
let br = await tryBr();
if (!br && !check) {
  if (process.platform === 'linux' && process.arch === 'x64') {
    console.log('No browser found. Trying npm "@sparticuz/chromium" (Linux headless Chromium) ...');
    addDep('@sparticuz/chromium@^138');
    br = await tryBr();
  }
  if (!br) {
    console.log('Trying Chrome Headless Shell via @puppeteer/browsers ...');
    run(npx, ['-y', '@puppeteer/browsers', 'install', 'chrome-headless-shell@stable', '--path', path.join(HERE, '.browser')]);
    br = await tryBr();
  }
}
report.browser = br || 'MISSING (install Chrome/Chromium/Edge or set CHROME_PATH)';

// 4. WebGL smoke test (GPU first, then software)
if (br && report.three === 'ok') {
  for (const gpu of [true, false]) {
    let cdp;
    try {
      cdp = await launchBrowser({ gpu });
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      const r = await cdp.send('Runtime.evaluate', { expression: "(() => { const g = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'); if (!g) return null; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'webgl'; })()", returnByValue: true }, sessionId);
      if (r.result.value) { report.webgl = `${gpu ? 'GPU' : 'software'}: ${r.result.value}`; break; }
    } catch (e) { report.webgl = 'FAILED: ' + String(e.message).split('\n')[0]; }
    finally { cdp?.close(); }
  }
}

console.log('\nSetup report');
for (const [k, v] of Object.entries(report)) console.log(`  ${k.padEnd(8)} ${v}`);
const ok = report.three === 'ok' && !String(report.ffmpeg).startsWith('MISSING') && !String(report.browser).startsWith('MISSING') && String(report.webgl || '').match(/^(GPU|software)/);
console.log(ok ? '\nReady to render.' : '\nNot ready: see the lines above.');
setTimeout(() => process.exit(ok ? 0 : 1), 300);
