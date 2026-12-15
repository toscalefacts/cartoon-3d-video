#!/usr/bin/env node
// audio.mjs: voice, music, sound effects and the final mix. Needs ffmpeg (setup.mjs finds or installs it).
//
//   node audio.mjs tts    --lines lines.json --out <project>/audio [--voice "Microsoft Helena Desktop"] [--rate 0] [--gap 0.35]
//   node audio.mjs split  --voice my_take.mp3 --lines lines.json --out <project>/audio
//   node audio.mjs music  --mood calm|upbeat|playful|mystery|epic --dur 62 --out <project>/audio/music.wav
//   node audio.mjs voices                       (list installed TTS voices)
//   TTS engines: Windows SAPI, macOS `say`, espeak-ng/espeak, or Piper (--engine piper --model voice.onnx).
//
// lines.json = ["first sentence", "second sentence", ...] (one entry per narration line)
// tts/split write <out>/voice.wav and <out>/timeline.json: [{ i, text, start, end }]
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import { ff, duration, ffmpegPath } from './tools.mjs';
export { duration };

const SR = 48000;
const has = (cmd, a = ['--version']) => { try { return spawnSync(cmd, a, { stdio: 'ignore' }).status === 0; } catch { return false; } };
function ttsEngine(o) {
  if (o.engine) return o.engine;
  if (process.platform === 'win32') return 'sapi';
  if (process.platform === 'darwin') return 'say';
  if (has('espeak-ng')) return 'espeak-ng';
  if (has('espeak')) return 'espeak';
  if (has('piper', ['--help'])) return 'piper';
  throw new Error('No text-to-speech engine on this machine. Ask the user for a recorded voice (or ElevenLabs file) and use `split`, or install espeak-ng / piper.');
}
function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { const k = argv[i].slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; o[k] = v; }
    else o._.push(argv[i]);
  }
  return o;
}
const readLines = (f) => { const j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); return j.map((x) => (typeof x === 'string' ? x : x.text)); };

// ------------------------------------------------------------------ TTS
function listVoices() {
  if (process.platform === 'win32') {
    const ps = "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | % { $_.VoiceInfo.Name + ' | ' + $_.VoiceInfo.Culture }";
    return execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' });
  }
  if (process.platform === 'darwin') return execFileSync('say', ['-v', '?'], { encoding: 'utf8' });
  for (const e of ['espeak-ng', 'espeak']) if (has(e)) return execFileSync(e, ['--voices'], { encoding: 'utf8' });
  return 'No local TTS voices. Piper: pass --engine piper --model <voice.onnx>.';
}

function ttsOne(text, outWav, o) {
  const tmp = outWav.replace(/\.wav$/, '.raw.wav');
  const engine = ttsEngine(o);
  if (engine === 'sapi') {
    const txt = outWav + '.txt'; fs.writeFileSync(txt, text, 'utf8');
    const ps = [
      'Add-Type -AssemblyName System.Speech;',
      '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;',
      o.voice ? `$s.SelectVoice('${String(o.voice).replace(/'/g, "''")}');` : '',
      `$s.Rate = ${parseInt(o.rate || 0, 10)};`,
      `$s.SetOutputToWaveFile('${tmp.replace(/'/g, "''")}');`,
      `$s.Speak([IO.File]::ReadAllText('${txt.replace(/'/g, "''")}', [Text.Encoding]::UTF8));`,
      '$s.Dispose();',
    ].join(' ');
    execFileSync('powershell', ['-NoProfile', '-Command', ps]);
    fs.unlinkSync(txt);
  } else if (engine === 'say') {
    const aiff = outWav.replace(/\.wav$/, '.aiff');
    execFileSync('say', [...(o.voice ? ['-v', o.voice] : []), '-o', aiff, text]);
    ff(['-i', aiff, tmp]); fs.unlinkSync(aiff);
  } else if (engine === 'piper') {
    if (!o.model) throw new Error('piper needs --model <voice.onnx>');
    execFileSync('piper', ['--model', o.model, '--output_file', tmp], { input: text });
  } else {
    execFileSync(engine, [...(o.voice ? ['-v', o.voice] : ['-v', o.lang || 'es']), '-s', String(o.speed || 160), '-w', tmp, text]);
  }
  // trim silence at both ends, mono 48k
  ff(['-i', tmp, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse', '-ac', '1', '-ar', String(SR), outWav]);
  fs.unlinkSync(tmp);
}

function concatWithGaps(files, gap, lead, outWav) {
  const parts = [], timeline = [];
  let t = lead;
  const sil = (d, name) => { const f = path.join(path.dirname(outWav), name); ff(['-f', 'lavfi', '-i', `anullsrc=r=${SR}:cl=mono`, '-t', d.toFixed(3), f]); return f; };
  const leadF = sil(lead, '_lead.wav'), gapF = sil(gap, '_gap.wav');
  parts.push(leadF);
  files.forEach((f, i) => {
    const d = duration(f); timeline.push({ i, start: +t.toFixed(3), end: +(t + d).toFixed(3) }); t += d;
    parts.push(f); if (i < files.length - 1) { parts.push(gapF); t += gap; }
  });
  const list = path.join(path.dirname(outWav), '_concat.txt');
  fs.writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'pcm_s16le', outWav]);
  [list, leadF, gapF].forEach((f) => fs.unlinkSync(f));
  return timeline;
}

