// ink25d.js — runtime. Two looks share one engine:
//   style "cartoon" (default): clean bold-outline characters with cel shading, standing
//     on a textured ground plane in real 3D perspective, gradient sky, distance fog,
//     cast shadows and depth-of-field blur on far scenery.
//   style "ink": flat ink-on-paper cut-outs with line boil, hatching and paper grain.
// Every frame is a pure function of time: window.__frame(i) -> JPEG data URL.
import { QUALITY } from './nature.js';
import * as THREE from 'three';
import { PAL, col, Ink, G, EASE, clamp, smooth, hashStr, mulberry, sampleKeys, measure, wrapText, setFont, shade } from './ink.js';
import { PROPS, SETS } from './library.js';
import { drawCharacter, CHAR_SIZE } from './character.js';
import { drawCartoon, CARTOON_SIZE } from './cartoon.js';
import { SETS3D, groundCanvas, skyCanvas } from './world.js';
import { createLook, resolveLight } from './look.js';
import './city.js';
import { buildWorld3D, makeModel, isBuilt, M as METRE } from './world3d.js';
let CUT_TINT = '#f7f2ea'; // colour the 2D cut-outs are multiplied by inside 3D worlds (light preset: cutTint)
let CAM3 = null; // free-camera keys of the scene being built
let IN3D = false; // the scene being built is a real 3D world

const FOV = 35;
const D0 = 5 / Math.tan(((FOV / 2) * Math.PI) / 180); // camera distance: 10 units visible at z=0
let FLOOR = -3.2;
const BOIL_EVERY = 3;

let spec, W, H, FPS, PXU, renderer, camera, VW, CLEAN, INK_COLOR;
const images = {};
const cache = new Map();
const hw = (z) => (VW * (D0 - z)) / D0;
const hh = (z) => (5 * (D0 - z)) / D0;
const ENV = { hw, hh, FLOOR };
let LOOK = null; // post pass (bloom, grade, vignette) for the cartoon style; see look.js
let SHADOW = { yaw: -0.75, opacity: 0.22, length: 0.7 }; // per scene, from its light preset

// ---------------------------------------------------------------- layers
function layerType(d) {
  if (d.type) return d.type;
  if (d.preset || d.character) return 'character';
  if (d.kind) return 'prop';
  if (d.text != null) return 'text';
  if (d.src) return 'image';
  return 'prop';
}

function textBox(d) {
  const size = d.size || 0.7;
  const maxW = d.maxWidth || hw(d.z || 0) * 1.7;
  const lines = wrapText(d.text, size, maxW);
  const tw = Math.max(...lines.map((l) => measure(l, size)));
  const boxed = d.box && d.box !== 'none';
  const padX = boxed ? 0.55 : 0.2, padY = boxed ? 0.4 : 0.15;
  return { w: tw + padX * 2, h: lines.length * size * 1.25 + padY * 2, lines, size };
}

function drawText(k, d, st, box) {
  const words = d.text.split(/\s+/).filter(Boolean).length;
  let shown = Infinity;
  if (d.reveal === 'words' || d.reveal === 'type') {
    const dur = d.revealDur ?? Math.min(2, words * 0.14);
    const p = clamp((st.t || 0) / Math.max(0.01, dur), 0, 1);
    shown = d.reveal === 'words' ? Math.ceil(p * words) : Math.ceil(p * d.text.length);
  }
  const style = d.box || 'none';
  const shadowOf = (pts) => k.fill(pts.map(([x, y]) => [x + 0.09, y - 0.13]), '#000', { alpha: 0.22 });
  const bannerPts = [[-box.w / 2, -box.h / 2 + 0.05], [box.w / 2, -box.h / 2], [box.w / 2 - 0.25, 0], [box.w / 2, box.h / 2 - 0.05], [-box.w / 2, box.h / 2], [-box.w / 2 + 0.25, 0]];
  if (CLEAN && style === 'label') shadowOf(G.rrect(-box.w / 2 + 0.05, -box.h / 2 + 0.05, box.w - 0.1, box.h - 0.1, 0.25));
  if (CLEAN && style === 'banner') shadowOf(bannerPts);
  if (style === 'label') k.shape(G.rrect(-box.w / 2 + 0.05, -box.h / 2 + 0.05, box.w - 0.1, box.h - 0.1, CLEAN ? 0.25 : 0), d.bg || 'white', { w: 0.06, flat: true });
  if (style === 'banner') k.shape(bannerPts, d.bg || 'red', { w: 0.06, flat: true });
  let wi = 0, ci = 0;
  box.lines.forEach((line, i) => {
    const y = ((box.lines.length - 1) / 2 - i) * box.size * 1.25;
    let txt = line;
    if (d.reveal === 'words' && CLEAN) { // each word pops in with a little overshoot
      const ws = line.split(' '), sp = measure(' ', box.size), dur = d.revealDur ?? Math.min(2, words * 0.14);
      let xw = d.align === 'left' ? -box.w / 2 + 0.3 : -measure(line, box.size) / 2;
      const outl = style === 'banner' || style === 'none';
      for (const w of ws) {
        const ww = measure(w, box.size), q = clamp(((st.t || 0) - (wi / Math.max(1, words)) * dur) / 0.2, 0, 1); wi++;
        if (q > 0) {
          const [cx, cy] = k.px([xw + ww / 2, y]), s = EASE.back(q);
          k.c.save(); k.c.translate(cx, cy); k.c.scale(s, s); k.c.translate(-cx, -cy);
          k.text(w, xw, y, { size: box.size, align: 'left', color: d.color || (outl ? 'white' : 'ink'), stroke: d.stroke ?? (outl ? 0.12 : undefined) });
          k.c.restore();
        }
        xw += ww + sp;
      }
      return;
    }
    if (d.reveal === 'words') { const ws = line.split(' '); const n = clamp(shown - wi, 0, ws.length); txt = ws.slice(0, n).join(' '); wi += ws.length; }
    if (d.reveal === 'type') { const n = clamp(shown - ci, 0, line.length); txt = line.slice(0, n); ci += line.length + 1; }
    const lw = measure(line, box.size);
    const x0 = d.align === 'left' ? -box.w / 2 + 0.3 : -lw / 2;
    if (style === 'marker' && txt) k.fill(G.rect(x0 - 0.12, y - box.size * 0.42, measure(txt, box.size) + 0.24, box.size * 0.8), d.bg || 'mustard', { mis: 0.4, alpha: 0.9 });
    const outlined = style === 'banner' || (CLEAN && style === 'none');
    if (txt) k.text(txt, x0, y, { size: box.size, align: 'left', color: d.color || (outlined ? 'white' : 'ink'), stroke: d.stroke ?? (outlined ? 0.12 : undefined) });
  });
}

