#!/usr/bin/env node
// render.mjs: renders a spec.json to MP4 with a headless Chromium browser (WebGL) + ffmpeg.
// Works on Windows, macOS and Linux (also cloud sandboxes without a GPU). Run setup.mjs once.
//
//   node render.mjs <project>/spec.json                 -> <project>/out/video.mp4 (with audio)
//   node render.mjs spec.json --stills 1,4.5,9          -> <project>/out/stills/*.jpg + sheet.jpg
//   node render.mjs spec.json --stills auto             -> one still in the middle of every scene
//   options: --fast (no GPU: 3D world at 3/4 size, sharp text, 24 frames/s)  --draft (half resolution)  --scale 0.67 (render smaller, upscale to full size: faster without GPU)
//            --workers N  --from S --to S  --out file.mp4  --quality 0.92  --cpu (force software WebGL)
//   in parts: --part 1/4 … --part 4/4 (separate runs) then --join (concat + audio mix)
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceEnvelope, mixAndMux } from './audio.mjs';
import { ffmpegPath, duration, launchBrowser, openPage, probe } from './tools.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FORMATS = { vertical: [1080, 1920], horizontal: [1920, 1080], square: [1080, 1080] };

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { const k = argv[i].slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; o[k] = v; }
    else o._.push(argv[i]);
  }
  return o;
}