function cmdTts(o) {
  const lines = readLines(o.lines), out = path.resolve(o.out);
  const dir = path.join(out, 'lines'); fs.mkdirSync(dir, { recursive: true });
  const files = lines.map((text, i) => { const f = path.join(dir, `line_${String(i).padStart(3, '0')}.wav`); ttsOne(text, f, o); process.stdout.write(`tts ${i + 1}/${lines.length}\r`); return f; });
  const tl = concatWithGaps(files, parseFloat(o.gap || 0.35), parseFloat(o.lead || 0.4), path.join(out, 'voice.wav'));
  const timeline = tl.map((x, i) => ({ ...x, text: lines[i] }));
  fs.writeFileSync(path.join(out, 'timeline.json'), JSON.stringify(timeline, null, 1));
  console.log(`\nvoice.wav ${duration(path.join(out, 'voice.wav')).toFixed(2)}s, ${lines.length} lines -> ${out}`);
}

// ------------------------------------------------------------------ split a recorded / ElevenLabs take into lines
function cmdSplit(o) {
  const lines = readLines(o.lines), out = path.resolve(o.out); fs.mkdirSync(out, { recursive: true });
  const voice = path.join(out, 'voice.wav');
  ff(['-i', path.resolve(o.voice), '-ac', '1', '-ar', String(SR), '-af', 'highpass=f=70', voice]);
  const total = duration(voice);
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-i', voice, '-af', `silencedetect=noise=${o.noise || '-35dB'}:d=${o.min || 0.22}`, '-f', 'null', '-'], { encoding: 'utf8' });
  const sil = []; let s0 = null;
  for (const l of r.stderr.split('\n')) {
    const a = l.match(/silence_start: ([\d.]+)/); if (a) s0 = parseFloat(a[1]);
    const b = l.match(/silence_end: ([\d.]+)/); if (b && s0 != null) { sil.push({ s: s0, e: parseFloat(b[1]) }); s0 = null; }
  }
  if (s0 != null) sil.push({ s: s0, e: total });
  const speechStart = sil.length && sil[0].s < 0.05 ? sil[0].e : 0;
  const speechEnd = sil.length && sil[sil.length - 1].e >= total - 0.05 ? sil[sil.length - 1].s : total;
  const inner = sil.filter((x) => x.s > speechStart + 0.05 && x.e < speechEnd - 0.05);
  const N = lines.length, chars = lines.map((l) => l.length), totalChars = chars.reduce((a, b) => a + b, 0);
  // expected boundary times by character count, then snap each to the nearest long-ish pause
  let acc = 0; const bounds = [];
  for (let i = 0; i < N - 1; i++) { acc += chars[i]; bounds.push(speechStart + ((speechEnd - speechStart) * acc) / totalChars); }
  const used = new Set(); const cuts = [];
  for (const b of bounds) {
    let best = null, bestScore = Infinity;
    inner.forEach((x, j) => { if (used.has(j)) return; const mid = (x.s + x.e) / 2; const score = Math.abs(mid - b) - (x.e - x.s) * 2; if (score < bestScore) { best = j; bestScore = score; } });
    if (best != null && Math.abs((inner[best].s + inner[best].e) / 2 - b) < 4) { used.add(best); cuts.push(inner[best]); } else cuts.push({ s: b, e: b });
  }
  cuts.sort((a, b) => a.s - b.s);
  const timeline = lines.map((text, i) => ({ i, text, start: +(i === 0 ? speechStart : cuts[i - 1].e).toFixed(3), end: +(i === N - 1 ? speechEnd : cuts[i].s).toFixed(3) }));
  fs.writeFileSync(path.join(out, 'timeline.json'), JSON.stringify(timeline, null, 1));
  const snapped = cuts.filter((c) => c.e > c.s).length;
  console.log(`voice.wav ${total.toFixed(2)}s, ${N} lines, ${snapped}/${N - 1} boundaries snapped to pauses -> ${out}`);
  if (snapped < N - 1) console.log('note: some boundaries were estimated from text length; check timeline.json');
}