let HEIGHT = null;
// grass and trees leave room for what is built: plan rectangles [x0, x1, z0, z1] (m) of every still model in the scenes that share this land
const plans = new Map();
function keepOut(bg) {
  const out = [], own = spec.models || {}, same = (b) => b && b.world === bg.world && (b.seed || 7) === (bg.seed || 7);
  for (const S of spec.scenes) if (same(S.bg)) for (const d of S.layers || []) {
    if (!d.model || !isBuilt(d, own) || d.move || d.clear === false || ['animal', 'smoke', 'light', 'tree', 'flowers', 'text', 'fence'].includes(d.model)) continue;
    const { x = 0, z = 0, ry = 0, scale = 1, ...key } = d, id = JSON.stringify(key); if (!plans.has(id)) plans.set(id, makeModel({ ...key }, FLOOR, own).footprint());
    const f = plans.get(id), a = (ry * Math.PI) / 180, X = [], Z = []; if (f.h < 0.12) continue;
    for (const u of [f.x0, f.x1]) for (const v of [f.z0, f.z1]) { X.push(x / METRE + scale * (u * Math.cos(a) + v * Math.sin(a))); Z.push(z / METRE + scale * (-u * Math.sin(a) + v * Math.cos(a))); }
    const r = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)].map((v) => +v.toFixed(2)); if (!out.some((q) => q.join() === r.join())) out.push(r);
  }
  return [...out, ...(bg.keep || [])].sort((a, b) => a[0] - b[0] || a[2] - b[2]);
}
function makeLayer(d, idx, sceneSeed) {
  if (d.model) { // a 3D object (car, traffic light) in a 3D world
    const own = spec.models || {}, mdl = makeModel(d, FLOOR, own);
    if (HEIGHT && isBuilt(d, own) && d.y == null) d = { ...d, y: FLOOR + HEIGHT((d.x ?? 0) / METRE, (d.z ?? 0) / METRE) * METRE };
    return { d, type: 'model', model: mdl, mesh: mdl.group, tex: [], canv: [], id: d.id || 'model-' + idx, seed: idx, box: { w: 1, h: 1 }, anchor: 'bottom' };
  }
  if (d.video) { // a film on a screen: render.mjs turns the mp4 into numbered frames; plays from video time `t0`
    const c = document.createElement('canvas'); const asp = d.screen ? W / H : d.w / d.h; c.width = Math.round(asp < 1 ? 1920 * asp : 1920); c.height = Math.round(asp < 1 ? 1920 : 1920 / asp); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const w = d.screen ? VW * 2 : d.w, h = d.screen ? 10 : d.h;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false, transparent: !!d.screen, depthTest: !d.screen })); if (d.screen) mesh.renderOrder = -50; mesh.userData.noAO = true;
    return { d, type: 'video', mesh, tex: [t], canv: [c], id: d.id || 'video-' + idx, seed: idx, screen: !!d.screen, box: { w, h }, anchor: 'center' };
  }
  const type = layerType(d);
  let box, anchor = 'bottom', animated = false, draw;
  if (type === 'character') {
    box = CLEAN ? { ...CARTOON_SIZE } : { ...CHAR_SIZE }; animated = true;
    draw = CLEAN ? (k, st) => drawCartoon(k, d, st) : (k, st) => drawCharacter(k, d, st);
  } else if (type === 'prop') {
    const P = PROPS[d.kind];
    if (!P) { console.warn('unknown prop', d.kind); box = { w: 1, h: 1 }; anchor = 'center'; draw = (k) => k.text('?', 0, 0, { size: 0.8, color: 'red' }); }
    else { box = P.size ? P.size(d) : { w: P.w, h: P.h }; anchor = P.anchor || 'bottom'; animated = !!P.animated; draw = (k, st) => P.draw(k, d, st, box); }
  } else if (type === 'text') {
    box = textBox(d); anchor = 'center'; animated = d.reveal === 'words' || d.reveal === 'type';
    draw = (k, st) => drawText(k, d, st, box);
  } else if (type === 'image') {
    const img = images[d.src]; const ar = img ? img.width / img.height : 1;
    const h = d.h || 3; box = { w: h * ar, h }; anchor = d.anchor || 'bottom';
    draw = (k) => {
      if (!img) return;
      const [x, y] = k.px([-box.w / 2, anchor === 'bottom' ? box.h : box.h / 2]);
      k.c.drawImage(img, x, y, box.w * k.u, box.h * k.u);
      if (d.frame) k.line(anchor === 'bottom' ? G.rect(-box.w / 2, 0, box.w, box.h) : G.crect(0, 0, box.w, box.h), { closed: true, w: 0.07 });
    };
  }
  if (d.anchor) anchor = d.anchor;
  const flat = !!d.flat; // lies on the ground (sidewalks, road markings)
  if (flat) anchor = 'center';
  // titles/labels are fixed to the screen by default (camera moves don't crop them)
  const screen = type === 'text' ? d.screen !== false : !!d.screen;
  const z0 = screen ? 0 : d.z ?? 0, mag = D0 / Math.max(0.5, D0 - z0);
  const blurAmt = CLEAN && !screen && !flat && !IN3D && d.blur !== false ? (d.blur ?? clamp((-z0 - 5) * 0.045, 0, 2.2)) : 0;
  const pad = 0.3 + blurAmt * 0.5, bw = box.w + pad * 2, bh = box.h + pad * 2;
  // in 3D worlds the drawing gets the resolution of its closest shot, so close-ups stay sharp
  let ppu = PXU * mag;
  if (IN3D && !screen) { ppu = PXU * 1.5; if (CAM3) { ppu = 40; for (const k of CAM3) for (const q of [d, ...(d.move || [])]) { const e = Math.max(3, Math.hypot(k.pos[0] - (q.x ?? d.x ?? 0), k.pos[1] - (q.y ?? d.y ?? FLOOR) - 1.8, k.pos[2] - (q.z ?? d.z ?? 0))); ppu = Math.max(ppu, (H / 2 / (e * Math.tan(((k.fov ?? FOV) * Math.PI) / 360))) * 1.5); } } }
  const cap = IN3D ? 3072 : 2048, u = Math.max(6, Math.min(ppu * (d.scale || 1), cap / bw, cap / bh));
  const cw = Math.ceil(bw * u), ch = Math.ceil(bh * u);
  const variants = animated || CLEAN || spec.boil === false ? 1 : 3;
  const canv = [], tex = [];
  for (let i = 0; i < variants; i++) {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    canv.push(c); tex.push(t);
  }
  const geo = new THREE.PlaneGeometry(bw, bh);
  if (anchor === 'bottom') geo.translate(0, bh / 2 - pad, 0);
  const mat = new THREE.MeshBasicMaterial({ map: tex[0], transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: true });
  const mesh = new THREE.Mesh(geo, mat);
  // flat decals sit on the ground under everything; side facades (ry) are drawn behind whatever stands in the street
  mesh.renderOrder = flat ? -8000 + (d.order || 0) + idx * 0.01 : d.ry ? -3000 + z0 * 0.5 + idx * 0.001 : z0 * 100 + idx * 0.01;
  if (flat) mesh.rotation.x = -Math.PI / 2;
  if (IN3D && !screen) { // a cut-out standing in a real 3D world: depth-tested, casts a real shadow, turns to face the camera
    mat.depthTest = true; mat.depthWrite = true; mat.alphaTest = 0.5; mat.transparent = false; mat.alphaToCoverage = true;
    mesh.renderOrder = 0; mesh.castShadow = type !== 'text';
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex[0], alphaTest: 0.5 });
    if (type !== 'text') {
      // sit the flat drawing in the scene's light: tinted like the daylight, a touch darker towards the feet
      // (as real bounce light does), so it reads as standing in the street rather than pasted on top
      const pos = geo.attributes.position, ys = [];
      for (let i = 0; i < pos.count; i++) ys.push(pos.getY(i));
      const y0 = Math.min(...ys), y1 = Math.max(...ys), cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { const f = 0.84 + 0.16 * clamp((pos.getY(i) - y0) / Math.max(1e-6, y1 - y0) * 1.6, 0, 1); cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = f; }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      mat.vertexColors = true; mat.color.set(CUT_TINT);
    }
  }
  if (d.ry) mesh.rotation.y = (d.ry * Math.PI) / 180;
  const id = d.id || `${type}-${d.kind || d.preset || ''}-${idx}`;
  // depth of field: far scenery is drawn slightly blurred (cartoon style)
  const blur = blurAmt;
  const L = { d, type, flat, in3d: IN3D && !screen, box, anchor, animated, draw, canv, tex, drawn: new Array(variants).fill(false), mesh, u, pad, id, seed: (hashStr(id) ^ sceneSeed) >>> 0, lastKey: null, blur, screen };
  // cast shadow on the ground (cartoon style): the layer's own silhouette laid flat + a contact blob
  const grounded = !screen && anchor === 'bottom' && type !== 'text' && Math.abs((d.y ?? FLOOR) - FLOOR) < 0.25;
  if (CLEAN && !IN3D && grounded && !flat && !d.ry && d.shadow !== false && !['ground', 'floor', 'road', 'wall', 'hills', 'mesa', 'water', 'wash', 'skyline'].includes(d.kind)) {
    const smat = new THREE.MeshBasicMaterial({ map: tex[0], color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false, depthTest: false, toneMapped: false, fog: true });
    const sh = new THREE.Mesh(geo, smat);
    sh.rotation.order = 'YXZ'; sh.rotation.y = SHADOW.yaw; sh.rotation.x = -Math.PI / 2;
    sh.renderOrder = -5000 + z0;
    L.shadow = sh; L.shOp = SHADOW.opacity; L.shLen = SHADOW.length;
    const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false, toneMapped: false }));
    blob.rotation.x = -Math.PI / 2; blob.renderOrder = -4999 + z0;
    L.blob = blob; L.blobR = Math.min(box.w * 0.42, type === 'character' ? 0.75 : box.w * 0.45);
  }
  // in real 3D worlds a soft contact shadow under the feet (the sun shadow alone leaves them floating)
  if (IN3D && !screen && !flat && type === 'character' && d.shadow !== false) {
    const cb = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    cb.rotation.x = -Math.PI / 2;
    L.cblob = cb; L.cblobR = Math.min(box.w * 0.4, 0.7);
  }
  return L;
}