// ------------------------------------------------------------------ spec resolution
// Resolves "L3" / "L3+0.5" / "L3.end" line references, scene timing and captions.
function resolveSpec(raw, projectDir, o) {
  const spec = JSON.parse(JSON.stringify(raw));
  const [fw, fh] = FORMATS[spec.format || 'vertical'] || FORMATS.vertical;
  spec.width = spec.width || fw; spec.height = spec.height || fh; spec.fps = spec.fps || 30;
  const tlPath = spec.timeline || (spec.audio?.voice ? path.join(path.dirname(spec.audio.voice), 'timeline.json') : null);
  const timeline = tlPath && fs.existsSync(path.resolve(projectDir, tlPath)) ? JSON.parse(fs.readFileSync(path.resolve(projectDir, tlPath), 'utf8').replace(/^\uFEFF/, '')) : [];
  const voice = spec.audio?.voice ? path.resolve(projectDir, spec.audio.voice) : null;
  const voiceDur = voice && fs.existsSync(voice) ? duration(voice) : 0;

  const lineTime = (ref) => {
    const m = String(ref).match(/^L(\d+)(\.end)?([+-][\d.]+)?$/);
    if (!m) throw new Error(`bad line reference "${ref}" (use L3, L3.end, L3+0.5)`);
    const L = timeline[+m[1]]; if (!L) throw new Error(`line ${m[1]} not in timeline (${timeline.length} lines)`);
    return (m[2] ? L.end : L.start) + (m[3] ? parseFloat(m[3]) : 0);
  };
  const abs = (v) => (typeof v === 'string' && v.startsWith('L') ? lineTime(v) : v);

  // scene boundaries
  const sc = spec.scenes;
  sc.forEach((s) => {
    if (s.lines) { s.start = timeline[s.lines[0]] ? timeline[s.lines[0]].start : s.start; s._lineEnd = timeline[s.lines[1] ?? s.lines[0]]?.end; }
    else { s.start = abs(s.start); if (s.end != null) s.end = abs(s.end); }
    if (s.duration != null && s.start == null) s._dur = s.duration;
  });
  let t = 0;
  sc.forEach((s, i) => { if (s.start == null) s.start = t; if (i === 0) s.start = 0; if (s._dur != null) s.end = s.start + s._dur; t = s.end ?? s._lineEnd ?? s.start + 4; });
  for (let i = 0; i < sc.length - 1; i++) sc[i].end = sc[i + 1].start;
  const last = sc[sc.length - 1];
  const tail = spec.tail ?? 1.2;
  spec.duration = spec.duration || Math.max(last.end ?? 0, (last._lineEnd ?? 0) + tail, voiceDur + tail, last.start + 2);
  last.end = spec.duration;

  // scene-relative times for layers (accept line refs, converted to scene-relative)
  const rel = (s, v) => (typeof v === 'string' && v.startsWith('L') ? +(lineTime(v) - s.start).toFixed(3) : v);
  for (const s of sc) {
    for (const l of s.layers || []) {
      for (const k of ['at', 'until']) if (l[k] != null) l[k] = rel(s, l[k]);
      for (const arr of [l.move, l.poses, l.exprs]) if (arr) arr.forEach((kf) => { kf.t = rel(s, kf.t); });
      const inner = (o) => { if (Array.isArray(o)) o.forEach(inner); else if (o && typeof o === 'object') { if (typeof o.t === 'string') o.t = rel(s, o.t); Object.values(o).forEach(inner); } }; for (const k of ['parts', 'front', 'back', 'left', 'right', 'door']) inner(l[k]); // line references inside models
      if (Array.isArray(l.talk)) l.talk = l.talk.map((w) => {
        if (typeof w === 'string' && /^L\d+$/.test(w)) { const L = timeline[+w.slice(1)]; return [L.start - s.start, L.end - s.start]; }
        return Array.isArray(w) ? w.map((x) => rel(s, x)) : w;
      });
    }
    if (Array.isArray(s.camera)) s.camera.forEach((k) => { if (k.t !== 'end') k.t = rel(s, k.t); });
    if (s.shake) s.shake.forEach((k) => { k.t = rel(s, k.t); });
    if (s.punch) s.punch = (Array.isArray(s.punch) ? s.punch : [s.punch]).map((p) => (typeof p === 'object' ? { ...p, t: rel(s, p.t) } : { t: rel(s, p) }));
  }
  // captions
  if (spec.captions) {
    if (spec.captions === true || spec.captions.from === 'timeline' || (!spec.captions.items && timeline.length)) {
      spec.captions = { ...(typeof spec.captions === 'object' ? spec.captions : {}), items: timeline.map((l) => ({ start: l.start, end: l.end, text: l.text })) };
    }
    if (spec.captions.enabled === false) delete spec.captions;
  }
  if (sc.some((s) => s.loop) && spec.audio && spec.audio.loop == null) spec.audio.loop = true;
  // films on screens: an mp4 becomes numbered frames once (again only if the file changes)
  for (const s of sc) for (const l of s.layers || []) if (l.video) {
    l.t0 = abs(l.t0 ?? s.start); l.fps = l.fps || spec.fps;
    if (!/\.(mp4|mov|webm|m4v)$/i.test(l.video)) continue;
    const src = path.resolve(projectDir, l.video); if (!fs.existsSync(src)) throw new Error('film not found: ' + l.video);
    const rel2 = `out/_films/${path.basename(l.video).replace(/[^\w-]+/g, '_')}_${l.fps}_${Math.round(fs.statSync(src).mtimeMs)}`, dir = path.join(projectDir, rel2);
    if (!fs.existsSync(path.join(dir, 'ok'))) { fs.mkdirSync(dir, { recursive: true }); const r = spawnSync(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-r', String(l.fps), '-q:v', '2', path.join(dir, '%04d.jpg')], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('could not read the film: ' + r.stderr); fs.writeFileSync(path.join(dir, 'ok'), ''); }
    l.video = rel2; l.count = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length;
  }
  if (spec.audio?.sfx) spec.audio.sfx.forEach((s) => { s.t = abs(s.t); });
  spec.outWidth = spec.width; spec.outHeight = spec.height;
  if (o.fast) { spec.supersample = Math.min(spec.supersample ?? 1, 0.75); if (!(spec.fps < 24)) spec.fps = 24; } // quick mode: 3D world at 3/4 size (titles and captions stay sharp), 24 frames/s
  const sc2 = o.draft ? 0.5 : o.scale ? Math.min(1, Math.max(0.25, parseFloat(o.scale))) : 1;
  if (sc2 < 1) { spec.width = Math.round((spec.width * sc2) / 2) * 2; spec.height = Math.round((spec.height * sc2) / 2) * 2; }
  if (o.draft) { spec.outWidth = spec.width; spec.outHeight = spec.height; }
  return { spec, voice, timeline };
}

// ------------------------------------------------------------------ static server
function serve(projectDir, specJson) {
  const threeDir = path.join(HERE, 'node_modules', 'three', 'build');
  const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file;
    if (url === '/spec.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(specJson); }
    if (url.startsWith('/three/')) file = path.join(threeDir, url.slice(7));
    else if (url.startsWith('/three-addons/')) file = path.join(threeDir, '..', 'examples', 'jsm', url.slice(14));
    else if (url.startsWith('/project/')) file = path.join(projectDir, url.slice(9));
    else file = path.join(HERE, 'engine', url === '/' ? 'index.html' : url.slice(1));
    const base = url.startsWith('/three/') ? threeDir : url.startsWith('/three-addons/') ? path.join(threeDir, '..', 'examples', 'jsm') : url.startsWith('/project/') ? projectDir : path.join(HERE, 'engine');
    if (!path.resolve(file).startsWith(path.resolve(base)) || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

// ------------------------------------------------------------------ main
async function main() {
  const o = args(process.argv.slice(2));
  const specPath = path.resolve(o._[0] || 'spec.json');
  const projectDir = path.dirname(specPath);
  if (!fs.existsSync(path.join(HERE, 'node_modules', 'three'))) throw new Error(`three is not installed. Run once:  node "${path.join(HERE, 'setup.mjs')}"`);
  const raw = JSON.parse(fs.readFileSync(specPath, 'utf8').replace(/^\uFEFF/, ''));
  const { spec, voice } = resolveSpec(raw, projectDir, o);
  const FPS = spec.fps, total = Math.ceil(spec.duration * FPS);
  if (voice && fs.existsSync(voice)) spec.__env = voiceEnvelope(voice, FPS, total);
  const outDir = path.join(projectDir, 'out'); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'resolved-spec.json'), JSON.stringify({ ...spec, __env: spec.__env ? `[${spec.__env.length} values]` : undefined }, null, 1));
  const partsDir = path.join(outDir, 'parts');
  const finalOut = path.resolve(o.out || path.join(outDir, o.draft ? 'video_draft.mp4' : 'video.mp4'));
  const report = (out, t0) => { const pr = probe(out); console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${out}  [${pr.video ? pr.video.w + 'x' + pr.video.h : 'no video'}, ${pr.duration.toFixed(2)}s, audio: ${pr.audio ? 'yes' : 'no'}]`); };
  const concat = (files, dest) => {
    const list = path.join(outDir, '_list.txt');
    fs.writeFileSync(list, files.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n'));
    const r = spawnSync(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', dest], { encoding: 'utf8' });
    fs.rmSync(list, { force: true }); if (r.status !== 0) throw new Error('concat failed: ' + r.stderr);
  };
  if (o.join) { // assemble parts rendered with --part i/n, then mix the audio once
    const t0 = Date.now();
    const parts = fs.existsSync(partsDir) ? fs.readdirSync(partsDir).filter((f) => /^part_\d+of\d+\.mp4$/.test(f)).sort() : [];
    if (!parts.length) throw new Error('no parts in ' + partsDir + ' (render them with --part 1/N ... N/N)');
    const n = +parts[0].match(/of(\d+)/)[1];
    if (parts.length !== n) throw new Error(`found ${parts.length} of ${n} parts: render the missing ones first`);
    const silent = path.join(outDir, 'video_silent.mp4');
    concat(parts.map((f) => path.join(partsDir, f)), silent);
    if (spec.audio) mixAndMux({ video: silent, audio: spec.audio, projectDir, out: finalOut, durationS: total / FPS }); else fs.copyFileSync(silent, finalOut);
    return report(finalOut, t0);
  }
  const server = await serve(projectDir, JSON.stringify(spec));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  let gpu = !o.cpu;
  let cdp = await launchBrowser({ gpu });
  // probe WebGL once; without a usable GPU fall back to software rendering
  try { const p0 = await openPage(cdp, url); const ok = await p0.ev('window.__webgl'); if (!ok) throw new Error('no webgl'); if (/swiftshader|llvmpipe|software/i.test(ok)) { gpu = false; console.log('No GPU here: software WebGL (slower; --fast helps).'); } }
  catch (e) { if (!gpu) throw e; cdp.close(); gpu = false; console.log('GPU WebGL unavailable here: using software rendering (slower).'); cdp = await launchBrowser({ gpu }); }
  const extra = [];
  // safety net: stop cleanly before this computer runs out of memory
  let low = 0; const guard = setInterval(() => { low = os.freemem() < 700 * 1048576 ? low + 1 : 0; if (low >= 3) { console.error('\nERROR: stopped, the computer is almost out of memory. Close other programs or use --workers 1 / --scale 0.67.'); cdp.close(); extra.forEach((x) => x.close()); setTimeout(() => process.exit(1), 800); } }, 1500); guard.unref();
  const q = parseFloat(o.quality || 0.96);
  try {
    if (o.stills) {
      const times = o.stills === 'auto' || o.stills === true
        ? spec.scenes.map((s) => (s.start + s.end) / 2)
        : String(o.stills).split(',').map(Number);
      const dir = path.join(outDir, 'stills'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const page = await openPage(cdp, url);
      const files = [];
      for (const [i, t] of times.entries()) {
        const f = Math.min(total - 1, Math.max(0, Math.round(t * FPS)));
        const file = path.join(dir, `still_${String(i).padStart(2, '0')}_${t.toFixed(2)}s.jpg`);
        fs.writeFileSync(file, await page.frame(f, q)); files.push(file);
      }
      // contact sheet
      const cols = Math.min(4, files.length), rows = Math.ceil(files.length / cols);
      const tw = spec.width > spec.height ? 640 : 360;
      const list = files.map((f) => ['-i', f]).flat();
      const fc = files.map((_, i) => `[${i}:v]scale=${tw}:-2[v${i}]`).join(';')
        + ';' + files.map((_, i) => `[v${i}]`).join('') + (files.length > 1 ? `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) ? Array.from({ length: i % cols }, () => 'w0').join('+') : '0'}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, () => 'h0').join('+') : '0'}`).join('|')}:fill=black[out]` : 'null[out]');
      const r = spawnSync(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', ...list, '-filter_complex', fc, '-map', '[out]', '-frames:v', '1', path.join(dir, 'sheet.jpg')], { encoding: 'utf8' });
      if (r.status !== 0) console.warn('contact sheet failed:', r.stderr.slice(-400));
      console.log(`stills (${files.length}) -> ${dir}${r.status === 0 ? '  + sheet.jpg' : ''}`);
      return;
    }
    let f0 = Math.max(0, Math.round((parseFloat(o.from) || 0) * FPS));
    let f1 = Math.min(total, o.to ? Math.round(parseFloat(o.to) * FPS) : total);
    let partOut = null;
    if (o.part) {
      const [i, n] = String(o.part).split('/').map((x) => parseInt(x, 10));
      if (!(i >= 1 && n >= 1 && i <= n)) throw new Error('--part must look like 2/5');
      const size = Math.ceil(total / n); f0 = (i - 1) * size; f1 = Math.min(total, i * size);
      fs.mkdirSync(partsDir, { recursive: true });
      partOut = path.join(partsDir, `part_${String(i).padStart(3, '0')}of${String(n).padStart(3, '0')}.mp4`);
    }
    // furnished rooms need about 2 GB of video memory per worker: one at a time is faster than a full card
    const rooms = (spec.scenes || []).some((c) => /^(living|livingroom|bedroom|kitchen|classroom|school|office|cafe|coffee|cinema|room)$/.test(c.bg?.world || '')), places = new Set((spec.scenes || []).map((c) => c.bg?.world && JSON.stringify([c.bg, c.light]))).size;
    const defW = gpu ? Math.min(rooms ? 1 : places > 3 ? 2 : 3, Math.floor(os.cpus().length / 4)) : Math.min(4, Math.floor(os.cpus().length / 2));
    const workers = Math.max(1, Math.min(parseInt(o.workers || Math.max(1, defW), 10), Math.ceil((f1 - f0) / 30)));
    console.log(`rendering ${f1 - f0} frames at ${spec.width}x${spec.height}${spec.outWidth !== spec.width ? ` (upscaled to ${spec.outWidth}x${spec.outHeight})` : ''}, ${workers} worker(s), ${gpu ? 'GPU' : 'software'} WebGL`);
    const per = Math.ceil((f1 - f0) / workers);
    const segDir = path.join(outDir, '_segments'); fs.rmSync(segDir, { recursive: true, force: true }); fs.mkdirSync(segDir, { recursive: true });
    let done = 0; const t0 = Date.now();
    const progress = () => { const el = (Date.now() - t0) / 1000, fps = done / el; process.stdout.write(`render ${done}/${f1 - f0} frames  ${fps.toFixed(1)} fps  eta ${fps ? Math.round((f1 - f0 - done) / fps) : '?'}s   \r`); };
    const segs = await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const a = f0 + w * per, b = Math.min(f1, a + per); if (a >= b) return null;
      // each worker gets its own browser (its own GPU process) so they really run in parallel
      const own = w === 0 ? cdp : await launchBrowser({ gpu }); if (w) extra.push(own);
      const page = await openPage(own, url);
      const seg = path.join(segDir, `seg_${String(w).padStart(2, '0')}.mp4`);
      const up = spec.outWidth !== spec.width ? ['-vf', `scale=${spec.outWidth}:${spec.outHeight}:flags=lanczos`] : [];
      const ffp = spawn(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', ...up,
        '-c:v', 'libx264', '-preset', o.draft ? 'veryfast' : 'medium', '-crf', o.draft ? '24' : '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), seg], { stdio: ['pipe', 'inherit', 'inherit'] });
      const fin = new Promise((r, j) => ffp.on('exit', (c) => (c === 0 ? r() : j(new Error('ffmpeg segment failed ' + c)))));
      for (let f = a; f < b; f++) {
        const buf = await page.frame(f, q);
        if (!ffp.stdin.write(buf)) await new Promise((r) => ffp.stdin.once('drain', r));
        done++; if (done % 15 === 0) progress();
      }
      ffp.stdin.end(); await fin; return seg;
    }));
    progress(); process.stdout.write('\n');
    const silent = partOut || path.join(outDir, 'video_silent.mp4');
    concat(segs.filter(Boolean), silent);
    fs.rmSync(segDir, { recursive: true, force: true });
    if (partOut) { report(partOut, t0); const n = String(o.part).split('/')[1]; console.log(`part ${o.part} ready. When all ${n} parts exist: node render.mjs <spec> --join`); return; }
    const durS = (f1 - f0) / FPS;
    if (spec.audio && f0 === 0) mixAndMux({ video: silent, audio: spec.audio, projectDir, out: finalOut, durationS: durS });
    else fs.copyFileSync(silent, finalOut);
    report(finalOut, t0);
  } finally {
    cdp.close(); extra.forEach((x) => x.close()); server.close();
  }
}

main().catch((e) => { console.error('\nERROR:', e.message); process.exit(1); });