// ------------------------------------------------------------------ music (synthesised, royalty free)
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const MOODS = {
  calm:    { bpm: 70,  prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], arp: 0.5, bass: 1 },
  upbeat:  { bpm: 112, prog: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], arp: 0.25, bass: 1, pulse: true },
  playful: { bpm: 100, prog: [[60, 64, 67], [65, 69, 72], [62, 65, 69], [67, 71, 74]], arp: 0.25, bass: 1, pluck: true },
  mystery: { bpm: 64,  prog: [[57, 60, 64], [58, 62, 65], [55, 58, 62], [57, 61, 64]], arp: 0.5, bass: 1 },
  epic:    { bpm: 84,  prog: [[50, 57, 62], [46, 53, 58], [48, 55, 60], [45, 52, 57]], arp: 0.5, bass: 1.4, pulse: true },
};
function cmdMusic(o) {
  const m = MOODS[o.mood] || MOODS.calm, dur = parseFloat(o.dur || 60);
  const beat = 60 / m.bpm, L = beat * 4, cyc = L * 4, step = beat * m.arp;
  const terms = [];
  m.prog.forEach((ch, k) => {
    const gate = `between(mod(t\\,${cyc})\\,${k * L}\\,${(k + 1) * L})`;
    const x = `(mod(t\\,${cyc})-${k * L})`;
    const env = `min(1\\,${x}/0.35)*min(1\\,(${L}-${x})/0.35)`;
    const pad = ch.map((n) => `sin(2*PI*${NOTE(n).toFixed(3)}*t)+0.5*sin(2*PI*${(NOTE(n) * 1.003).toFixed(3)}*t)`).join('+');
    terms.push(`${gate}*${env}*0.06*(${pad})`);
    terms.push(`${gate}*${env}*0.12*${m.bass}*sin(2*PI*${NOTE(ch[0] - 12).toFixed(3)}*t)${m.pulse ? `*(0.6+0.4*cos(2*PI*t/${beat}))` : ''}`);
    const arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12];
    arp.forEach((n, j) => {
      const sel = `eq(mod(floor(t/${step})\\,4)\\,${j})`;
      const dec = m.pluck ? 9 : 5;
      terms.push(`${gate}*${sel}*0.07*sin(2*PI*${NOTE(n).toFixed(3)}*t)*exp(-${dec}*mod(t\\,${step}))`);
    });
  });
  const expr = terms.join('+');
  const out = path.resolve(o.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  ff(['-f', 'lavfi', '-i', `aevalsrc=${expr}:s=${SR}:d=${dur.toFixed(2)}`,
    '-af', `lowpass=f=4200,aecho=0.8:0.6:90|170:0.25|0.15,afade=t=in:d=1.5,afade=t=out:st=${Math.max(0, dur - 2.5).toFixed(2)}:d=2.5,volume=1.6`,
    '-ac', '2', out]);
  console.log(`music ${o.mood || 'calm'} ${dur}s -> ${out}`);
}