let _blob;
function blobTexture() {
  if (_blob) return _blob;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _blob = new THREE.CanvasTexture(c); return _blob;
}

function redraw(L, vi, st) {
  const c = L.canv[vi], ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const oy = L.anchor === 'bottom' ? c.height - L.pad * L.u : c.height / 2;
  const k = new Ink(ctx, { u: L.u, ox: c.width / 2, oy, seed: L.seed + vi * 7919, wobble: spec.wobble ?? 1, clean: CLEAN, ink: INK_COLOR });
  L.draw(k, st);
  if (L.blur > 0.05) {
    const tmp = blurScratch(c.width, c.height); const tx = tmp.getContext('2d');
    tx.clearRect(0, 0, tmp.width, tmp.height); tx.drawImage(c, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height); ctx.filter = `blur(${(L.blur * L.u) / 25}px)`;
    ctx.drawImage(tmp, 0, 0, c.width, c.height, 0, 0, c.width, c.height); ctx.filter = 'none';
  }
  L.tex[vi].needsUpdate = true;
  L.drawn[vi] = true;
}
let _scratch;
function blurScratch(w, h) {
  if (!_scratch || _scratch.width < w || _scratch.height < h) { _scratch = document.createElement('canvas'); _scratch.width = Math.max(w, _scratch?.width || 0); _scratch.height = Math.max(h, _scratch?.height || 0); }
  return _scratch;
}

function windowsOf(list) { return (list || []).map((w) => (Array.isArray(w) ? w : [w, Infinity])); }

function talkAmp(d, ts, tAbs, frame) {
  if (!d.talk) return 0;
  const wins = d.talk === true ? [[-1, Infinity]] : windowsOf(d.talk);
  if (!wins.some(([a, b]) => ts >= a && ts <= b)) return 0;
  const env = spec.__env;
  const f2 = frame - (frame % 2); // mouth changes on twos
  let a = env ? env[Math.min(env.length - 1, f2)] || 0 : 0.5 + 0.5 * Math.sin(f2 / FPS * 19) * Math.sin(f2 / FPS * 7.3);
  if (!env && d.talk !== true) a = Math.max(0.2, a);
  return a < 0.12 ? 0 : a < 0.42 ? 0.45 : 1; // 3-step cartoon mouth
}

function timeline(list, single, ts, key) {
  const arr = list ? list : single != null ? [{ t: 0, [key]: single }] : [];
  let cur = null, prev = null, tk = 0;
  for (const it of arr) if (it.t <= ts) { prev = cur; cur = it[key]; tk = it.t; }
  return { cur, prev, since: ts - tk };
}

const LOOP_POSES = new Set(['wave', 'cheer', 'explain']);

// films: frames are fetched just before they are needed
const films = new Map();
function videoFrame(d, t) { return clamp(Math.floor((t - d.t0) * (d.fps || 30) + 1e-4), 0, d.count - 1) + 1; }
async function loadFilms(t) {
  const sc = spec.scenes[sceneIndexAt(t)];
  for (const d of sc.layers || []) if (d.video) {
    const n = videoFrame(d, t), key = `${d.video}/${n}`; if (films.has(key)) continue;
    const im = new Image(); im.src = `/project/${d.video}/${String(n).padStart(4, '0')}.jpg`; await im.decode(); films.set(key, im);
    while (films.size > 8) films.delete(films.keys().next().value);
  }
}

function updateLayer(L, ts, tAbs, frame) {
  if (L.type === 'model') {
    const d = L.d, at = d.at ?? Math.min(0, ts), until = d.until ?? Infinity;
    L.mesh.visible = ts >= at && ts <= until;
    const base = { x: d.x ?? 0, y: d.y ?? FLOOR, z: d.z ?? 0, ry: d.ry ?? 0, rx: d.rx ?? 0, rz: d.rz ?? 0, scale: d.scale ?? 1 };
    const p = sampleKeys(d.move, ts, base);
    L.mesh.position.set(p.x, p.y, p.z); L.mesh.rotation.set((p.rx * Math.PI) / 180, (p.ry * Math.PI) / 180, (p.rz * Math.PI) / 180, 'YXZ'); L.mesh.scale.setScalar(p.scale);
    L.model.update({ x: p.x, z: p.z, ts, dt: 1 / FPS });
    return;
  }
  if (L.type === 'video') {
    const d = L.d, p = sampleKeys(d.move, ts, { x: d.x ?? 0, y: d.y ?? 0, z: d.z ?? 0, opacity: d.opacity ?? 1 });
    L.mesh.visible = ts >= (d.at ?? -1e9) && p.opacity > 0; L.mesh.position.set(p.x, p.y, d.screen ? 0 : p.z); L.mesh.material.opacity = p.opacity;
    const n = videoFrame(d, tAbs), on = tAbs >= d.t0, age = tAbs - d.t0, key = `${n}|${on}|${age < 0.6 ? frame : ''}`; if (key === L.lastKey || !L.mesh.visible) return; L.lastKey = key;
    const c = L.canv[0], x = c.getContext('2d'), im = films.get(`${d.video}/${n}`); const cw = c.width, ch = c.height; x.globalAlpha = 1; x.fillStyle = '#0b0c12'; x.fillRect(0, 0, cw, ch);
    if (on && im) { x.globalAlpha = clamp(age / 0.25, 0, 1); const k = Math.max(cw / im.width, ch / im.height); x.drawImage(im, (cw - im.width * k) / 2, (ch - im.height * k) / 2, im.width * k, im.height * k); }
    const a = on ? clamp(1 - age / 0.45, 0, 1) : 1; // play button, vanishing as it starts
    if (a > 0 && d.button !== false) { x.save(); x.translate(cw / 2 - 540, ch / 2 - 960); const s = 1 + (1 - a) * 0.5; x.globalAlpha = a; x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.arc(540, 960, 230 * s, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(540 - 80 * s, 960 - 120 * s); x.lineTo(540 + 130 * s, 960); x.lineTo(540 - 80 * s, 960 + 120 * s); x.fill(); x.restore(); }
    x.globalAlpha = 1; L.tex[0].needsUpdate = true; return;
  }
  const d = L.d, isText = L.type === 'text' && CLEAN;
  // titles animate in by default (also at the start of a scene) and leave just before the scene ends
  const at = d.at ?? (isText ? 0.15 : Math.min(0, ts));
  const until = d.until ?? (isText && d.stay !== true && L.sceneDur ? Math.max(at + 0.6, L.sceneDur - 0.35) : Infinity);
  const enter = d.enter || (isText ? 'bounce' : at > 0 ? 'pop' : 'none'), exit = d.exit || (until < Infinity ? 'pop' : 'none');
  const ED = d.enterDur ?? 0.45, XD = d.exitDur ?? 0.35;
  const visible = ts >= at && ts <= until + (exit !== 'none' ? XD : 0);
  L.mesh.visible = visible;
  if (L.shadow) { L.shadow.visible = visible; L.blob.visible = visible; }
  if (L.cblob) L.cblob.visible = visible;
  if (!visible) return;
  const isChar = L.type === 'character';
  const baseY = d.y ?? (L.anchor === 'bottom' || L.flat ? FLOOR : 0);
  const base = { x: d.x ?? 0, y: baseY, z: d.z ?? 0, scale: d.scale ?? 1, rot: d.rot ?? 0, opacity: d.opacity ?? 1 };
  let { x, y, z, scale, rot, opacity } = sampleKeys(d.move, ts, base);
  let sx = 1, sy = 1;
  const ph = (L.seed % 1000) / 159;
  const idle = d.idle ?? (isText && d.box && d.box !== 'none' ? 'breathe' : null);
  switch (idle) {
    case 'breathe': { const s = 1 + Math.sin(tAbs * 2.4 + ph) * 0.018; sx *= s; sy *= s; rot += Math.sin(tAbs * 1.3 + ph) * 0.7; break; }
    case 'float': y += Math.sin(tAbs * 2 + ph) * 0.12; break;
    case 'bob': y += Math.abs(Math.sin(tAbs * 3 + ph)) * 0.15; break;
    case 'sway': rot += Math.sin(tAbs * 1.6 + ph) * 4; break;
    case 'spin': rot += tAbs * 40; break;
    case 'pulse': { const s = 1 + Math.sin(tAbs * 4 + ph) * 0.06; sx *= s; sy *= s; break; }
    case 'drift': x += ((tAbs * 0.12 + ph) % 4) - 2; break;
    case 'shake': x += Math.sin(tAbs * 40) * 0.05; break;
  }
  const fx = (kind, q, out) => {
    const e = out ? 1 - q : q;
    switch (kind) {
      case 'pop': // squash & stretch: grows tall first, then settles
        if (out) { const s = EASE.in(e); sx *= s; sy *= s; }
        else { sy *= EASE.back(e); sx *= EASE.back(clamp(e * 1.25 - 0.25, 0, 1)); }
        break;
      case 'bounce': // pop + a little wobble, for titles
        if (out) { const s = EASE.in(e); sx *= s; sy *= s; }
        else { sy *= EASE.back(e); sx *= EASE.back(clamp(e * 1.25 - 0.25, 0, 1)); rot += (1 - e) * Math.sin(e * 14) * 7; }
        break;
      case 'fade': opacity *= e; break;
      case 'drop': y += (1 - (out ? e : EASE.bounce(e))) * 7; break;
      case 'rise': y -= (1 - EASE.out(e)) * 3; opacity *= e; break;
      case 'slide-left': x -= (1 - EASE.out(e)) * (hw(z) * 2 + 3); break;
      case 'slide-right': x += (1 - EASE.out(e)) * (hw(z) * 2 + 3); break;
      case 'grow': sy *= EASE.out(e); break;
      case 'spin': rot += (1 - EASE.out(e)) * -200; sx *= EASE.out(e); sy *= EASE.out(e); break;
    }
  };
  if (enter !== 'none' && ts < at + ED) fx(enter, clamp((ts - at) / ED, 0, 1), false);
  if (exit !== 'none' && ts > until) fx(exit, clamp((ts - until) / XD, 0, 1), true);

  let face = d.face || 'right';
  let st = { t: ts - at, tScene: ts, frame };
  let key = null;
  if (isChar) {
    const pose = timeline(d.poses, d.pose || 'idle', ts, 'pose');
    const expr = timeline(d.exprs, d.expr || 'neutral', ts, 'expr');
    const ahead = sampleKeys(d.move, ts + 0.05, base), behind = sampleKeys(d.move, ts - 0.05, base);
    const vx = (ahead.x - behind.x) / 0.1, vz = (ahead.z - behind.z) / 0.1;
    const speed = Math.hypot(vx, vz);
    const moving = speed > 0.25 || pose.cur === 'walk' || pose.cur === 'run';
    if (face === 'auto') face = vx < -0.25 ? 'left' : vx > 0.25 ? 'right' : (d.faceIdle || 'right');
    const h = L.seed % 1000, period = 3.1 + (h % 13) / 10;
    const t2 = (frame - (frame % 2)) / FPS; // animate on twos
    const running = pose.cur === 'run' || speed > 4;
    st = {
      ...st, t: t2, pose: pose.cur || 'idle', prevPose: pose.prev, blend: clamp(pose.since / 0.3, 0, 1),
      expr: expr.cur || 'neutral', mouth: talkAmp(d, ts, tAbs, frame + LOOPF), sweat: d.sweat,
      moving, running, walkPhase: moving ? Math.floor(t2 * (running ? 2.6 : 1.7) * 12) / 12 : 0,
      blink: ((((tAbs + h / 97) % period) + period) % period) < 0.13,
    };
    // acting on top of the drawing: a small 'take' when the expression changes, a settle on pose changes,
    // a gentle sway while speaking and eyes that dart now and then
    if (expr.prev != null && expr.since < 0.3) { const k2 = Math.sin((Math.PI * expr.since) / 0.3) * (expr.cur === 'surprised' ? 0.09 : 0.04); sy *= 1 + k2; sx *= 1 - k2 * 0.5; }
    if (pose.prev != null && pose.since < 0.25) sy *= 1 - 0.035 * Math.sin((Math.PI * pose.since) / 0.25);
    const speaking = d.talk && (d.talk === true || windowsOf(d.talk).some(([a, b]) => ts >= a && ts <= b));
    if (speaking && !moving) { rot += Math.sin(tAbs * 2.2 + ph) * 1.1; sy *= 1 + st.mouth * 0.012; }
    const dart = ((Math.floor(tAbs / 1.9 + h / 37) % 5) + 5) % 5;
    st.look = dart === 1 ? -0.03 : dart === 3 ? 0.025 : 0;
    key = [st.pose, st.prevPose, Math.round(st.blend * 6), st.expr, st.mouth, st.blink, st.walkPhase, st.look,
      LOOP_POSES.has(st.pose) || (st.prevPose && st.blend < 1) ? frame >> 1 : 0, Math.floor(t2 * 5)].join('|');
  } else if (L.animated) {
    key = String(frame >> 1);
    st.t = (frame - (frame % 2)) / FPS - (d.at ?? 0);
  }
  L.mesh.position.set(x, L.flat ? y + 0.004 : y, L.screen ? 0 : z);
  L.mesh.rotation.z = (rot * Math.PI) / 180;
  if (L.in3d && !L.flat && d.ry == null) { L.mesh.rotation.order = 'YXZ'; L.mesh.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z); }
  const mirror = (face === 'left' ? -1 : 1) * (d.flip ? -1 : 1);
  L.mesh.scale.set(scale * sx * mirror, scale * sy, 1);
  L.mesh.material.opacity = clamp(opacity, 0, 1);
  if (L.shadow) {
    const lift = Math.max(0, y - baseY);
    L.shadow.position.set(x, FLOOR + 0.005, z);
    L.shadow.scale.set(scale * sx * mirror, scale * sy * L.shLen, 1);
    L.shadow.material.opacity = L.shOp * clamp(opacity, 0, 1) * clamp(1 - lift / 3, 0, 1);
    L.blob.position.set(x, FLOOR + 0.01, z + 0.05);
    const br = L.blobR * scale * sx * (1 - clamp(lift / 4, 0, 0.6));
    L.blob.scale.set(br, br * 0.45, 1);
    L.blob.material.opacity = 0.33 * clamp(opacity, 0, 1) * clamp(1 - lift / 4, 0.2, 1);
  }
  if (L.cblob) {
    const ground = Math.min(y, baseY), lift = Math.max(0, y - ground);
    L.cblob.position.set(x, ground + 0.02, z);
    const br = L.cblobR * scale * (1 - clamp(lift / 4, 0, 0.5));
    L.cblob.scale.set(br, br * 0.55, 1);
    L.cblob.material.opacity = 0.5 * clamp(opacity, 0, 1) * clamp(1 - lift / 3, 0.15, 1);
  }
  if (L.animated) {
    if (key !== L.lastKey) { redraw(L, 0, st); L.lastKey = key; }
  } else {
    const vi = CLEAN || spec.boil === false ? 0 : Math.min(Math.floor(frame / BOIL_EVERY) % 3, L.canv.length - 1);
    if (!L.drawn[vi]) redraw(L, vi, st);
    L.mesh.material.map = L.tex[vi];
    if (L.shadow) L.shadow.material.map = L.tex[vi];
  }
}