// ------------------------------------------------------------------ sound effects (synthesised)
const SFX = {
  pop:     'sin(2*PI*(420+900*exp(-30*t))*t)*exp(-22*t)*0.8',
  whoosh:  '(random(0)*2-1)*sin(PI*t/0.45)*0.5',
  ding:    '(sin(2*PI*1318*t)+0.5*sin(2*PI*2637*t))*exp(-5*t)*0.5',
  click:   '(random(0)*2-1)*exp(-120*t)*0.9',
  thud:    'sin(2*PI*(60+80*exp(-25*t))*t)*exp(-9*t)*0.9',
  boing:   'sin(2*PI*(220+120*sin(2*PI*9*t))*t)*exp(-4*t)*0.6',
  rise:    'sin(2*PI*(300+900*t)*t)*sin(PI*t/0.6)*0.35',
  sparkle: '(sin(2*PI*2093*t)*exp(-14*t)+sin(2*PI*2637*(t-0.07))*exp(-14*max(0\\,t-0.07))*gte(t\\,0.07)+sin(2*PI*3136*(t-0.14))*exp(-14*max(0\\,t-0.14))*gte(t\\,0.14))*0.35',
  tick:    'sin(2*PI*2200*t)*exp(-80*t)*0.6',
  cash:    '(sin(2*PI*1568*t)+sin(2*PI*2093*t))*exp(-7*t)*0.35+(random(0)*2-1)*exp(-60*t)*0.4',
  horn:    '(sin(2*PI*415*t)+0.6*sin(2*PI*830*t)+sin(2*PI*523*t)+0.6*sin(2*PI*1046*t))*0.3*min(1\\,t*40)',
  screech: '(sin(2*PI*(2300+120*sin(2*PI*31*t))*t)*0.5+(random(0)*2-1)*0.35)*min(1\\,t*20)*exp(-1.6*t)',
  zoom:    '(sin(2*PI*(150-55*t)*t)+0.5*sin(2*PI*(300-110*t)*t)+0.3*(random(0)*2-1))*exp(-pow((t-0.45)/0.22\\,2))*0.9',
};
const SFX_DUR = { horn: 0.75, screech: 0.9, zoom: 1.0, whoosh: 0.45, rise: 0.6, ding: 1.2, sparkle: 0.8, boing: 0.9, cash: 1, thud: 0.6 };
export const SFX_NAMES = Object.keys(SFX);
function sfxFile(name, dir) {
  const f = path.join(dir, `${name}.wav`);
  if (fs.existsSync(f)) return f;
  if (!SFX[name]) throw new Error(`unknown sfx "${name}". Available: ${SFX_NAMES.join(', ')}`);
  const extra = { whoosh: ',bandpass=f=1200:w=900', horn: ',acrusher=bits=6:mix=0.25,lowpass=f=3000', screech: ',highpass=f=900', zoom: ',lowpass=f=1800' }[name] || '';
  ff(['-f', 'lavfi', '-i', `aevalsrc=${SFX[name]}:s=${SR}:d=${SFX_DUR[name] || 0.4}`, '-af', `afade=t=out:st=${(SFX_DUR[name] || 0.4) - 0.05}:d=0.05${extra}`, '-ac', '1', f]);
  return f;
}