// ---------------------------------------------------------------- scenes
function paperTexture(color, seed) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const x = c.getContext('2d'); x.fillStyle = col(color); x.fillRect(0, 0, 1024, 1024);
  const r = mulberry(seed);
  for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'; x.fillRect(r() * 1024, r() * 1024, 1 + r() * 3, 1 + r() * 3); }
  x.strokeStyle = 'rgba(120,90,50,0.09)'; x.lineWidth = 1;
  for (let i = 0; i < 160; i++) { const a = r() * 1024, b = r() * 1024, l = 10 + r() * 40, ang = r() * 6.3; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(ang) * l * 0.6 + 6, b + Math.sin(ang) * l * 0.6, a + Math.cos(ang) * l, b + Math.sin(ang) * l); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  return t;
}

function canvasTex(c, repeat) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); }
  return t;
}

// cartoon: sky backdrop + ground plane + fog
function buildWorld(scene, S, i, light) {
  const bg = typeof S.bg === 'string' ? { set: S.bg } : S.bg || {};
  const set = (SETS3D[bg.set] || SETS3D.studio)(ENV);
  // outdoor sets take the sky and haze of the scene's light preset (interiors keep their walls)
  const outdoor = !set.sky?.color, lit = outdoor && light?.sky && !bg.sky;
  const sky = { ...set.sky, ...(lit ? light.sky : {}), ...(bg.sky || {}) };
  const ground = { ...set.ground, ...(bg.ground || {}) };
  const horizon = sky.color || sky.horizon || '#dfe8ee';
  // sky
  const skyZ = -450;
  const skyC = sky.color ? (() => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = sky.color; x.fillRect(0, 0, 4, 4); return c; })() : skyCanvas(sky.top, sky.horizon, sky.clouds ?? 3, 5 + i);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(hw(skyZ) * 3.2, hh(skyZ) * 3.2), new THREE.MeshBasicMaterial({ map: canvasTex(skyC), depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
  back.position.set(0, 0, skyZ); back.renderOrder = -1e6; scene.add(back);
  // ground plane in real perspective
  const tile = ground.tile || 7, GW = 600, GD = 460;
  const gtex = canvasTex(groundCanvas(ground.type, ground.color), [GW / tile, GD / tile]);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), new THREE.MeshBasicMaterial({ map: gtex, depthWrite: false, depthTest: false, toneMapped: false, fog: true }));
  plane.rotation.x = -Math.PI / 2; plane.position.set(0, FLOOR, 12 - GD / 2); plane.renderOrder = -1e5; if (ground.type !== 'none') scene.add(plane);
  if (set.water) {
    const wc = document.createElement('canvas'); wc.width = wc.height = 512; const x = wc.getContext('2d');
    x.fillStyle = set.water.color; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 4;
    const r = mulberry(3); for (let k = 0; k < 60; k++) { const a = r() * 512, b = r() * 512; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 30 + r() * 40, b); x.stroke(); }
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(GW, 420), new THREE.MeshBasicMaterial({ map: canvasTex(wc, [GW / 10, 42]), depthWrite: false, depthTest: false, toneMapped: false, fog: true }));
    wp.rotation.x = -Math.PI / 2; wp.position.set(0, FLOOR + 0.002, set.water.z - 210); wp.renderOrder = -9e4; scene.add(wp);
  }
  // fog toward the horizon colour (interiors: none)
  const fog = bg.fog === false || set.fog === null ? null : { near: 28, far: 260, ...(set.fog || {}), ...(typeof bg.fog === 'object' ? bg.fog : {}) };
  if (fog) scene.fog = new THREE.Fog(new THREE.Color(fog.color || (lit && light.fog) || horizon), fog.near, fog.far);
  return { layers: set.layers || [], clear: horizon, outdoor };
}

function buildScene(i) {
  let S = spec.scenes[i]; if (S.loop) { S = { ...spec.scenes[0], loop: true, start: S.start, end: S.end }; i = 0; }
  const scene = new THREE.Scene();
  const seed = hashStr('scene' + i);
  let setLayers = [], clear, outdoor = false;
  const light = CLEAN ? resolveLight(spec.light, S.light) : null;
  if (light) SHADOW = { yaw: -0.75, opacity: 0.22, length: 0.7, ...(light.shadow || {}) };
  CUT_TINT = (light && light.cutTint) || '#f7f2ea';
  const bg3 = S.bg && typeof S.bg === 'object' && S.bg.world ? S.bg : null;
  IN3D = CLEAN && !!bg3; CAM3 = Array.isArray(S.camera) && S.camera.some((k) => k.pos) ? S.camera.filter((k) => k.pos) : null;
  let world3d = null, look = light;
  if (IN3D) {
    world3d = buildWorld3D(renderer, scene, { ...bg3, keepOut: keepOut(bg3) }, light, FLOOR); HEIGHT = world3d.height; clear = light.fog || '#cfe3f2'; outdoor = !world3d.indoor; look = world3d.look || light;
  } else if (CLEAN) {
    const w = buildWorld(scene, S, i, light); setLayers = w.layers; clear = w.clear; outdoor = w.outdoor;
  } else {
    const paper = S.bg?.paper || spec.paper || PAL.paper; clear = paper;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(hw(-60) * 4, hh(-60) * 4), new THREE.MeshBasicMaterial({ map: paperTexture(paper, 77 + i), depthWrite: false, depthTest: false, toneMapped: false }));
    back.position.z = -60; back.renderOrder = -1e6; scene.add(back);
    const setName = S.bg?.set || (typeof S.bg === 'string' ? S.bg : 'blank');
    setLayers = (SETS[setName] || SETS.blank)(ENV);
  }
  const ov = S.bg?.overrides || {};
  const hide = new Set(S.bg?.hide || []);
  setLayers = setLayers.filter((l) => !hide.has(l.kind)).map((l) => ({ ...l, ...(ov[l.kind] || {}) }));
  const defs = [...setLayers, ...(S.layers || [])];
  const layers = defs.map((d, idx) => makeLayer(d, idx, seed));
  layers.forEach((L) => { L.sceneDur = S.end - S.start; });
  const screenScene = new THREE.Scene();
  layers.forEach((L) => { (L.screen ? screenScene : scene).add(L.mesh); if (L.shadow) { scene.add(L.shadow); scene.add(L.blob); } if (L.cblob) scene.add(L.cblob); });
  IN3D = false;
  return { S, scene, screenScene, layers, world3d, start: S.start, end: S.end, clear, light: look, outdoor, sun: layers.find((L) => L.d.kind === 'sun' && !L.screen) };
}

function disposeScene(v) {
  v.scene.traverse((o) => { if (o.isLight && o.dispose) o.dispose(); if (o.userData.kit) o.geometry.dispose(); if (o.isMesh && !o.userData.shared) { o.geometry.dispose(); const m = o.material; if (m.map && m.map !== _blob) m.map.dispose(); m.dispose(); } });
  v.layers.forEach((L) => L.tex.forEach((t) => t.dispose()));
}

function getScene(i) {
  if (!cache.has(i)) cache.set(i, buildScene(i));
  for (const [k, v] of cache) if (k < i - 1 || k > i + 1) { disposeScene(v); cache.delete(k); }
  return cache.get(i);
}

function sceneIndexAt(t) {
  const sc = spec.scenes;
  for (let i = 0; i < sc.length; i++) if (t < sc[i].end) return i;
  return sc.length - 1;
}

function updateCamera(sc, ts) {
  const S = sc.S, dur = sc.end - sc.start;
  let keys = S.camera;
  if (keys && !Array.isArray(keys)) keys = [{ t: 0, ...(keys.from || {}) }, { t: 'end', ease: keys.ease, ...(keys.to || {}) }];
  if (!keys) { const dir = hashStr('cam' + sc.start) % 2 ? 1 : -1; keys = [{ t: 0, zoom: 1, yaw: -2 * dir }, { t: 'end', zoom: 1.07, yaw: 2 * dir }]; }
  keys = keys.map((k) => ({ ...k, t: k.t === 'end' ? dur : k.t }));
  if (keys.some((k) => k.pos || k.px != null)) { // free camera: { t, pos: [x, y, z], look: [x, y, z], fov }
    const flat = keys.map((k) => { const o = { ...k }; if (k.pos) [o.px, o.py, o.pz] = k.pos; if (k.look) [o.lx, o.ly, o.lz] = k.look; delete o.pos; delete o.look; return o; });
    const c = sampleKeys(flat, ts, { px: 0, py: 0, pz: D0, lx: 0, ly: 0, lz: 0, fov: FOV, roll: 0 });
    let ox = 0, oy = 0, zoom = 1;
    for (const s of S.shake || []) { const q = (ts - s.t) / (s.dur || 0.4); if (q >= 0 && q <= 1) { const a = (s.amp || 0.15) * (1 - q); ox += Math.sin(ts * 63) * a; oy += Math.cos(ts * 51) * a; } }
    if (spec.handheld !== false) { const a = typeof spec.handheld === 'number' ? spec.handheld : 1; ox += (Math.sin(ts * 0.73) + Math.sin(ts * 1.37 + 1)) * 0.02 * a; oy += (Math.sin(ts * 0.61 + 2) + Math.sin(ts * 1.13)) * 0.016 * a; }
    for (const p of S.punch || []) { const q = ts - p.t, amt = p.amt ?? 0.08; if (q >= 0 && q < 0.8) zoom *= 1 + amt * (q < 0.07 ? q / 0.07 : Math.exp(-(q - 0.07) * 7)); }
    camera.position.set(c.px + ox, c.py + oy, c.pz);
    camera.up.set(Math.sin((c.roll * Math.PI) / 180), Math.cos((c.roll * Math.PI) / 180), 0);
    camera.lookAt(c.lx + ox, c.ly + oy, c.lz);
    const fov = c.fov / zoom; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (sc.world3d) sc.world3d.follow(new THREE.Vector3(c.lx, FLOOR, c.lz), camera.position);
    return;
  }
  if (camera.fov !== FOV) { camera.fov = FOV; camera.updateProjectionMatrix(); }
  const c = sampleKeys(keys, ts, { x: 0, y: 0, zoom: 1, yaw: 0, pitch: 0, roll: 0, height: 0 });
  for (const s of S.shake || []) {
    const q = (ts - s.t) / (s.dur || 0.4);
    if (q >= 0 && q <= 1) { const a = (s.amp || 0.15) * (1 - q); c.x += Math.sin(ts * 63) * a; c.y += Math.cos(ts * 51) * a; }
  }
  if (CLEAN && spec.handheld !== false) { const a = typeof spec.handheld === 'number' ? spec.handheld : 1; c.x += (Math.sin(ts * 0.73) + Math.sin(ts * 1.37 + 1)) * 0.012 * a; c.y += (Math.sin(ts * 0.61 + 2) + Math.sin(ts * 1.13)) * 0.01 * a; }
  for (const p of S.punch || []) { const q = ts - p.t, amt = p.amt ?? 0.08; if (q >= 0 && q < 0.8) c.zoom *= 1 + amt * (q < 0.07 ? q / 0.07 : Math.exp(-(q - 0.07) * 7)); }
  const dist = D0 / Math.max(0.2, c.zoom), yaw = (c.yaw * Math.PI) / 180, pitch = (c.pitch * Math.PI) / 180;
  camera.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * dist, c.y + c.height + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.up.set(Math.sin((c.roll * Math.PI) / 180), Math.cos((c.roll * Math.PI) / 180), 0);
  camera.lookAt(c.x, c.y, 0);
  if (sc.world3d) sc.world3d.follow(new THREE.Vector3(c.x, FLOOR, 0), camera.position);
}