// ------------------------------------------------------------------ final mix + mux
// audio: { voice, music, musicVolume (0..1, default 0.5 = half the voice level), duck (true), sfx: [{t, name, volume}] }
export function mixAndMux({ video, audio, projectDir, out, durationS }) {
  const inputs = [], filters = [], mixIn = [];
  const add = (f) => { inputs.push('-i', f); return inputs.length / 2 - 1; };
  add(video);
  const voice = audio.voice ? path.resolve(projectDir, audio.voice) : null;
  const music = audio.music ? path.resolve(projectDir, audio.music) : null;
  if (voice && fs.existsSync(voice)) {
    const vi = add(voice);
    filters.push(`[${vi}:a]aresample=${SR},pan=stereo|c0=c0|c1=c0,apad,atrim=0:${durationS.toFixed(2)},asplit=2[vo][vsc]`);
    mixIn.push('[vo]');
  }
  if (music && fs.existsSync(music)) {
    const mi = add(music);
    const vol = audio.musicVolume ?? 0.5;
    // music sits at "half" loudness relative to voice: -6 dB per halving, plus base -10 dB bed level
    const gainDb = -10 + 20 * Math.log10(Math.max(0.01, vol) / 0.5) - 6;
    let src = `[${mi}:a]aresample=${SR},aloop=loop=-1:size=2e9,atrim=0:${durationS.toFixed(2)}`;
    if (audio.loop) { // seamless: the last second blends into the music that precedes the first one
      const X = 1.2, A = 4, D = durationS;
      filters.push(`[${mi}:a]aresample=${SR},aloop=loop=-1:size=2e9,atrim=0:${(D + A + 1).toFixed(2)},asplit[la][lb]`, `[la]atrim=${A}:${A + D},asetpts=PTS-STARTPTS,afade=t=out:st=${D - X}:d=${X}[lm]`, `[lb]atrim=${A - X}:${A},asetpts=PTS-STARTPTS,afade=t=in:d=${X},adelay=${Math.round((D - X) * 1000)}:all=1[lp]`, `[lm][lp]amix=inputs=2:normalize=0,atrim=0:${D}[lx]`);
      src = '[lx]anull';
    }
    filters.push(`${src},volume=${gainDb.toFixed(1)}dB${audio.loop ? '' : `,afade=t=out:st=${Math.max(0, durationS - 2).toFixed(2)}:d=2`}[mraw]`);
    if (mixIn.length && audio.duck !== false) { filters.push('[mraw][vsc]sidechaincompress=threshold=0.04:ratio=6:attack=40:release=500[mus]'); }
    else { filters.push('[mraw]anull[mus]'); if (mixIn.length) filters.push('[vsc]anullsink'); }
    mixIn.push('[mus]');
  } else if (mixIn.length) filters.push('[vsc]anullsink');
  const sfxDir = path.join(projectDir, 'audio', 'sfx'); fs.mkdirSync(sfxDir, { recursive: true });
  (audio.sfx || []).forEach((s, j) => {
    const si = add(sfxFile(s.name, sfxDir));
    const ms = Math.max(0, Math.round(s.t * 1000));
    filters.push(`[${si}:a]aresample=${SR},pan=stereo|c0=c0|c1=c0,volume=${s.volume ?? 0.55},adelay=${ms}|${ms}[s${j}]`);
    mixIn.push(`[s${j}]`);
  });
  if (!mixIn.length) { fs.copyFileSync(video, out); return out; }
  filters.push(`${mixIn.join('')}amix=inputs=${mixIn.length}:normalize=0:duration=longest,atrim=0:${durationS.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[aout]`);
  ff([...inputs, '-filter_complex', filters.join(';'), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', String(SR), '-t', durationS.toFixed(2), '-movflags', '+faststart', out]);
  return out;
}

// per-frame loudness envelope of the voice (0..1) for lip-sync
export function voiceEnvelope(file, fps, frames) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  const buf = r.stdout, n = buf.length / 2, per = 8000 / fps, env = new Array(frames).fill(0);
  for (let f = 0; f < frames; f++) {
    let s = 0, c = 0;
    for (let i = Math.floor(f * per); i < Math.min(n, Math.floor((f + 1) * per)); i++) { const v = buf.readInt16LE(i * 2) / 32768; s += v * v; c++; }
    env[f] = c ? Math.sqrt(s / c) : 0;
  }
  const sorted = [...env].filter((x) => x > 0.005).sort((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 1;
  return env.map((v) => +Math.min(1, v / (p95 || 1)).toFixed(2));
}

// ------------------------------------------------------------------ cli
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = args(process.argv.slice(2)), cmd = o._[0];
  try {
    if (cmd === 'tts') cmdTts(o);
    else if (cmd === 'split') cmdSplit(o);
    else if (cmd === 'music') cmdMusic(o);
    else if (cmd === 'voices') console.log(listVoices());
    else if (cmd === 'sfx') { const d = path.resolve(o.out || '.'); fs.mkdirSync(d, { recursive: true }); SFX_NAMES.forEach((n) => sfxFile(n, d)); console.log('sfx ->', d); }
    else console.log('usage: node audio.mjs tts|split|music|voices|sfx ... (see header)');
  } catch (e) { console.error(e.message); process.exit(1); }
}