// ---------------------------------------------------------------- overlay (captions, transitions, grain / vignette)
let ov, ovCtx, ovTex, ovScene, ovCam, grainTex = [], grainMesh, lastOvKey = '';
const chunks = [];

function buildOverlay() {
  ov = document.createElement('canvas'); ov.width = W; ov.height = H; ovCtx = ov.getContext('2d');
  ovTex = new THREE.CanvasTexture(ov); ovTex.colorSpace = THREE.SRGBColorSpace;
  ovScene = new THREE.Scene(); ovCam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -10, 10);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: ovTex, transparent: true, depthTest: false, toneMapped: false }));
  q.renderOrder = 1; ovScene.add(q);
  const variants = CLEAN ? 1 : 3;
  for (let v = 0; v < variants; v++) {
    const c = document.createElement('canvas'); c.width = Math.ceil(W / 2); c.height = Math.ceil(H / 2);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    if (!CLEAN) {
      const r = mulberry(1234 + v), n = (c.width * c.height) / 18;
      for (let i = 0; i < n; i++) { const g = 215 + Math.floor(r() * 40); x.fillStyle = `rgb(${g},${g - 3},${g - 8})`; x.fillRect(r() * c.width, r() * c.height, 1 + r() * 1.5, 1 + r() * 1.5); }
    }
    const grd = x.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.4, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.75);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, CLEAN ? 'rgba(60,50,70,0.28)' : 'rgba(150,120,90,0.35)');
    x.fillStyle = grd; x.fillRect(0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; grainTex.push(t);
  }
  grainMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({
    map: grainTex[0], transparent: true, depthTest: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
  }));
  grainMesh.renderOrder = 2; ovScene.add(grainMesh);

  const cap = spec.captions;
  if (cap && cap.items) {
    const maxWords = cap.maxWords || (W < H ? 4 : 7);
    for (const it of cap.items) {
      const words = String(it.text).split(/\s+/).filter(Boolean);
      const total = words.reduce((s, w) => s + w.length + 1, 0);
      let t = it.start; const per = (it.end - it.start) / Math.max(1, total);
      const timed = words.map((w) => { const s = t; t += (w.length + 1) * per; return { w, s, e: t }; });
      for (let i = 0; i < timed.length; i += maxWords) {
        const part = timed.slice(i, i + maxWords);
        chunks.push({ start: part[0].s, end: part[part.length - 1].e, words: part });
      }
    }
  }
}

function drawCaption(k, t, ch) {
  const cap = spec.captions, style = cap.style || (CLEAN ? 'bold' : 'label'), vertical = W < H;
  const size = cap.size || (vertical ? (style === 'bold' ? 0.52 : 0.46) : 0.5);
  const yPos = cap.y ?? (vertical ? -3.4 : -3.95);
  const text = ch.words.map((w) => w.w).join(' ');
  const lines = wrapText(text, size, (W / (H / 10)) * 0.82);
  const lw = Math.max(...lines.map((l) => measure(l, size)));
  const bh = lines.length * size * 1.3 + 0.35;
  const age = t - ch.start, pop = age < 0.18 ? 0.82 + 0.18 * EASE.back(age / 0.18) : 1;
  k.c.save(); { const [cx, cy] = k.px([0, yPos]); k.c.translate(cx, cy); k.c.scale(pop, pop); k.c.translate(-cx, -cy); }
  if (style === 'label') {
    k.c.save(); const [px, py] = k.px([0, yPos]); k.c.translate(px, py); k.c.rotate(((hashStr(text) % 5) - 2) * 0.006); k.c.translate(-px, -py);
    k.shape(G.crect(0, yPos, lw + 0.7, bh), 'white', { w: 0.05, flat: true });
  }
  let idx = 0;
  lines.forEach((line, li) => {
    const y = yPos + ((lines.length - 1) / 2 - li) * size * 1.3;
    let x = -measure(line, size) / 2;
    for (const w of line.split(' ')) {
      const word = ch.words[idx++]; const ww = measure(w, size), active = word && t >= word.s && t < word.e;
      if (style === 'label' && active) k.fill(G.rect(x - 0.06, y - size * 0.4, ww + 0.12, size * 0.78), cap.highlight || 'mustard', { mis: 0.3, alpha: 0.9 });
      const grow = active && CLEAN ? 1 + 0.12 * EASE.back(clamp((t - word.s) / 0.12, 0, 1)) : 1;
      k.c.save(); { const [cx, cy] = k.px([x + ww / 2, y]); k.c.translate(cx, cy); k.c.scale(grow, grow); k.c.translate(-cx, -cy); }
      if (style === 'bold') {
        k.c.globalAlpha = 0.35; k.text(w, x + 0.04, y - 0.07, { size, align: 'left', color: '#000', stroke: 0.15 }); k.c.globalAlpha = 1;
        k.text(w, x, y, { size, align: 'left', color: active ? (cap.highlight || '#ffd23f') : 'white', stroke: 0.15 });
      } else k.text(w, x, y, { size, align: 'left', color: cap.color || 'ink' });
      k.c.restore();
      x += ww + measure(' ', size);
    }
  });
  if (style === 'label') k.c.restore();
  k.c.restore();
}

function transitionState(t) {
  const sc = spec.scenes;
  for (let i = 1; i < sc.length; i++) {
    const tr = sc[i].transition; if (!tr || tr === 'cut' || tr.type === 'cut') continue;
    const type = tr.type || tr, dur = tr.dur || (type === 'fade' ? 0.5 : 0.7), b = sc[i].start;
    if (t >= b - dur / 2 && t < b + dur / 2) return { type, p: (t - (b - dur / 2)) / dur, color: tr.color, i };
  }
  const loops = sc.some((s) => s.loop);
  if (!loops && spec.fadeIn !== false && t < 0.35) return { type: 'fade', p: 0.5 + t / 0.7, color: CLEAN ? '#000' : undefined };
  if (!loops && spec.fadeOut !== false && t > spec.duration - 0.45) return { type: 'fade', p: 0.5 - (spec.duration - t) / 0.9, color: CLEAN ? '#000' : undefined };
  return null;
}

function drawTransition(ctx, tr) {
  const p = clamp(tr.p, 0, 1), cover = p < 0.5 ? p * 2 : (1 - p) * 2;
  if (tr.type === 'fade') { ctx.fillStyle = col(tr.color || (CLEAN ? '#000' : spec.paper || 'paper')); ctx.globalAlpha = smooth(cover); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; return; }
  if (tr.type === 'iris') {
    const R = (Math.hypot(W, H) / 2) * (1 - smooth(cover));
    ctx.fillStyle = col(tr.color || 'ink'); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(0, R), 0, Math.PI * 2, true); ctx.fill('evenodd'); return;
  }
  if (tr.type === 'slide') { // a coloured panel sweeps across
    const e = EASE.inOut(p < 0.5 ? p * 2 : (p - 0.5) * 2);
    ctx.fillStyle = col(tr.color || 'mustard');
    if (p < 0.5) ctx.fillRect(0, 0, e * W, H); else ctx.fillRect(e * W, 0, W - e * W, H);
    return;
  }
  const r = mulberry(99 + (tr.i || 0)), jag = [];
  for (let y = 0; y <= H; y += H / 24) jag.push([y, (r() - 0.5) * W * 0.06]);
  const e = EASE.inOut(p < 0.5 ? p * 2 : (p - 0.5) * 2);
  ctx.fillStyle = col(tr.color || 'ink'); ctx.beginPath();
  if (p < 0.5) { ctx.moveTo(0, 0); jag.forEach(([y, o]) => ctx.lineTo(e * W * 1.12 + o, y)); ctx.lineTo(0, H); }
  else { ctx.moveTo(W, 0); jag.forEach(([y, o]) => ctx.lineTo(Math.max(0, e * W * 1.12 + o), y)); ctx.lineTo(W, H); }
  ctx.closePath(); ctx.fill();
}

function drawOverlay(t, frame) {
  const ch = chunks.find((c) => t >= c.start && t < c.end + 0.05);
  const tr = transitionState(t);
  const activeWord = ch ? ch.words.findIndex((w) => t >= w.s && t < w.e) : -1;
  const boil = CLEAN ? 0 : Math.floor(frame / BOIL_EVERY) % 3;
  const anim = ch ? `${Math.min(6, Math.floor((t - ch.start) * 30))}|${activeWord >= 0 ? Math.min(4, Math.floor((t - ch.words[activeWord].s) * 30)) : 0}` : '';
  const key = `${ch ? chunks.indexOf(ch) : -1}|${activeWord}|${anim}|${tr ? tr.type + tr.p.toFixed(3) : ''}|${ch ? boil : 0}`;
  grainMesh.material.map = grainTex[spec.boil === false ? 0 : boil % grainTex.length];
  if (key === lastOvKey) return;
  lastOvKey = key;
  ovCtx.clearRect(0, 0, W, H);
  if (ch) drawCaption(new Ink(ovCtx, { u: H / 10, ox: W / 2, oy: H / 2, seed: 5 + boil, clean: CLEAN, ink: INK_COLOR }), t, ch);
  if (tr) drawTransition(ovCtx, tr);
  ovTex.needsUpdate = true;
}

// ---------------------------------------------------------------- main
let scrCam; // fixed camera for screen-space titles
let LOOPF = 0;
function renderAt(t, frame) {
  const i = sceneIndexAt(t), sc = getScene(i), t00 = t, f00 = frame;
  // a `loop` scene is the run-up to the first frame: the first scene seen at negative times, so the end meets the start
  LOOPF = sc.S.loop ? Math.round(spec.duration * FPS) : 0; if (LOOPF) { t = (frame - LOOPF) / FPS; frame -= LOOPF; }
  const ts = LOOPF ? t : t - sc.start;
  updateCamera(sc, ts);
  sc.layers.forEach((L) => updateLayer(L, ts, t, frame));
  if (LOOK) {
    const cast = sc.world3d && spec.ao !== false ? sc.layers.filter((L) => L.in3d).map((L) => L.mesh) : [];
    const lit = sc.world3d && sc.world3d.frame(t, camera) === true;
    LOOK.begin(col(sc.clear));
    // the cast only casts its shadow here; it is painted on top after the world's finish (look.js)
    cast.forEach((m) => { m.material.colorWrite = false; m.material.depthWrite = false; });
    // see-through things must not hide the cast, which is added later over this same depth
    const thin = new Set(); if (cast.length) sc.scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if (m.transparent && m.depthWrite) thin.add(m); }); thin.forEach((m) => { m.depthWrite = false; });
    if (lit) renderer.shadowMap.autoUpdate = false;
    renderer.render(sc.scene, camera); renderer.shadowMap.autoUpdate = true; thin.forEach((m) => { m.depthWrite = true; });
    cast.forEach((m) => { m.material.colorWrite = true; m.material.depthWrite = true; });
    if (sc.world3d && spec.ao !== false) LOOK.ao(sc.scene, camera, cast, { ...(sc.world3d.ao || {}), ...(spec.finish || {}), ...(typeof spec.ao === 'object' ? spec.ao : {}) });
    let sunAt = null;
    if (sc.world3d && sc.world3d.indoor) sunAt = [-9, -9];
    else if (sc.world3d) { const p = camera.position.clone().addScaledVector(sc.world3d.sunDir, 1000).project(camera); if (p.z < 1 && Math.abs(p.x) < 1.6 && Math.abs(p.y) < 1.6) sunAt = [p.x * 0.5 + 0.5, p.y * 0.5 + 0.5]; else sunAt = [-9, -9]; }
    else if (sc.sun && sc.sun.mesh.visible) { const p = sc.sun.mesh.position.clone().project(camera); if (p.z < 1) sunAt = [p.x * 0.5 + 0.5, p.y * 0.5 + 0.5]; }
    LOOK.end(sc.light, frame, sunAt, sc.outdoor);
  } else {
    renderer.setClearColor(col(sc.clear));
    renderer.clear();
    renderer.render(sc.scene, camera);
  }
  renderer.render(sc.screenScene, scrCam);
  drawOverlay(t00, f00);
  renderer.render(ovScene, ovCam);
}

async function loadImages() {
  const srcs = new Set();
  for (const s of spec.scenes) for (const l of s.layers || []) if (l.src) srcs.add(l.src);
  await Promise.all([...srcs].map((src) => new Promise((res) => {
    const im = new Image(); im.onload = () => { images[src] = im; res(); }; im.onerror = () => { console.warn('image failed', src); res(); }; im.src = '/project/' + src;
  })));
}

async function init() {
  const qs = new URLSearchParams(location.search);
  spec = await (await fetch(qs.get('spec') || '/spec.json')).json();
  W = spec.width; H = spec.height; FPS = spec.fps || 30; VW = 5 * (W / H);
  CLEAN = (spec.style || 'cartoon') !== 'ink';
  INK_COLOR = CLEAN ? (spec.outline || '#241c28') : PAL.ink;
  setFont(spec.font || (CLEAN ? 'cartoon' : 'ink'));
  PXU = (H / 10) * (spec.texScale || 1.1);
  FLOOR = spec.floor ?? (W < H ? -2.2 : -3.2); ENV.FLOOR = FLOOR;
  const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.autoClear = false;
  camera = new THREE.PerspectiveCamera(FOV, W / H, 0.5, 4200);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scrCam = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 100); scrCam.position.set(0, 0, D0); scrCam.lookAt(0, 0, 0);
  { const g = renderer.getContext(), ext = g.getExtension('WEBGL_debug_renderer_info'); window.__webgl = (ext && g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || 'webgl'; }
  try { await document.fonts.load('700 48px Fredoka'); await document.fonts.ready; } catch (e) { /* falls back to system fonts */ }
  await loadImages();
  QUALITY.lite = spec.lite ?? /swiftshader|llvmpipe|software/i.test(window.__webgl);
  if (CLEAN && spec.look !== false) LOOK = createLook(renderer, W, H, spec.supersample ?? (/swiftshader|llvmpipe|software/i.test(window.__webgl) ? 1 : W * H > 2.2e6 ? 1.5 : W * H < 1e6 ? 1 : 2), QUALITY.lite);
  buildOverlay();
  if (LOOK) grainMesh.visible = false; // the post pass already adds vignette and grain
  window.__info = { W, H, FPS, duration: spec.duration, frames: Math.ceil(spec.duration * FPS), style: CLEAN ? 'cartoon' : 'ink' };
  window.__ready = true;
}

window.__frame = async (f, quality = 0.92) => {
  await loadFilms(f / FPS); renderAt(f / FPS, f);
  return renderer.domElement.toDataURL('image/jpeg', quality);
};
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
init().catch((e) => { window.__errors.push(String((e && e.stack) || e)); });
