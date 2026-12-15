// interior.js — furnished 3D rooms (real light through the windows, lamps at night, soft upholstery, wood grain).
// Everything here is authored in METRES with the floor at y = 0; the finished group is scaled by M.
// The cast acts around the origin, the back wall is at negative z, and the wall behind the camera is one-sided (never blocks the view).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { M, rnd, weather } from './nature.js';
import { material as kitMaterial } from './build.js';

const C = (h) => new THREE.Color(h);
const PI = Math.PI;

// ------------------------------------------------------------------ canvas textures
const cache = {};
function tex(key, w, h, draw, srgb = true) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (cache[key] = t);
}
const grey = (g, a = 1) => `rgba(${g | 0},${g | 0},${g | 0},${a})`;
function grain(x, r, X, Y, W, H, base, n) { // wood fibres running along x
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = grey(base); x.fillRect(X, Y, W, H);
  const cx = X + r() * W, cy = Y + H * (0.2 + r() * 0.6), knot = r() < 0.4;
  for (let i = 0; i < n; i++) {
    const y0 = Y + r() * H, dark = r() < 0.65; x.strokeStyle = dark ? grey(base - 70, 0.07 + r() * 0.16) : grey(255, 0.05 + r() * 0.1); x.lineWidth = 0.6 + r() * 2.4; x.beginPath();
    const f = 0.004 + r() * 0.006, p = r() * 6, am = 1 + r() * 5;
    for (let q = 0; q <= W; q += 16) { const xx = X + q, pull = knot ? Math.exp(-(((xx - cx) / 70) ** 2)) * 16 * Math.sign(y0 - cy) * Math.exp(-Math.abs(y0 - cy) / 40) : 0; x.lineTo(xx, y0 + Math.sin(q * f + p) * am + pull); }
    x.stroke();
  }
  x.restore();
}
const woodTex = () => tex('wood', 1024, 1024, (x, W, H) => { const r = rnd(21); grain(x, r, 0, 0, W, H, 214, 420); });
const floorTex = () => tex('floor', 2048, 2048, (x, W) => { // 1 tile = 2.4 m, planks along u
  const r = rnd(31), n = 16, h = W / n;
  for (let j = 0; j < n; j++) { const off = r() * W; for (let i = -1; i < 2; i++) { const L = W / 1, X = off + i * L; grain(x, r, X, j * h, L / 2, h, 190 + r() * 50, 46); grain(x, r, X + L / 2, j * h, L / 2, h, 190 + r() * 50, 46); for (const e of [X, X + L / 2]) { x.fillStyle = grey(40, 0.75); x.fillRect(e - 1.5, j * h, 3, h); } } x.fillStyle = grey(40, 0.75); x.fillRect(0, j * h - 1.5, W, 3); }
});
const tileTex = () => tex('tile', 1024, 1024, (x, W) => { // 4 x 4 tiles
  const r = rnd(5), n = 4, b = W / n; x.fillStyle = grey(150); x.fillRect(0, 0, W, W);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = 226 + r() * 22; x.fillStyle = grey(g); x.beginPath(); x.roundRect(i * b + 4, j * b + 4, b - 8, b - 8, 6); x.fill(); for (let k = 0; k < 22; k++) { x.fillStyle = grey(r() < 0.5 ? 255 : 170, 0.05); x.beginPath(); x.ellipse(i * b + 30 + r() * (b - 60), j * b + 30 + r() * (b - 60), 8 + r() * 22, 5 + r() * 14, r() * 3, 0, 7); x.fill(); } }
});
const metroTex = () => tex('metro', 1024, 1024, (x, W) => { // brick-bond wall tiles, 1 tile = 0.8 m
  const r = rnd(9), rows = 8, cols = 4, h = W / rows, w = W / cols; x.fillStyle = grey(176); x.fillRect(0, 0, W, W);
  for (let j = 0; j < rows; j++) for (let i = -1; i < cols + 1; i++) { const X = (i + (j % 2) / 2) * w, g = 236 + r() * 16; x.fillStyle = grey(g); x.beginPath(); x.roundRect(X + 4, j * h + 4, w - 8, h - 8, 8); x.fill(); x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(X + 12, j * h + 10, w - 24, 4); x.fillStyle = grey(120, 0.14); x.fillRect(X + 10, j * h + h - 14, w - 20, 5); }
});
const brickTex = () => tex('ibrick', 1024, 1024, (x, W) => {
  const r = rnd(13), rows = 14, cols = 4, h = W / rows, w = W / cols; x.fillStyle = grey(196); x.fillRect(0, 0, W, W);
  for (let j = 0; j < rows; j++) for (let i = -1; i < cols + 1; i++) { const X = (i + (j % 2) / 2) * w, g = 150 + r() * 70; x.fillStyle = grey(g); x.beginPath(); x.roundRect(X + 4, j * h + 4, w - 8, h - 8, 5); x.fill(); for (let k = 0; k < 16; k++) { x.fillStyle = grey(r() < 0.5 ? 90 : 240, 0.1); x.fillRect(X + 8 + r() * (w - 24), j * h + 8 + r() * (h - 20), 3 + r() * 14, 2 + r() * 5); } }
});
const weaveTex = () => tex('weave', 512, 512, (x, W) => {
  const r = rnd(3); x.fillStyle = grey(214); x.fillRect(0, 0, W, W); const n = 64, b = W / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = 190 + r() * 60; x.fillStyle = grey(g); if ((i + j) % 2) x.fillRect(i * b + 0.5, j * b + 1.5, b, b - 3); else x.fillRect(i * b + 1.5, j * b + 0.5, b - 3, b); }
});
const noiseTex = () => tex('plaster', 512, 512, (x, W) => { const r = rnd(7); x.fillStyle = grey(200); x.fillRect(0, 0, W, W); for (let i = 0; i < 9000; i++) { x.fillStyle = grey(r() < 0.5 ? 150 : 250, 0.12); x.beginPath(); x.arc(r() * W, r() * W, 0.6 + r() * 2.2, 0, 7); x.fill(); } });

// pictures, posters, boards and screens live in one atlas (4 x 4 cells)
const ART = { hills: 0, abstract: 1, leaf: 2, sea: 3, map: 4, poster: 5, clock: 6, calendar: 7, code: 8, chart: 9, tv: 10, menu: 11, alphabet: 12, notes: 13, city: 14, rug: 15 };
const artTex = () => tex('art', 2048, 2048, (x, W) => {
  const s = W / 4, r = rnd(77);
  const cell = (k, bg, fn) => { const i = ART[k]; x.save(); x.translate((i % 4) * s, Math.floor(i / 4) * s); x.beginPath(); x.rect(0, 0, s, s); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, s, s); fn(); x.restore(); };
  const wave = (y, a, f, p, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, s); for (let q = 0; q <= s; q += 8) x.lineTo(q, y + Math.sin(q * f + p) * a + Math.sin(q * f * 2.3 + p) * a * 0.35); x.lineTo(s, s); x.fill(); };
  cell('hills', '#f0d9b0', () => { x.fillStyle = '#e58a4e'; x.beginPath(); x.arc(340, 170, 56, 0, 7); x.fill(); wave(240, 26, 0.012, 1, '#a9b89a'); wave(310, 24, 0.014, 3, '#6f9079'); wave(390, 20, 0.011, 5, '#3f6459'); });
  cell('abstract', '#efe6d6', () => { [['#c8573e', 180, 210, 120], ['#2f5d73', 320, 300, 100], ['#e0ad4b', 300, 140, 62]].forEach(([c, a, b, q]) => { x.fillStyle = c; x.globalAlpha = 0.92; x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); }); x.globalAlpha = 1; x.strokeStyle = '#33302c'; x.lineWidth = 6; x.beginPath(); x.moveTo(70, 420); x.bezierCurveTo(200, 320, 300, 480, 450, 360); x.stroke(); });
  cell('leaf', '#f4efe4', () => { x.strokeStyle = '#49684a'; x.fillStyle = '#5f8459'; x.lineWidth = 6; x.beginPath(); x.moveTo(256, 460); x.quadraticCurveTo(240, 260, 270, 70); x.stroke(); for (let i = 0; i < 7; i++) for (const d of [-1, 1]) { x.save(); x.translate(256 + i, 410 - i * 50); x.rotate(d * (0.9 - i * 0.04)); x.beginPath(); x.ellipse(0, -62 + i * 4, 20, 58 - i * 4, 0, 0, 7); x.fill(); x.restore(); } });
  cell('sea', '#bcd9e6', () => { x.fillStyle = '#fff'; x.beginPath(); x.arc(150, 130, 44, 0, 7); x.fill(); wave(250, 4, 0.02, 0, '#5c9db5'); wave(330, 10, 0.03, 1, '#3c7f9c'); wave(410, 12, 0.02, 2, '#e9d3a3'); x.fillStyle = '#fff8ea'; x.beginPath(); x.moveTo(330, 120); x.lineTo(330, 250); x.lineTo(410, 250); x.fill(); x.fillStyle = '#b9472f'; x.fillRect(290, 256, 120, 16); });
  cell('map', '#a9d0dc', () => { const blob = (cx, cy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); for (let a = 0; a < 6.3; a += 0.25) { const q = 0.75 + r() * 0.5; x.lineTo(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q); } x.fill(); }; blob(120, 170, 70, 60, '#e8b660'); blob(165, 330, 42, 78, '#8fb56a'); blob(285, 310, 50, 72, '#d97b55'); blob(275, 165, 46, 36, '#b99bc4'); blob(385, 170, 88, 60, '#e3cf7b'); blob(425, 350, 40, 28, '#7fae9a'); x.strokeStyle = 'rgba(40,80,100,.3)'; x.lineWidth = 2; for (let i = 1; i < 8; i++) { x.strokeRect(-5, i * 64, 530, 0.1); x.strokeRect(i * 64, -5, 0.1, 530); } });
  cell('poster', '#233b57', () => { x.fillStyle = '#f2c14e'; x.beginPath(); x.arc(256, 190, 92, 0, 7); x.fill(); x.strokeStyle = '#f7efe0'; x.lineWidth = 9; x.beginPath(); x.ellipse(256, 190, 165, 40, -0.35, 0, 7); x.stroke(); x.fillStyle = '#f7efe0'; for (let i = 0; i < 40; i++) x.fillRect(r() * s, r() * 330, 4, 4); x.fillRect(90, 380, 332, 26); x.fillRect(150, 425, 212, 14); });
  cell('clock', '#fbf8f0', () => { x.translate(256, 256); x.fillStyle = '#2b2c30'; for (let i = 0; i < 12; i++) { x.save(); x.rotate((i * PI) / 6); x.fillRect(-7, -215, 14, i % 3 ? 26 : 46); x.restore(); } for (const [a, l, w] of [[5.28, 120, 15], [1.05, 175, 10]]) { x.save(); x.rotate(a); x.fillRect(-w / 2, -l, w, l + 20); x.restore(); } x.fillStyle = '#c8452f'; x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); });
  cell('calendar', '#fcfaf4', () => { x.fillStyle = '#c8573e'; x.fillRect(0, 0, s, 130); x.fillStyle = '#fff'; x.fillRect(150, 50, 212, 30); for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) { x.fillStyle = i > 4 ? '#d98a78' : '#8d8f94'; x.fillRect(40 + i * 64, 170 + j * 64, 34, 30); } });
  cell('code', '#161c2b', () => { const cs = ['#7fb2e8', '#e0a36a', '#93c98a', '#c99be0', '#c9d1de']; for (let j = 0; j < 22; j++) { let X = 30 + Math.floor(r() * 4) * 26; for (let i = 0; i < 4; i++) { const w = 24 + r() * 90; x.fillStyle = cs[Math.floor(r() * 5)]; x.fillRect(X, 24 + j * 22, w, 9); X += w + 12; if (X > 420) break; } } });
  cell('chart', '#f5f7fa', () => { x.fillStyle = '#26415f'; x.fillRect(0, 0, s, 46); for (let i = 0; i < 8; i++) { const h = 70 + r() * 200; x.fillStyle = i % 2 ? '#4f8fc0' : '#e59a4a'; x.fillRect(40 + i * 56, 470 - h, 36, h); } x.strokeStyle = '#c8452f'; x.lineWidth = 7; x.beginPath(); for (let i = 0; i < 9; i++) x.lineTo(30 + i * 56, 240 - i * 14 + r() * 50); x.stroke(); });
  cell('tv', '#1c3f63', () => { const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#2f6ea8'); g.addColorStop(0.55, '#f0b27a'); g.addColorStop(1, '#4a3550'); x.fillStyle = g; x.fillRect(0, 0, s, s); x.fillStyle = '#ffe6b8'; x.beginPath(); x.arc(300, 250, 50, 0, 7); x.fill(); wave(320, 40, 0.013, 2, '#5a4a6e'); wave(400, 26, 0.017, 4, '#2e2b47'); });
  cell('menu', '#24282a', () => { x.strokeStyle = '#d9cdb4'; x.lineWidth = 5; x.strokeRect(20, 20, s - 40, s - 40); x.fillStyle = '#f0c46c'; x.font = '700 64px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText('CAFÉ', 256, 108); x.fillStyle = '#e9e2d2'; for (let j = 0; j < 7; j++) { x.fillRect(60, 152 + j * 46, 130 + r() * 110, 11); x.fillStyle = '#f0c46c'; x.fillRect(400, 152 + j * 46, 48, 11); x.fillStyle = '#e9e2d2'; } });
  cell('alphabet', '#fffaf0', () => { const cs = ['#c8452f', '#2f6ea8', '#3f8a55', '#d99226']; x.font = '700 88px Fredoka, sans-serif'; x.textAlign = 'center'; 'ABCDEFGHIJKLMNOP'.split('').forEach((c, i) => { x.fillStyle = cs[(i * 3) % 4]; x.fillText(c, 72 + (i % 4) * 122, 112 + Math.floor(i / 4) * 116); }); });
  cell('notes', '#c69a66', () => { for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(90,55,25,.25)' : 'rgba(255,230,190,.25)'; x.fillRect(r() * s, r() * s, 3, 3); } [['#f7e27a', 50, 50, 130, 120], ['#fff', 220, 40, 130, 170], ['#f2a7a0', 385, 60, 90, 90], ['#a8d3e6', 60, 240, 110, 110], ['#fff', 210, 270, 180, 120], ['#b9dca0', 410, 250, 80, 110], ['#fff', 60, 390, 120, 90]].forEach(([c, a, b, w, h]) => { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(a + 4, b + 6, w, h); x.fillStyle = c; x.fillRect(a, b, w, h); x.fillStyle = 'rgba(40,40,50,.5)'; for (let k = 20; k < h - 14; k += 18) x.fillRect(a + 12, b + k, (w - 24) * (0.5 + r() * 0.5), 5); x.fillStyle = '#c8452f'; x.beginPath(); x.arc(a + w / 2, b + 6, 7, 0, 7); x.fill(); }); });
  cell('city', '#e7b98f', () => { for (let l = 0; l < 3; l++) for (let i = 0; i < 12; i++) { const h = 120 + r() * 200 - l * 40; x.fillStyle = ['#a9788a', '#6a5577', '#3a3450'][l]; x.fillRect(i * 46 - 10, s - h, 44, h); } });
  cell('rug', '#efe6d4', () => {});
});
function rugTex(a, b, c) {
  return tex('rug' + a + b + c, 1024, 1024, (x, W) => {
    const r = rnd(12); x.fillStyle = a; x.fillRect(0, 0, W, W); x.strokeStyle = b; x.lineWidth = 26; x.strokeRect(50, 50, W - 100, W - 100); x.lineWidth = 7; x.strokeRect(92, 92, W - 184, W - 184);
    const n = 6, q = (W - 220) / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = 110 + (i + 0.5) * q, Y = 110 + (j + 0.5) * q; x.fillStyle = (i + j) % 2 ? b : c; x.beginPath(); x.moveTo(X, Y - q * 0.4); x.lineTo(X + q * 0.4, Y); x.lineTo(X, Y + q * 0.4); x.lineTo(X - q * 0.4, Y); x.fill(); x.fillStyle = a; x.beginPath(); x.arc(X, Y, q * 0.13, 0, 7); x.fill(); }
    for (let i = 0; i < 60000; i++) { x.fillStyle = grey(r() < 0.5 ? 30 : 255, 0.09); x.fillRect(r() * W, r() * W, 2, 5); }
  });
}
function boardTex() { // green chalkboard with a lesson on it
  return tex('board', 2048, 1024, (x, W, H) => {
    const r = rnd(4); x.fillStyle = '#2d5646'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(235,240,232,${0.012 + r() * 0.03})`; x.lineWidth = 30 + r() * 70; x.beginPath(); const X = r() * W, Y = r() * H; x.moveTo(X, Y); x.quadraticCurveTo(X + 200, Y - 60 + r() * 120, X + 420, Y); x.stroke(); }
    const ch = '#f1f2ea'; x.strokeStyle = ch; x.fillStyle = ch; x.lineWidth = 7; x.lineCap = 'round'; x.font = '600 120px Fredoka, sans-serif';
    x.fillText('7 + 5 = 12', 130, 210); x.fillText('9 x 3 = 27', 130, 380); x.strokeStyle = '#f3cf73'; x.beginPath(); x.moveTo(130, 430); x.lineTo(700, 424); x.stroke();
    x.strokeStyle = ch; x.beginPath(); x.moveTo(180, 880); x.lineTo(560, 880); x.lineTo(180, 590); x.closePath(); x.stroke(); x.strokeRect(180, 840, 40, 40); x.font = '600 64px Fredoka, sans-serif'; x.fillText('a', 110, 760); x.fillText('b', 350, 960); x.fillText('c', 400, 710);
    x.strokeStyle = '#f3cf73'; x.beginPath(); x.arc(1350, 500, 80, 0, 7); x.stroke(); x.strokeStyle = 'rgba(241,242,234,.75)'; [[170, '#9fd0e6', 18], [270, '#f0a58c', 26], [380, '#b7dd9a', 22]].forEach(([q, c, R], i) => { x.lineWidth = 4; x.strokeStyle = 'rgba(241,242,234,.7)'; x.beginPath(); x.ellipse(1350, 500, q * 1.35, q, 0, 0, 7); x.stroke(); x.fillStyle = c; x.beginPath(); const a = 0.7 + i * 1.9; x.arc(1350 + Math.cos(a) * q * 1.35, 500 + Math.sin(a) * q, R, 0, 7); x.fill(); });
  });
}

// soft out-of-focus view outside the windows, painted with the colours of the hour
function viewTex(kind, sky, night) {
  return tex('view' + JSON.stringify([kind, sky.top, sky.horizon, night]), 2048, 1024, (out, W, H) => {
    // paint each layer sharp on its own canvas and blur it ONCE: a filter on every fill allocates gigabytes
    let x = out; const layer = (px, fn) => { const c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); fn(); x = out; out.filter = `blur(${px}px)`; out.drawImage(c, 0, 0); out.filter = 'none'; c.width = c.height = 1; };
    const r = rnd(kind === 'city' ? 8 : 3), g = x.createLinearGradient(0, 0, 0, H * 0.72); g.addColorStop(0, sky.top); g.addColorStop(1, sky.horizon); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const dim = 1 - night * 0.82, tone = (h, f = 1) => { const c = C(h).lerp(C(sky.horizon), 0.18); c.multiplyScalar(dim * f); return '#' + c.getHexString(); };
    layer(26, () => { x.fillStyle = `rgba(255,255,255,${0.6 * dim})`; for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(r() * W, 80 + r() * 260, 100 + r() * 190, 20 + r() * 40, 0, 0, 7); x.fill(); } });
    if (kind === 'city') {
      for (let l = 0; l < 3; l++) layer(5 + l * 2, () => { for (let i = 0; i < 18; i++) { const w = 90 + r() * 130, h = 260 + r() * 360 - l * 90, X = i * 122 - 60 + r() * 40; x.fillStyle = tone([['#b9c2cc', '#c9bfb4', '#a9b6c4'], ['#b08d78', '#93a0ae', '#c4ac90'], ['#8c5b48', '#70808f', '#a5826a']][l][i % 3]); x.fillRect(X, H - h, w, h); for (let a = X + 12; a < X + w - 16; a += 26) for (let b = H - h + 18; b < H; b += 36) { const on = r() < 0.5; x.fillStyle = night > 0.3 ? (on ? 'rgba(255,206,120,.95)' : 'rgba(15,20,40,.7)') : 'rgba(70,90,115,.55)'; x.fillRect(a, b, 13, 20); } } });
    } else {
      layer(12, () => { x.fillStyle = tone('#8fb07a'); x.beginPath(); x.moveTo(0, H); for (let q = 0; q <= W; q += 20) x.lineTo(q, H * 0.6 - Math.sin(q * 0.004 + 1) * 40); x.lineTo(W, H); x.fill(); });
      layer(9, () => { for (let i = 0; i < 24; i++) { const X = r() * W, R = 60 + r() * 100, Y = H * (0.42 + r() * 0.16); x.fillStyle = tone('#6a5138'); x.fillRect(X - 9, Y, 18, H * 0.75 - Y); for (let k = 0; k < 16; k++) { x.fillStyle = tone(['#4f7f33', '#659a3c', '#7aae45', '#8fc253'][k % 4]); x.beginPath(); x.arc(X + (r() - 0.5) * R * 1.8, Y + (r() - 0.5) * R * 1.5, R * (0.3 + r() * 0.35), 0, 7); x.fill(); } }
      x.fillStyle = tone('#78a648'); x.fillRect(0, H * 0.74, W, H); for (let i = 0; i < 60; i++) { x.fillStyle = tone(['#8cbf52', '#659a3c', '#a5c95f'][i % 3]); x.beginPath(); x.ellipse(r() * W, H * (0.76 + r() * 0.24), 80, 14, 0, 0, 7); x.fill(); } });
    }
  });
}

// ------------------------------------------------------------------ shared materials
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...o });
  const bump = (t) => t();
  MAT = {
    wall: weather(std({ roughness: 0.94, bumpMap: bump(noiseTex), bumpScale: 0.5, shadowSide: THREE.DoubleSide }), 0.05, 0.5, 0.02) || null,
    brick: std({ roughness: 0.9, map: brickTex(), bumpMap: brickTex(), bumpScale: 2.5, shadowSide: THREE.DoubleSide }),
    metro: std({ roughness: 0.16, map: metroTex(), bumpMap: metroTex(), bumpScale: 1.6 }),
    floor: std({ roughness: 0.42, map: floorTex(), bumpMap: floorTex(), bumpScale: 0.7 }),
    tile: std({ roughness: 0.24, map: tileTex(), bumpMap: tileTex(), bumpScale: 1.2 }),
    wood: std({ roughness: 0.5, map: woodTex(), bumpMap: woodTex(), bumpScale: 0.5 }),
    fabric: std({ roughness: 1, map: weaveTex(), bumpMap: weaveTex(), bumpScale: 1.6, side: THREE.DoubleSide }),
    paint: std({ roughness: 0.6 }), gloss: std({ roughness: 0.2 }), leather: std({ roughness: 0.42, bumpMap: noiseTex(), bumpScale: 0.8 }),
    metal: std({ roughness: 0.3, metalness: 0.85 }), leaf: std({ roughness: 0.5, side: THREE.DoubleSide }),
    glass: std({ roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false }),
    shade: std({ roughness: 1, side: THREE.DoubleSide, emissive: C('#ffc27a') }), bulb: std({ emissive: C('#ffe2b0') }),
    art: new THREE.MeshStandardMaterial({ roughness: 0.7, map: artTex() }), screen: new THREE.MeshStandardMaterial({ roughness: 0.2, map: artTex(), emissive: C('#ffffff'), emissiveMap: artTex(), emissiveIntensity: 0.9 }),
    board: new THREE.MeshStandardMaterial({ roughness: 0.85, map: boardTex() }),
  };
  MAT.wall ||= std({ roughness: 0.94, bumpMap: noiseTex(), bumpScale: 0.5, shadowSide: THREE.DoubleSide });
  return MAT;
}
const TILE = { wall: 1.2, brick: 1.05, metro: 0.8, floor: 2.4, tile: 1.8, fabric: 0.22, leather: 0.35 };

// ------------------------------------------------------------------ geometry builder (matrix stack + one merged mesh per material)
class B {
  constructor(seed = 1) { this.b = {}; this.m = new THREE.Matrix4(); this.r = rnd(seed); this.lamps = []; this.windows = []; this.extra = []; }
  at(x, y, z, ry, fn, rx = 0, rz = 0) { const s = this.m; this.m = s.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); fn(); this.m = s; return this; }
  add(k, g, color = '#ffffff', keepUV = false) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, c = C(color), col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
    const j = k === 'wood' ? 0.94 + this.r() * 0.12 : 1;
    for (let i = 0; i < p.count; i++) { col[i * 3] = c.r * j; col[i * 3 + 1] = c.g * j; col[i * 3 + 2] = c.b * j; }
    if (!keepUV) {
      g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), long = k === 'wood' ? (s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2) : -1, o1 = k === 'wood' ? this.r() : 0, o2 = k === 'wood' ? this.r() : 0, q = 1 / (TILE[k] || 1);
      for (let i = 0; i < p.count; i++) {
        const P = [p.getX(i), p.getY(i), p.getZ(i)], a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], ax = a[1] >= a[0] && a[1] >= a[2] ? 1 : a[0] >= a[2] ? 0 : 2;
        let [u, v] = [0, 1, 2].filter((t) => t !== ax); if (ax === 0) [u, v] = [2, 1]; if (long >= 0 && v === long) [u, v] = [v, u];
        uv[i * 2] = P[u] * q + o1; uv[i * 2 + 1] = P[v] * q + o2;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
    g.applyMatrix4(this.m); (this.b[k] ||= []).push(g); return this;
  }
  // w, h, d; x, z = centre; y = BOTTOM; r = rounded edge
  box(k, w, h, d, x, y, z, color, r = 0.006) { const g = r ? new RoundedBoxGeometry(w, h, d, r > 0.02 ? 4 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return this.add(k, g, color); }
  cyl(k, r0, r1, h, x, y, z, color, seg = 28) { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(x, y + h / 2, z); return this.add(k, g, color); }
  rod(k, a, b, r, color, seg = 12) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), g = new THREE.CylinderGeometry(r, r, L, seg); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())); g.translate(A.x, A.y, A.z); return this.add(k, g, color); }
  curve(pts) { return new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(40).map((v) => [Math.max(0, v.x), v.y]); } // smooth profile for lathe
  lathe(k, pts, x, y, z, color, seg = 36) { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg); g.translate(x, y, z); return this.add(k, g, color); }
  ball(k, r, x, y, z, color, sy = 1) { const g = new THREE.SphereGeometry(r, 24, 16); g.scale(1, sy, 1); g.translate(x, y, z); return this.add(k, g, color); }
  // plump cushion (superellipsoid): e = squareness of the outline (0.2 boxy .. 1 ball)
  soft(k, w, h, d, x, y, z, color, e = 0.28, ev = 0.55) {
    const g = new THREE.SphereGeometry(1, 48, 24), p = g.attributes.position, f = (v, q) => Math.sign(v) * Math.abs(v) ** q;
    for (let i = 0; i < p.count; i++) { const Y = p.getY(i), q = Math.sqrt(Math.max(0, 1 - Y * Y)) || 1e-6, ca = p.getX(i) / q, sa = p.getZ(i) / q, R = q ** ev; p.setXYZ(i, (f(ca, e) * R * w) / 2, (f(Y, ev) * h) / 2, (f(sa, e) * R * d) / 2); }
    g.computeVertexNormals(); g.translate(x, y + h / 2, z); return this.add(k, g, color);
  }
  // flat picture facing +z from the atlas
  art(name, w, h, x, y, z, k = 'art', crop = 1) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, i = ART[name], asp = w / h, cu = asp > 1 ? 1 : asp, cv = asp > 1 ? 1 / asp : 1; for (let q = 0; q < 4; q++) uv.setXY(q, ((i % 4) + 0.5 + (uv.getX(q) - 0.5) * 0.98 * (crop ? cu : 1)) / 4, 1 - (Math.floor(i / 4) + 0.5 - (uv.getY(q) - 0.5) * 0.98 * (crop ? cv : 1)) / 4); g.translate(x, y, z); return this.add(k, g, '#fff', true); }
  build(shadow = true) {
    const G = new THREE.Group(), T = mats();
    for (const k of Object.keys(this.b)) { const m = new THREE.Mesh(mergeGeometries(this.b[k]), T[k] || kitMaterial(k)); m.castShadow = shadow && !['glass', 'bulb', 'shade', 'art', 'screen', 'board'].includes(k); m.receiveShadow = k !== 'glass'; if (k === 'glass') { m.userData.noAO = true; m.renderOrder = 5; } G.add(m); }
    this.extra.forEach((m) => G.add(m)); this.b = {}; return G;
  }
}

// ------------------------------------------------------------------ furniture (front faces +z, stands on y = 0)
const OAK = '#c79a63', WALNUT = '#7d5233', WHITE = '#f1ede4', BLACK = '#2a2b2e', BRASS = '#d0a458', STEEL = '#c9ced2';
const F = {
  sofa(b, o = {}) {
    const w = o.w || 2.1, c = o.color || '#5c7f86', n = w > 1.3 ? (w > 1.9 ? 3 : 2) : 1, iw = w - 0.4;
    b.box('fabric', w - 0.06, 0.2, 0.84, 0, 0.14, 0, c, 0.05).soft('fabric', w, 0.66, 0.26, 0, 0.16, -0.34, c, 0.16, 0.4);
    for (const s of [-1, 1]) { b.soft('fabric', 0.22, 0.5, 0.92, s * (w / 2 - 0.11), 0.14, 0, c, 0.2, 0.42); for (const z of [-0.34, 0.34]) b.rod('wood', [s * (w / 2 - 0.14), 0.16, z], [s * (w / 2 - 0.1), 0, z * 1.06], 0.022, WALNUT); }
    for (let i = 0; i < n; i++) { const x = -iw / 2 + (iw / n) * (i + 0.5); b.soft('fabric', iw / n - 0.005, 0.2, 0.7, x, 0.31, 0.08, c, 0.16, 0.4); b.at(x, 0.47, -0.2, 0, () => b.soft('fabric', iw / n - 0.02, 0.42, 0.22, 0, 0, 0, c, 0.22, 0.45), -0.16); }
    (o.pillows || ['#d9a04a', '#efe5d2']).forEach((p, i) => b.at((i % 2 ? -1 : 1) * (iw / 2 - 0.2), 0.49, 0.02, (i % 2 ? 1 : -1) * 0.35, () => b.soft('fabric', 0.42, 0.42, 0.17, 0, 0, 0, p, 0.35, 1), -0.35, (i % 2 ? 1 : -1) * 0.12));
  },
  armchair(b, o = {}) { F.sofa(b, { w: 0.98, color: '#c07a4a', pillows: ['#efe5d2'], ...o }); },
  coffeetable(b, o = {}) { const c = o.color || OAK; b.lathe('wood', [[0, 0], [0.48, 0], [0.5, 0.015], [0.49, 0.04], [0, 0.04]], 0, 0.38, 0, c); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; b.rod('wood', [Math.cos(a) * 0.3, 0.39, Math.sin(a) * 0.3], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], 0.02, c); } b.at(-0.12, 0.42, 0.04, 0.3, () => F.books(b, { n: 2 })); F.mug(b, { x: 0.2, y: 0.42, z: 0.1, color: '#e8e0d2' }); b.lathe('gloss', [[0, 0], ...b.curve([[0.055, 0], [0.088, 0.06], [0.07, 0.14], [0.034, 0.195], [0.045, 0.22]])], 0.05, 0.42, -0.22, '#4b7f86'); b.at(0.05, 0.6, -0.22, 0, () => F.sprig(b)); },
  sprig(b) { for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.12 + (i % 3) * 0.07; b.rod('leaf', [0, 0, 0], [Math.cos(a) * t, 0.22 + (i % 4) * 0.04, Math.sin(a) * t], 0.004, '#5d7a43', 5); b.ball(i % 3 ? 'leaf' : 'fabric', 0.028, Math.cos(a) * t, 0.23 + (i % 4) * 0.04, Math.sin(a) * t, i % 3 ? '#6f9850' : '#e7c3b4'); } },
  books(b, { n = 3 } = {}) { const cs = ['#b5523b', '#2f5d73', '#d9a94f', '#5d7d5a', '#e8dfcd']; let y = 0; for (let i = 0; i < n; i++) { const h = 0.025 + b.r() * 0.02; b.at(0, y, 0, (b.r() - 0.5) * 0.5, () => { b.box('paint', 0.24, h, 0.17, 0, 0, 0, cs[Math.floor(b.r() * 5)], 0.003); b.box('paint', 0.232, h * 0.7, 0.165, 0.006, h * 0.15, 0.004, '#f2ecdc', 0); }); y += h; } },
  mug(b, { x = 0, y = 0, z = 0, color = '#fff' }) { b.lathe('gloss', [[0, 0], [0.034, 0], [0.04, 0.01], [0.04, 0.09], [0.036, 0.09], [0.035, 0.07], [0, 0.07]], x, y, z, color, 24); const g = new THREE.TorusGeometry(0.024, 0.006, 8, 16); g.translate(x + 0.044, y + 0.048, z); b.add('gloss', g, color); b.cyl('paint', 0.034, 0.034, 0.002, x, y + 0.072, z, '#5a3522'); },
  bookshelf(b, o = {}) {
    const w = o.w || 1, h = o.h || 2, n = o.shelves || 5, c = o.color || OAK, d = 0.3, t = 0.026, cs = ['#b5523b', '#2f5d73', '#d9a94f', '#5d7d5a', '#e8dfcd', '#7a4b5e', '#44505c', '#c98b6a'];
    for (const s of [-1, 1]) b.box('wood', t, h, d, s * (w / 2 - t / 2), 0, 0, c); b.box('wood', w, h, 0.012, 0, 0, -d / 2 + 0.006, c, 0);
    for (let i = 0; i <= n; i++) { const y = 0.06 + ((h - 0.06 - t) * i) / n; b.box('wood', w - 2 * t, t, d, 0, y, 0, c, 0.003); if (i === n) break; const H = (h - 0.1) / n - t; let x = -w / 2 + 0.05;
      const gap = -0.2 + b.r() * 0.4; let item = false;
      while (x < w / 2 - 0.09) { if (!item && x > gap) { item = true; const q = Math.floor(b.r() * 4); if (q === 0) b.lathe('gloss', [[0, 0], [0.05, 0], [0.075, 0.07], [0.03, 0.17], [0.04, 0.19]], x + 0.1, y + t, 0.02, cs[(i * 3) % 8]); else if (q === 1) b.at(x + 0.1, y + t, 0.02, 0, () => F.pot(b, { s: 0.45 })); else if (q === 2) b.box('wood', 0.16, 0.13, 0.2, x + 0.1, y + t, 0, '#d8bd92', 0.012); else b.at(x + 0.12, y + t, 0.02, 0, () => F.books(b, { n: 3 })); x += 0.26; continue; }
        const bw = 0.02 + b.r() * 0.028, bh = H * (0.62 + b.r() * 0.26), bd = 0.17 + b.r() * 0.05, k = cs[Math.floor(b.r() * 8)]; b.box('paint', bw - 0.002, bh, bd, x + bw / 2, y + t, 0.03, k, 0.003); if (b.r() < 0.6) b.box('paint', bw, 0.012, 0.002, x + bw / 2, y + t + bh * 0.75, 0.03 + bd / 2, '#f0dfae', 0); x += bw; } }
  },
  pot(b, { s = 1, color = '#e8e0d2' } = {}) { b.lathe('paint', [[0, 0], [0.09 * s, 0], [0.12 * s, 0.17 * s], [0.125 * s, 0.18 * s], [0.11 * s, 0.18 * s], [0.1 * s, 0.15 * s], [0, 0.15 * s]], 0, 0, 0, color); for (let i = 0; i < 12; i++) b.at(0, 0.15 * s, 0, i * 2.4, () => F.leafBlade(b, { L: (0.2 + (i % 4) * 0.05) * s, w: 0.07 * s, up: 0.95 - (i % 3) * 0.3, color: i % 2 ? '#5f8f4a' : '#7aa95a' })); },
  // one broad drooping leaf on a stalk, growing towards +z
  leafBlade(b, { L = 0.4, w = 0.16, up = 0.8, stalk = 0.35, color = '#4f8446' }) {
    const g = new THREE.PlaneGeometry(1, 1, 8, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, W = w * Math.sin(PI * Math.min(1, v ** 0.75)) ** 0.8, s = stalk * L + v * L, a = up - v * 0.95 - 0.1; p.setXYZ(i, (u * W) / 1, Math.sin(up) * stalk * L + Math.sin(a) * v * L + Math.abs(u) * W * 0.28, Math.cos(up) * stalk * L + Math.cos(a) * v * L); }
    g.computeVertexNormals(); b.add('leaf', g, color); if (stalk) b.rod('leaf', [0, 0, 0], [0, Math.sin(up) * stalk * L, Math.cos(up) * stalk * L], 0.006 * (L / 0.4), '#6d8a4a', 6);
  },
  plant(b, o = {}) {
    const s = o.s || 1; b.lathe('paint', [[0, 0], [0.16 * s, 0], [0.2 * s, 0.34 * s], [0.205 * s, 0.36 * s], [0.185 * s, 0.36 * s], [0.18 * s, 0.31 * s], [0, 0.31 * s]], 0, 0, 0, o.pot || '#d9cfbf'); b.cyl('paint', 0.18 * s, 0.18 * s, 0.004, 0, 0.315 * s, 0, '#4a3628');
    for (let i = 0; i < 26; i++) { const t = i / 26, y = (0.34 + t * 0.95) * s; b.at(Math.sin(i) * 0.02, y, Math.cos(i) * 0.02, i * 2.4, () => F.leafBlade(b, { L: (0.5 - t * 0.12) * s, w: 0.15 * s, up: 0.35 + t * 0.95, stalk: 0.55, color: ['#3f7440', '#4f8a48', '#6a9f52'][i % 3] })); }
    b.rod('leaf', [0, 0.3 * s, 0], [0.02, 1.3 * s, 0], 0.014 * s, '#6a5a3c');
  },
  floorlamp(b) { b.cyl('metal', 0.14, 0.13, 0.025, 0, 0, 0, BRASS).rod('metal', [0, 0.02, 0], [0, 1.5, 0], 0.011, BRASS); F.shade(b, 0, 1.38, 0, 0.2, 0.15, 0.28); b.lamp(0, 1.5, 0, 1); },
  tablelamp(b, o = {}) { b.lathe('gloss', [[0, 0], ...b.curve([[0.055, 0], [0.06, 0.015], [0.05, 0.035], [0.078, 0.11], [0.04, 0.2], [0.014, 0.235], [0.012, 0.3]])], 0, 0, 0, o.color || '#d8d2c4'); F.shade(b, 0, 0.27, 0, 0.14, 0.1, 0.19); b.lamp(0, 0.38, 0, 0.6); },
  shade(b, x, y, z, r0, r1, h) { const g = new THREE.CylinderGeometry(r1, r0, h, 40, 1, true); g.translate(x, y + h / 2, z); b.add('shade', g, '#fbf1dc'); b.ball('bulb', 0.035, x, y + h * 0.4, z, '#fff6e0'); },
  pendant(b, o = {}) { const H = o.H || 2.8, y = o.y || 1.95; b.rod('paint', [0, y + 0.2, 0], [0, H, 0], 0.005, BLACK, 6).cyl('paint', 0.05, 0.05, 0.02, 0, H - 0.02, 0, BLACK); b.lathe('metal', [...b.curve([[0.03, 0.24], [0.06, 0.19], [0.14, 0.1], [0.18, 0]]), ...b.curve([[0.174, 0], [0.135, 0.097], [0.055, 0.185], [0.01, 0.2]])], 0, y, 0, o.color || '#3c5a56'); b.ball('bulb', 0.045, 0, y + 0.05, 0, '#fff6e0'); b.lamp(0, y - 0.06, 0, o.i ?? 0.9, o.main); },
  tv(b, o = {}) { b.box('wood', 1.7, 0.4, 0.42, 0, 0.14, 0, WALNUT, 0.012); for (const x of [-0.55, 0, 0.55]) { b.box('wood', 0.535, 0.34, 0.012, x, 0.17, 0.212, '#8b5e3c', 0.004); b.box('metal', 0.12, 0.01, 0.012, x, 0.47, 0.222, BRASS); } for (const s of [-1, 1]) for (const z of [-0.14, 0.14]) b.rod('metal', [s * 0.72, 0.14, z], [s * 0.76, 0, z], 0.012, BLACK); b.box('gloss', 1.3, 0.76, 0.035, 0, 0.6, -0.08, '#17181b', 0.008).box('paint', 0.5, 0.015, 0.2, 0, 0.54, -0.08, BLACK).box('paint', 0.08, 0.06, 0.04, 0, 0.55, -0.08, BLACK); b.art('tv', 1.26, 0.72, 0, 0.98, -0.06, 'screen'); },
  chair(b, o = {}) { const c = o.color || OAK; b.soft('wood', 0.43, 0.045, 0.42, 0, 0.435, 0, c, 0.35, 0.35); for (const s of [-1, 1]) { b.rod('wood', [s * 0.17, 0.45, 0.16], [s * 0.2, 0, 0.2], 0.016, c); b.rod('wood', [s * 0.17, 0.45, -0.16], [s * 0.2, 0, -0.22], 0.016, c); b.rod('wood', [s * 0.18, 0.45, -0.18], [s * 0.19, 0.84, -0.26], 0.015, c); } for (const q of [0.62, 0.74, 0.83]) b.box('wood', 0.4, q > 0.8 ? 0.07 : 0.03, 0.018, 0, q - 0.03, -0.18 - (q - 0.45) * 0.2, c, 0.008); if (o.seat) b.soft('fabric', 0.4, 0.06, 0.38, 0, 0.465, 0, o.seat, 0.35, 0.6); },
  stool(b, o = {}) { const h = o.h || 0.72; b.lathe('leather', [[0, 0], [0.17, 0], [0.185, 0.03], [0.16, 0.07], [0, 0.08]], 0, h - 0.06, 0, o.color || '#9a5a34'); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; b.rod('metal', [Math.cos(a) * 0.1, h - 0.05, Math.sin(a) * 0.1], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 0.011, BLACK); } const g = new THREE.TorusGeometry(0.17, 0.008, 8, 28); g.rotateX(PI / 2); g.translate(0, 0.24, 0); b.add('metal', g, BLACK); },
  table(b, o = {}) { const w = o.w || 1.5, d = o.d || 0.85, c = o.color || OAK; b.box('wood', w, 0.035, d, 0, 0.715, 0, c, 0.012).box('wood', w - 0.2, 0.07, d - 0.2, 0, 0.645, 0, c, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) { const g = new THREE.CylinderGeometry(0.032, 0.02, 0.715, 16); g.translate(s * (w / 2 - 0.09), 0.357, t * (d / 2 - 0.09)); b.add('wood', g, c); } },
  desk(b, o = {}) { const w = o.w || 1.4, c = o.color || OAK; b.box('wood', w, 0.03, 0.7, 0, 0.71, 0, c, 0.008); for (const s of [-1, 1]) { b.rod('metal', [s * (w / 2 - 0.06), 0.71, 0.3], [s * (w / 2 - 0.06), 0, 0.3], 0.016, BLACK).rod('metal', [s * (w / 2 - 0.06), 0.71, -0.3], [s * (w / 2 - 0.06), 0, -0.3], 0.016, BLACK).rod('metal', [s * (w / 2 - 0.06), 0.06, -0.3], [s * (w / 2 - 0.06), 0.06, 0.3], 0.012, BLACK); } if (o.drawers !== false) { b.box('paint', 0.4, 0.5, 0.52, w / 2 - 0.3, 0.2, 0, '#e9e5dc', 0.01); for (let i = 0; i < 3; i++) { b.box('paint', 0.385, 0.155, 0.012, w / 2 - 0.3, 0.21 + i * 0.163, 0.264, '#f5f2ea', 0.004); b.box('metal', 0.1, 0.008, 0.014, w / 2 - 0.3, 0.3 + i * 0.163, 0.275, STEEL); } } },
  monitor(b, o = {}) { b.box('gloss', 0.62, 0.37, 0.022, 0, 0.13, 0, '#1b1c20', 0.008).box('metal', 0.04, 0.16, 0.02, 0, 0.01, -0.03, STEEL).box('metal', 0.22, 0.01, 0.16, 0, 0, -0.02, STEEL, 0.004); b.art(o.art || 'code', 0.6, 0.345, 0, 0.317, 0.0125, 'screen'); },
  keyboard(b) { b.box('paint', 0.42, 0.014, 0.13, 0, 0, 0, '#e2e3e4', 0.005); for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) b.box('paint', 0.025, 0.007, 0.022, -0.186 + i * 0.031, 0.013, -0.044 + j * 0.029, '#fbfbf9', 0); b.soft('paint', 0.06, 0.03, 0.1, 0.3, 0, 0, '#f4f4f2', 0.8, 0.8); },
  officechair(b, o = {}) { const c = o.color || '#3d4c5c'; for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; b.rod('paint', [0, 0.1, 0], [Math.cos(a) * 0.28, 0.07, Math.sin(a) * 0.28], 0.018, BLACK); b.ball('paint', 0.03, Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, BLACK); } b.rod('metal', [0, 0.1, 0], [0, 0.44, 0], 0.025, STEEL).soft('fabric', 0.5, 0.1, 0.48, 0, 0.43, 0, c, 0.4, 0.5); b.at(0, 0.6, -0.23, 0, () => b.soft('fabric', 0.46, 0.56, 0.09, 0, 0, 0, c, 0.35, 0.6), -0.1); b.box('metal', 0.05, 0.3, 0.02, 0, 0.42, -0.27, BLACK); for (const s of [-1, 1]) { b.rod('paint', [s * 0.25, 0.48, -0.02], [s * 0.27, 0.66, -0.02], 0.014, BLACK); b.box('paint', 0.06, 0.025, 0.26, s * 0.27, 0.655, 0.02, BLACK, 0.012); } },
  bed(b, o = {}) {
    const w = o.w || 1.6, c = o.color || '#7f97a8', L = 2.05; b.box('wood', w + 0.1, 0.24, L, 0, 0.1, 0, OAK, 0.02); b.soft('fabric', w + 0.16, 0.72, 0.12, 0, 0.38, -L / 2, '#c9b59b', 0.12, 0.3); b.box('fabric', w, 0.22, L - 0.06, 0, 0.32, 0, '#f4f0e8', 0.07);
    const g = new THREE.PlaneGeometry(w + 0.42, 1.5, 70, 60), p = g.attributes.position, hw = w / 2 + 0.02; // draped duvet
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = p.getY(i) / 1.5 + 0.5, over = Math.max(0, Math.abs(x) - hw), puff = 0.05 * (0.5 + 0.5 * Math.cos(x * 5.2)) * (0.6 + 0.4 * Math.cos(v * 12)) + 0.014 * Math.sin(x * 13 + v * 9) * Math.sin(v * 17 + x * 4); p.setXYZ(i, Math.sign(x) * Math.min(Math.abs(x), hw + 0.03 + Math.sin(v * 24) * 0.012 * Math.min(1, over * 8)), 0.56 + puff * (over ? 0.3 : 1) - Math.max(over * 1.9, Math.max(0, 0.14 - v) * 1.85), Math.min(L / 2 + 0.035 + Math.sin(x * 22) * 0.01, L / 2 + 0.035 + 0.14 * 1.5 - v * 1.5)); }
    g.computeVertexNormals(); b.add('fabric', g, c); b.soft('fabric', w + 0.06, 0.12, 0.34, 0, 0.53, -0.42, '#f7f3ea', 0.12, 0.6);
    for (const s of [-1, 1]) { b.at(s * 0.4, 0.5, -0.78, 0, () => b.soft('fabric', 0.68, 0.42, 0.19, 0, 0, 0, '#fbf8f1', 0.32, 0.95), -0.75); b.at(s * 0.36, 0.52, -0.62, s * 0.1, () => b.soft('fabric', 0.44, 0.4, 0.16, 0, 0, 0, s > 0 ? '#d7a35c' : '#5f7b8c', 0.35, 1), -0.7); }
    b.soft('fabric', w + 0.14, 0.11, 0.42, 0, 0.54, 0.6, '#c9714f', 0.08, 0.35); for (const s of [-1, 1]) b.soft('fabric', 0.045, 0.26, 0.42, s * (w / 2 + 0.055), 0.36, 0.6, '#c9714f', 0.12, 0.35);
  },
  nightstand(b) { b.box('wood', 0.46, 0.4, 0.4, 0, 0.14, 0, OAK, 0.012); for (const q of [0.16, 0.35]) { b.box('wood', 0.43, 0.175, 0.012, 0, q, 0.202, '#d3aa75', 0.004); b.ball('metal', 0.014, 0, q + 0.09, 0.22, BRASS); } for (const s of [-1, 1]) for (const z of [-0.14, 0.14]) b.rod('wood', [s * 0.18, 0.14, z], [s * 0.2, 0, z], 0.014, OAK); b.at(-0.07, 0.54, -0.04, 0, () => F.tablelamp(b, { color: '#6f8f92' })); b.at(0.11, 0.54, 0.08, 0.3, () => F.books(b, { n: 1 })); },
  wardrobe(b, o = {}) { const w = o.w || 1.5, h = 2.2, c = o.color || '#eae3d5'; b.box('paint', w, h, 0.58, 0, 0.02, 0, c, 0.01).box('paint', w + 0.05, 0.05, 0.62, 0, h, 0, c, 0.012); const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) { const dw = w / n, x = -w / 2 + dw * (i + 0.5); b.box('paint', dw - 0.012, h - 0.14, 0.02, x, 0.09, 0.295, c, 0.005); for (const [y0, hh] of [[0.2, 0.8], [1.1, 0.95]]) { b.box('paint', dw - 0.13, 0.016, 0.012, x, y0, 0.31, c, 0.005).box('paint', dw - 0.13, 0.016, 0.012, x, y0 + hh, 0.31, c, 0.005); for (const s of [-1, 1]) b.box('paint', 0.016, hh, 0.012, x + s * (dw / 2 - 0.07), y0, 0.31, c, 0.005); } b.box('metal', 0.012, 0.16, 0.02, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.035), 1, 0.32, BRASS); } },
  rug(b, o = {}) { const w = o.w || 2.4, d = o.d || 1.7, g = o.round ? new THREE.CylinderGeometry(w / 2, w / 2, 0.016, 64) : new RoundedBoxGeometry(w, 0.016, d, 2, 0.007), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getZ(i) / (o.round ? w : d) + 0.5); const t = rugTex(...(o.colors || ['#e9dfca', '#a5553f', '#3f6470'])); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, bumpMap: weaveTex(), bumpScale: 2, roughness: 1 })); m.receiveShadow = true; m.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.009, 0))); b.extra.push(m); },
  globe(b) { b.cyl('wood', 0.08, 0.07, 0.02, 0, 0, 0, WALNUT).rod('metal', [0, 0.02, 0], [0, 0.07, 0], 0.008, BRASS); b.ball('gloss', 0.12, 0, 0.2, 0, '#4c8fb0'); for (const [a, e, s] of [[0.3, 0.4, 0.07], [1.2, -0.2, 0.06], [2.2, 0.3, 0.08], [3.6, 0.1, 0.07], [5, 0.5, 0.06]]) { const n = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), g = new THREE.SphereGeometry(s, 14, 10); g.translate(n.x * 0.058, 0.2 + n.y * 0.058, n.z * 0.058); b.add('paint', g, '#8fb565'); } const t = new THREE.TorusGeometry(0.135, 0.006, 8, 32, PI * 1.1); t.rotateZ(-PI / 2 - 0.2); t.translate(0, 0.2, 0); b.add('metal', t, BRASS); },
  schooldesk(b, o = {}) { b.box('wood', 1.1, 0.025, 0.5, 0, 0.69, 0, '#d8b27c', 0.01).box('paint', 1, 0.08, 0.42, 0, 0.6, 0, '#7f9aa6', 0.008); for (const s of [-1, 1]) for (const z of [-0.18, 0.18]) b.rod('metal', [s * 0.48, 0.62, z], [s * 0.48, 0, z], 0.014, '#8b979e'); b.at(-0.2, 0.715, 0.02, 0.2, () => F.books(b, { n: 2 })); b.box('paint', 0.21, 0.004, 0.29, 0.22, 0.715, 0.04, '#fffdf6', 0); b.rod('paint', [0.36, 0.724, -0.06], [0.42, 0.724, 0.1], 0.005, '#e2a53a', 6); b.at(0, 0, o.back ? 0.5 : 0.5, PI, () => F.chair(b, { color: '#cf9f64' })); },
};
B.prototype.lamp = function (x, y, z, i, main = false) { this.lamps.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(this.m), i, main }); return this; };

// kitchen run along a wall: modules from left to right, backs at z = 0, fronts towards +z
function cabinets(b, mods, o) {
  const d = 0.6, hb = 0.86, c = o.color, front = (w, h, x, y, col = c) => { b.box('paint', w - 0.008, h - 0.008, 0.02, x, y + 0.004, d + 0.01, col, 0.004); const i = 0.055; if (h > 0.25) { b.box('paint', w - 2 * i, 0.012, 0.01, x, y + i, d + 0.022, col, 0.004).box('paint', w - 2 * i, 0.012, 0.01, x, y + h - i - 0.012, d + 0.022, col, 0.004); for (const s of [-1, 1]) b.box('paint', 0.012, h - 2 * i, 0.01, x + s * (w / 2 - i), y + i, d + 0.022, col, 0.004); } b.box('metal', Math.min(0.16, w * 0.4), 0.012, 0.022, x, y + h - 0.045, d + 0.032, BRASS, 0.005); };
  let x = -mods.reduce((s, m) => s + m[1], 0) / 2; const top = [];
  for (const [k, w] of mods) {
    const cx = x + w / 2; x += w;
    if (k === 'fridge') { b.box('metal', w - 0.02, 1.95, 0.64, cx, 0.02, 0.33, '#d5d9dc', 0.025).box('paint', w - 0.02, 0.008, 0.66, cx, 0.72, 0.33, '#4a4e52', 0); b.box('metal', 0.022, 0.6, 0.035, cx - w / 2 + 0.08, 0.95, 0.68, '#eef0f1', 0.01).box('metal', 0.022, 0.4, 0.035, cx - w / 2 + 0.08, 0.26, 0.68, '#eef0f1', 0.01); b.art('notes', 0.16, 0.2, cx + 0.1, 1.5, 0.653); continue; }
    b.box('paint', w, 0.1, d - 0.06, cx, 0, d / 2 - 0.02, '#3c3f42', 0).box('paint', w, hb - 0.1, d, cx, 0.1, d / 2, c, 0); top.push([cx, w]);
    if (k === 'oven') { b.box('metal', w - 0.01, 0.72, 0.02, cx, 0.12, d + 0.012, STEEL, 0.006).box('gloss', w - 0.1, 0.4, 0.012, cx, 0.2, d + 0.024, '#15171a', 0.01).box('metal', w - 0.12, 0.018, 0.03, cx, 0.64, d + 0.045, STEEL, 0.008); for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(0.018, 0.018, 0.025, 18); g.rotateX(PI / 2); g.translate(cx - 0.15 + i * 0.1, 0.77, d + 0.035); b.add('paint', g, BLACK); } b.box('gloss', w - 0.04, 0.008, 0.5, cx, 0.9, 0.31, '#131417', 0.003); for (const [a, e, q] of [[-0.14, 0.18, 0.085], [0.14, 0.18, 0.07], [-0.14, 0.43, 0.07], [0.14, 0.43, 0.085]]) { const g = new THREE.TorusGeometry(q, 0.003, 6, 36); g.rotateX(PI / 2); g.translate(cx + a, 0.91, e); b.add('paint', g, '#6a6d72'); } b.lathe('metal', [[0, 0], [0.095, 0], [0.1, 0.01], [0.1, 0.13], [0.106, 0.135], [0.1, 0.14]], cx - 0.14, 0.91, 0.18, '#c8573e').lathe('metal', [[0, 0.035], [0.05, 0.03], [0.1, 0]], cx - 0.14, 1.05, 0.18, '#c8573e').ball('metal', 0.014, cx - 0.14, 1.095, 0.18, BLACK); }
    else if (k === 'drawers') { front(w, 0.2, cx, 0.65); front(w, 0.27, cx, 0.38); front(w, 0.28, cx, 0.1); } else if (k === 'sink') { front(w / 2, 0.75, cx - w / 4, 0.1); front(w / 2, 0.75, cx + w / 4, 0.1); b.box('gloss', w - 0.2, 0.012, 0.42, cx, 0.892, 0.31, '#f6f5f0', 0.006).box('paint', w - 0.26, 0.004, 0.36, cx, 0.903, 0.31, '#b9bab6', 0); const pts = [[0, 0.9, 0.06], [0, 1.14, 0.06], [0, 1.22, 0.11], [0, 1.22, 0.2], [0, 1.15, 0.24]]; const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(cx + p[0], p[1], p[2]))), 30, 0.013, 12); b.add('metal', g, STEEL); b.rod('metal', [cx + 0.02, 0.95, 0.06], [cx + 0.09, 0.98, 0.06], 0.007, STEEL); }
    else front(w, 0.75, cx, 0.1);
  }
  for (const [cx, w] of top) b.box(o.topMat || 'wood', w + 0.001, 0.035, d + 0.035, cx, hb, d / 2 + 0.015, o.top || '#b98a57', 0);
}
function upper(b, x, y, w, h, n, color, z = 0.17) { b.box('paint', w, h, 0.34, x, y, z, color, 0.005); for (let i = 0; i < n; i++) { const q = w / n, cx = x - w / 2 + q * (i + 0.5); b.box('paint', q - 0.008, h - 0.008, 0.02, cx, y + 0.004, z + 0.18, color, 0.004); for (const s of [-1, 1]) b.box('paint', 0.012, h - 0.11, 0.01, cx + s * (q / 2 - 0.055), y + 0.055, z + 0.192, color, 0.004); b.box('paint', q - 0.11, 0.012, 0.01, cx, y + 0.055, z + 0.192, color, 0.004).box('paint', q - 0.11, 0.012, 0.01, cx, y + h - 0.067, z + 0.192, color, 0.004).box('metal', 0.012, 0.13, 0.022, cx + (i % 2 ? -1 : 1) * (q / 2 - 0.03), y + 0.05, z + 0.2, BRASS, 0.005); } }

// ------------------------------------------------------------------ the shell: floor, ceiling, walls with real openings
// o: { w, back, front, h, wall, walls:{B,L,R}, floor:[mat,color], wainscot, windows:[{ wall, u, y, w, h, curtains, blind }], doors:[{ wall, u }] }
function shell(b, o) {
  const { w, back, front, h } = o, D = back + front, zc = (front - back) / 2;
  const on = { B: (u, fn) => b.at(u, 0, -back, 0, fn), L: (u, fn) => b.at(-w / 2, 0, u, PI / 2, fn), R: (u, fn) => b.at(w / 2, 0, u, -PI / 2, fn), F: (u, fn) => b.at(u, 0, front, PI, fn) };
  const fl = new THREE.PlaneGeometry(w, D); fl.rotateX(-PI / 2); fl.translate(0, 0, zc); b.add(o.floor[0], fl, o.floor[1]);
  const ce = new THREE.PlaneGeometry(w, D); ce.rotateX(PI / 2); ce.translate(0, h, zc); b.add('wall', ce, o.ceiling || '#f6f3ec');
  for (const W of ['B', 'L', 'R', 'F']) {
    const side = W === 'L' || W === 'R', len = side ? D : w, mid = side ? zc : 0, col = (o.walls || {})[W] || o.wall, mat = (o.wallMat || {})[W] || 'wall', dir = W === 'L' ? -1 : 1;
    // local x of a wall runs along +x (B), -z (L), +z (R), -x (F)
    const holes = [...(o.windows || []), ...(o.doors || []).map((d) => ({ w: 0.86, h: 2.05, y: 0, ...d, door: true }))].filter((q) => q.wall === W);
    const sh = new THREE.Shape([[-len / 2, 0], [len / 2, 0], [len / 2, h], [-len / 2, h]].map((p) => new THREE.Vector2(...p)));
    for (const q of holes) { const X = (q.u - mid) * dir; sh.holes.push(new THREE.Path([[X - q.w / 2, q.y || 0.001], [X - q.w / 2, q.y + q.h], [X + q.w / 2, q.y + q.h], [X + q.w / 2, q.y || 0.001]].map((p) => new THREE.Vector2(...p)))); }
    on[W](mid, () => {
      b.add(mat, new THREE.ShapeGeometry(sh), col);
      const cuts = holes.filter((q) => q.door).map((q) => [(q.u - mid) * dir - q.w / 2 - 0.08, (q.u - mid) * dir + q.w / 2 + 0.08]).sort((a, c) => a[0] - c[0]); let a = -len / 2;
      for (const [c0, c1] of [...cuts, [len / 2, len / 2]]) { if (c0 - a > 0.02) { b.box('paint', c0 - a, 0.11, 0.018, (a + c0) / 2, 0, 0.009, o.trim || WHITE, 0.004); if (o.wainscot) wainscot(b, a, c0, o.wainscot, holes.filter((q) => !q.door).map((q) => [(q.u - mid) * dir, q])); } a = c1; }
      b.box('paint', len, 0.07, 0.07, 0, h - 0.07, 0.035, o.trim || WHITE, 0.02);
      for (const q of holes) b.at((q.u - mid) * dir, q.y, 0, 0, () => (q.door ? door(b, q, o) : windowUnit(b, q, W, o)));
    });
  }
  return on;
}
function wainscot(b, a, c, { h = 0.95, color }) { b.box('paint', c - a, h, 0.016, (a + c) / 2, 0.1, 0.008, color, 0).box('paint', c - a, 0.035, 0.034, (a + c) / 2, h + 0.09, 0.017, color, 0.008); const n = Math.max(1, Math.round((c - a) / 0.62)), q = (c - a) / n; for (let i = 0; i < n; i++) { const x = a + q * (i + 0.5), W = q - 0.16; for (const y of [0.2, h]) b.box('paint', W, 0.018, 0.014, x, y, 0.02, color, 0.005); for (const s of [-1, 1]) b.box('paint', 0.018, h - 0.19, 0.014, x + s * W / 2, 0.205, 0.02, color, 0.005); } }
function windowUnit(b, q, W, o) {
  const { w, h } = q, c = q.frame || WHITE, dp = 0.2; b.windows.push({ m: b.m.clone(), w, h });
  for (const s of [-1, 1]) b.box('paint', 0.02, h, dp, s * (w / 2 + 0.01), 0, -dp / 2, c, 0); b.box('paint', w + 0.04, 0.02, dp, 0, h, -dp / 2, c, 0).box('paint', w + 0.2, 0.035, dp + 0.1, 0, -0.035, -dp / 2 + 0.06, c, 0.008);
  for (const s of [-1, 1]) b.box('paint', 0.08, h + 0.09, 0.022, s * (w / 2 + 0.04), 0, 0.011, c, 0.005); b.box('paint', w + 0.16, 0.09, 0.026, 0, h, 0.013, c, 0.005);
  const n = q.panes || Math.max(1, Math.round(w / 0.75)), pw = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + pw * (i + 0.5); for (const s of [-1, 1]) b.box('paint', 0.045, h, 0.05, x + s * (pw / 2 - 0.022), 0, -0.12, c, 0.008); for (const y of [0, h - 0.045]) b.box('paint', pw, 0.045, 0.05, x, y, -0.12, c, 0.008); if (q.bar !== false) b.box('paint', pw - 0.08, 0.022, 0.028, x, h * 0.66, -0.12, c, 0.004); b.box('metal', 0.014, 0.1, 0.03, x + pw / 2 - 0.03, h * 0.42, -0.085, STEEL); }
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, -0.12); b.add('glass', g, '#dfeaf0');
  if (q.curtains) { const top = h + 0.2, bottom = q.y < 1.2 && !q.short ? -q.y + 0.03 : -0.12; b.rod('metal', [-w / 2 - 0.42, top, 0.11], [w / 2 + 0.42, top, 0.11], 0.012, BRASS); for (const s of [-1, 1]) { b.ball('metal', 0.026, s * (w / 2 + 0.43), top, 0.11, BRASS); curtain(b, s * (w / 2 + 0.14), bottom, top + 0.01, 0.46, q.curtains, s); } }
  if (q.blind) { for (let y = h - 0.05; y > h * (1 - q.blind); y -= 0.045) b.at(0, y, 0.02, 0, () => b.box('paint', w - 0.06, 0.003, 0.045, 0, 0, 0, '#f4efe4', 0), 0.5); b.box('paint', w - 0.04, 0.04, 0.05, 0, h - 0.04, 0.02, '#f4efe4', 0.006); }
}
function curtain(b, x, y0, y1, w, color, s) { const g = new THREE.PlaneGeometry(1, 1, 90, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i) + 0.5, gather = 1 - 0.22 * Math.sin(PI * Math.min(1, (1 - v) * 1.25)); p.setXYZ(i, x + s * 0.06 * (1 - gather) + u * w * gather, y0 + (y1 - y0) * v, 0.11 + Math.sin(u * 44 + Math.sin(v * 3) * 0.5) * 0.032 * (0.75 + 0.5 * (1 - v))); } g.computeVertexNormals(); b.add('fabric', g, color); }
function door(b, q, o) { const { w, h } = q, c = q.color || WHITE, t = o.trim || WHITE; for (const s of [-1, 1]) b.box('paint', 0.09, h + 0.09, 0.03, s * (w / 2 + 0.045), 0, 0.015, t, 0.006); b.box('paint', w + 0.18, 0.09, 0.03, 0, h, 0.015, t, 0.006).box('paint', w, h, 0.04, 0, 0.004, -0.03, c, 0.003); for (const [y, hh] of [[0.18, 0.68], [0.98, 0.92]]) for (const s of [-1, 1]) { const x = s * w * 0.21, W = w * 0.3; b.box('paint', W, hh, 0.012, x, y, -0.006, c, 0.006).box('paint', W - 0.07, hh - 0.07, 0.014, x, y + 0.035, 0.002, c, 0.006); } b.box('metal', 0.035, 0.18, 0.008, w / 2 - 0.07, 0.95, -0.006, BRASS).rod('metal', [w / 2 - 0.07, 1.06, -0.005], [w / 2 - 0.07, 1.06, 0.045], 0.009, BRASS).rod('metal', [w / 2 - 0.07, 1.06, 0.045], [w / 2 - 0.19, 1.06, 0.045], 0.009, BRASS); }
function frame(b, name, w, h, x, y, o = {}) { const t = o.t ?? 0.025, c = o.color || WALNUT; b.box(o.metal ? 'metal' : 'wood', w + 2 * t, h + 2 * t, 0.022, x, y - h / 2 - t, 0.013, c, 0.004); if (o.mat !== false) b.box('paint', w, h, 0.004, x, y - h / 2, 0.025, '#f8f5ee', 0); const k = o.mat === false ? 1 : 0.74; b.art(name, w * k, h * k, x, y, 0.029); }
function clock(b, x, y, r = 0.16) { const g = new THREE.TorusGeometry(r, 0.018, 12, 48); g.translate(x, y, 0.03); b.add('paint', g, BLACK); const d = new THREE.CircleGeometry(r, 48), uv = d.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ((ART.clock % 4) + uv.getX(i)) / 4, 1 - (Math.floor(ART.clock / 4) + 1 - uv.getY(i)) / 4); d.translate(x, y, 0.028); b.add('art', d, '#fff', true); }
function radiator(b, w) { for (let i = 0; i < w / 0.06; i++) b.box('paint', 0.045, 0.55, 0.07, -w / 2 + 0.03 + i * 0.06, 0.12, 0.07, '#f3f0e8', 0.018); }
function shelfBoard(b, x, y, w, items) { b.box('wood', w, 0.03, 0.22, x, y, 0.11, OAK, 0.006); for (const s of [-1, 1]) b.box('metal', 0.016, 0.14, 0.12, x + s * (w / 2 - 0.12), y - 0.14, 0.06, BLACK, 0.004); b.at(x, y + 0.03, 0.12, 0, () => items(w)); }

// ------------------------------------------------------------------ the rooms
const ROOMS = {
  living(b) {
    const on = shell(b, { w: 7.4, back: 3.1, front: 6.6, h: 2.8, wall: '#ece3d3', walls: { B: '#a9b8a6' }, floor: ['floor', '#d9ac78'], windows: [{ wall: 'L', u: -1.2, y: 0.45, w: 1.5, h: 1.95, curtains: '#efe4cf' }, { wall: 'L', u: 2.4, y: 0.45, w: 1.5, h: 1.95, curtains: '#efe4cf' }], doors: [{ wall: 'R', u: 1.9 }] });
    b.at(-0.5, 0, -2.45, 0, () => F.sofa(b)); b.at(-0.4, 0, -1.2, 0, () => F.rug(b, { w: 3, d: 2 })); b.at(-0.4, 0.018, -1.25, 0, () => F.coffeetable(b));
    b.at(1.25, 0, -2.65, 0, () => F.floorlamp(b)); b.at(2.55, 0, -2.9, 0, () => F.bookshelf(b, { w: 1.5, h: 2.1 })); b.at(2.3, 0, -1.15, -1.0, () => F.armchair(b)); b.at(-3.05, 0, -2.55, 0, () => F.plant(b, { s: 1.15 })); b.at(3.4, 0, 0.2, -PI / 2, () => F.tv(b));
    on.B(0, () => { frame(b, 'hills', 0.8, 0.6, -0.95, 1.72); frame(b, 'abstract', 0.46, 0.6, -0.16, 1.72); frame(b, 'leaf', 0.36, 0.46, 0.4, 1.74); });
    on.R(-2, () => frame(b, 'city', 0.5, 0.66, 0.4, 1.7)); b.at(0, 0, 1.2, 0, () => F.pendant(b, { H: 2.8, y: 2.25, color: '#d8c7a4', main: true }));
  },
  bedroom(b) {
    const on = shell(b, { w: 6.2, back: 3.1, front: 6.4, h: 2.7, wall: '#e9e2d8', walls: { B: '#8fa3ad' }, floor: ['floor', '#d4a877'], wainscot: null, windows: [{ wall: 'L', u: -0.9, y: 0.75, w: 1.5, h: 1.5, curtains: '#f3eadb' }, { wall: 'L', u: 2.6, y: 0.75, w: 1.5, h: 1.5, curtains: '#f3eadb' }], doors: [{ wall: 'R', u: 2.2 }] });
    b.at(0, 0, -2.02, 0, () => F.bed(b)); for (const s of [-1, 1]) b.at(s * 1.2, 0, -2.82, 0, () => F.nightstand(b)); b.at(0, 0, -0.6, 0, () => F.rug(b, { w: 2.9, d: 1.9, colors: ['#ede6d8', '#b88a5f', '#7f97a8'] }));
    b.at(2.79, 0, -1.2, -PI / 2, () => F.wardrobe(b, { w: 2 })); b.at(-2.6, 0, -2.6, 0, () => F.plant(b, { s: 1, pot: '#c98d6a' })); b.at(-2.45, 0, 0.75, 0.9, () => F.armchair(b, { color: '#d8c3a5', pillows: ['#8fa3ad'] }));
    on.B(0, () => { frame(b, 'sea', 0.62, 0.46, -0.42, 1.72, { color: OAK }); frame(b, 'leaf', 0.4, 0.46, 0.3, 1.72, { color: OAK }); }); b.at(0, 0, 1, 0, () => F.pendant(b, { H: 2.7, y: 2.2, color: '#eae0cc', main: true }));
  },
  kitchen(b) {
    const c = '#6f8c84', cr = '#f0ebdf', on = shell(b, { w: 6.6, back: 2.9, front: 6.4, h: 2.75, wall: '#f0e6d2', floor: ['tile', '#eadcc6'], windows: [{ wall: 'B', u: -0.6, y: 1.12, w: 1.5, h: 1.15 }, { wall: 'L', u: 0.6, y: 0.8, w: 1.6, h: 1.5, curtains: '#e5b76b', short: true }], doors: [{ wall: 'R', u: 1.8 }] });
    on.B(0, () => { cabinets(b, [['drawers', 0.6], ['door', 0.5], ['door', 0.4], ['sink', 1], ['drawers', 0.5], ['oven', 0.6], ['door', 0.45], ['door', 0.45], ['fridge', 0.75]], { color: c });
      for (const [x, w, y, h] of [[-2.01, 1.2, 0.895, 0.62], [-0.6, 1.62, 0.895, 0.2], [1.02, 1.6, 0.895, 1.3]]) b.box('metro', w, h, 0.012, x, y, 0.006, '#f7f4ec', 0);
      upper(b, -2.05, 1.52, 1.1, 0.8, 2, cr); upper(b, 1.6, 1.52, 0.9, 0.8, 2, cr); b.box('metal', 0.6, 0.05, 0.46, 0.725, 1.6, 0.24, STEEL, 0.008).box('metal', 0.26, 1.1, 0.26, 0.725, 1.65, 0.14, STEEL, 0.004);
      b.box('wood', 0.3, 0.42, 0.02, -1.6, 0.9, 0.05, '#c99a63', 0.01); b.at(-2.3, 0.895, 0.3, 0, () => { b.lathe('gloss', [[0, 0], [0.07, 0], [0.09, 0.05], [0.08, 0.15], [0.07, 0.16]], 0, 0, 0, '#e9e2d0'); for (let i = 0; i < 5; i++) b.rod(i % 2 ? 'wood' : 'metal', [0, 0.1, 0], [Math.cos(i * 1.3) * 0.06, 0.3 + (i % 3) * 0.02, Math.sin(i * 1.3) * 0.05], 0.007, i % 2 ? OAK : STEEL); });
      b.at(1.35, 0.895, 0.3, 0.2, () => { b.soft('metal', 0.3, 0.2, 0.17, 0, 0, 0, '#c8573e', 0.35, 0.45); b.box('paint', 0.22, 0.006, 0.03, 0, 0.197, 0.03, BLACK, 0).box('paint', 0.22, 0.006, 0.03, 0, 0.197, -0.03, BLACK, 0); }); b.at(-0.15, 0.895, 0.36, 0, () => F.mug(b, { color: '#e0a94a' })); b.at(0, 1.12, -0.04, 0, () => { for (const x of [-1.05, -0.25]) b.at(x, 0, 0, 0, () => F.pot(b, { s: 0.55, color: '#c8744c' })); });
      for (let i = 0; i < 3; i++) b.lathe('glass', [[0, 0], [0.045, 0], [0.045, 0.14], [0.03, 0.15]], 1.85 + i * 0.11, 0.895, 0.2, '#dfe9ea').cyl('paint', 0.04, 0.04, 0.09 + i * 0.015, 1.85 + i * 0.11, 0.9, 0.2, ['#c98b4a', '#e9dcc0', '#8b5a3a'][i]).cyl('wood', 0.04, 0.04, 0.02, 1.85 + i * 0.11, 1.04, 0.2, OAK); });
    b.at(2.15, 0, 0.1, 0, () => { F.table(b, { w: 1.1, d: 1.3 }); b.at(-0.78, 0, -0.1, PI / 2 + 0.25, () => F.chair(b)); b.at(0, 0, -0.95, 0.1, () => F.chair(b)); b.at(0, 0.75, 0, 0, () => { b.lathe('gloss', [[0, 0], [0.07, 0], [0.16, 0.07], [0.17, 0.085], [0.155, 0.08], [0.06, 0.02], [0, 0.015]], 0, 0, 0, '#4b7f86'); for (const [x, z, k, y] of [[-0.06, 0, '#d9482f', 0.07], [0.06, 0.03, '#e8a13a', 0.07], [0, -0.06, '#8fae3f', 0.075], [0.01, 0.02, '#d9482f', 0.13]]) b.ball('gloss', 0.046, x, y, z, k, 0.92); }); });
    on.R(-0.4, () => { clock(b, 0.2, 2.05); frame(b, 'leaf', 0.5, 0.66, -0.55, 1.65, { color: OAK }); }); for (const z of [-0.2]) b.at(2.15, 0, z + 0.3, 0, () => F.pendant(b, { H: 2.75, y: 1.75, color: '#c8744c' })); b.at(-0.4, 0, 0.6, 0, () => F.pendant(b, { H: 2.75, y: 2.2, color: '#f0ebdf', main: true }));
    b.at(-0.5, 0, -1.65, 0, () => F.rug(b, { w: 1.7, d: 0.7, colors: ['#e6dcc6', '#6f8c84', '#c8744c'] }));
  },
  classroom(b) {
    const on = shell(b, { w: 8.6, back: 3.6, front: 7.5, h: 3, wall: '#f2e8cf', floor: ['floor', '#dcb381'], wainscot: { h: 0.9, color: '#a9bfae' }, windows: [-1.4, 1.1, 3.6].map((u) => ({ wall: 'L', u, y: 1.1, w: 1.8, h: 1.55, blind: 0.22 })), doors: [{ wall: 'R', u: -2.5, color: '#c99b66' }] });
    on.B(-0.4, () => { const g = new THREE.PlaneGeometry(3.6, 1.35); g.translate(0, 1.85, 0.035); b.add('board', g, '#fff', true); for (const s of [-1, 1]) b.box('wood', 0.06, 1.47, 0.05, s * 1.83, 1.115, 0.028, OAK); for (const y of [1.115, 2.525]) b.box('wood', 3.72, 0.06, 0.05, 0, y, 0.028, OAK); b.box('wood', 3.6, 0.02, 0.1, 0, 1.11, 0.08, OAK); for (let i = 0; i < 4; i++) b.rod('paint', [-0.6 + i * 0.16, 1.14, 0.08], [-0.52 + i * 0.16, 1.14, 0.08], 0.007, ['#fff', '#f3cf73', '#f0a58c', '#9fd0e6'][i], 8); b.box('fabric', 0.15, 0.05, 0.07, 0.5, 1.13, 0.08, '#4b5a66', 0.01); });
    on.B(3, () => { frame(b, 'map', 1.1, 0.95, 0.1, 1.95, { mat: false, color: OAK }); }); on.B(-3.35, () => { frame(b, 'alphabet', 0.8, 0.8, 0, 1.9, { mat: false, color: '#c8573e' }); }); on.B(-0.4, () => clock(b, 0, 2.77, 0.14));
    b.at(1.7, 0, -2.3, -0.12, () => { F.desk(b, { w: 1.5 }); b.at(-0.4, 0.74, 0, 0, () => F.globe(b)); b.at(0.1, 0.74, 0.02, 0.3, () => F.books(b, { n: 4 })); b.ball('gloss', 0.04, 0.42, 0.78, 0.1, '#d9482f', 0.92); b.at(0, 0, -0.55, 0, () => F.chair(b)); });
    for (const x of [-3.1, 3.0]) for (const z of [-0.4, 1.4, 3.2]) b.at(x, 0, z, PI, () => F.schooldesk(b)); for (const x of [-3.1, 3.0]) for (const z of [-0.4, 1.4]) b.at(x, 0, z, 0, () => b.box('paint', 0.0001, 0.0001, 0.0001, 0, 0, 0, '#fff', 0));
    b.at(3.6, 0, -3.3, 0, () => F.bookshelf(b, { w: 1.1, h: 1, shelves: 2, color: '#e0bd8a' })); b.at(-3.85, 0, -3.15, 0, () => F.plant(b, { s: 0.95 })); on.R(0.6, () => { frame(b, 'poster', 0.7, 0.95, 0.2, 1.75, { mat: false }); frame(b, 'notes', 1.5, 1, 1.7, 1.8, { mat: false, color: OAK }); });
    for (const x of [-1.7, 1.7]) for (const z of [-1, 2]) { b.box('paint', 1.3, 0.06, 0.2, x, 2.88, z, '#f4f4f0', 0.01).box('bulb', 1.22, 0.012, 0.14, x, 2.872, z, '#fff', 0); b.lamps.push({ p: new THREE.Vector3(x, 2.75, z), i: 0.9, main: x > 0 && z < 0, cool: true }); }
  },
  office(b) {
    const on = shell(b, { w: 7, back: 3, front: 6.4, h: 2.8, wall: '#e8e6e0', walls: { R: '#4f6b78' }, floor: ['floor', '#c79d74'], windows: [{ wall: 'B', u: -0.9, y: 0.75, w: 3.2, h: 1.75, panes: 3, bar: false }, { wall: 'L', u: 0.6, y: 0.75, w: 2, h: 1.75, panes: 2, bar: false, blind: 0.25 }], doors: [{ wall: 'R', u: 2, color: OAK }] });
    b.at(-0.9, 0, -2.3, 0, () => { F.desk(b, { w: 1.9 }); b.at(-0.25, 0.74, -0.12, 0.12, () => F.monitor(b)); b.at(0.43, 0.74, -0.1, -0.2, () => F.monitor(b, { art: 'chart' })); b.at(0, 0.74, 0.17, 0, () => F.keyboard(b)); F.mug(b, { x: -0.62, y: 0.74, z: 0.15, color: '#c8573e' }); b.at(-0.78, 0.74, -0.15, 0.6, () => F.tablelamp(b, { color: '#3c4a52' })); b.box('paint', 0.21, 0.006, 0.29, 0.7, 0.741, 0.1, '#fffdf6', 0); }); b.at(-0.7, 0, -1.5, PI - 0.5, () => F.officechair(b));
    on.B(2.35, () => { for (const [y, n] of [[1.25, 4], [1.75, 3]]) shelfBoard(b, 0, y, 1.5, () => { b.at(-0.5, 0, 0, 0, () => F.books(b, { n })); for (let i = 0; i < 6; i++) b.box('paint', 0.055, 0.25 + (i % 2) * 0.012, 0.19, -0.2 + i * 0.058, 0, 0, ['#2f5d73', '#d9a94f', '#e8dfcd', '#b5523b'][(i + n) % 4], 0.004); b.at(0.45, 0, 0, 0, () => F.pot(b, { s: 0.6 })); }); }); b.at(2.35, 0, -2.72, 0, () => { b.box('paint', 1.5, 0.72, 0.46, 0, 0.03, 0, '#e9e5dc', 0.01); for (let i = 0; i < 3; i++) { b.box('paint', 0.485, 0.66, 0.014, -0.495 + i * 0.495, 0.06, 0.235, '#f6f3ec', 0.005).box('metal', 0.12, 0.01, 0.02, -0.495 + i * 0.495, 0.62, 0.25, STEEL); } b.at(0.45, 0.75, 0, 0.2, () => F.globe(b)); b.at(-0.4, 0.75, 0, 0, () => F.books(b, { n: 4 })); });
    b.at(2.75, 0, -0.5, -PI / 2, () => F.sofa(b, { w: 1.7, color: '#d09a53', pillows: ['#efe5d2', '#4f6b78'] })); b.at(-3.05, 0, -2.5, 0, () => F.plant(b, { s: 1.2, pot: '#3c4a52' })); b.at(0.6, 0, -0.3, 0, () => F.rug(b, { w: 3.2, d: 2, colors: ['#dcd9d0', '#4f6b78', '#d09a53'] }));
    on.R(-0.5, () => { frame(b, 'abstract', 0.6, 0.78, -0.4, 1.65); frame(b, 'calendar', 0.42, 0.5, 0.35, 1.65, { mat: false }); }); b.at(0, 0, 0.8, 0, () => F.pendant(b, { H: 2.8, y: 2.2, color: '#2a2b2e', main: true }));
  },
  cafe(b) {
    const on = shell(b, { w: 8, back: 3.3, front: 6.8, h: 3.1, wall: '#e6d9c2', walls: { B: '#b5745a' }, wallMat: { B: 'brick' }, floor: ['floor', '#b48459'], wainscot: null, windows: [{ wall: 'L', u: -0.9, y: 0.5, w: 2.4, h: 2.1, panes: 3, frame: '#33423f' }, { wall: 'L', u: 2.6, y: 0.5, w: 2.4, h: 2.1, panes: 3, frame: '#33423f' }], doors: [{ wall: 'R', u: 1.5, color: '#33423f' }], trim: '#33423f' });
    b.at(0.7, 0, -1.75, 0, () => { b.box('wood', 4.2, 0.98, 0.62, 0, 0.04, 0, '#7a5236', 0).box('paint', 4.2, 0.08, 0.56, 0, 0, 0, BLACK, 0).box('gloss', 4.36, 0.045, 0.74, 0, 1.02, 0.02, '#ece8df', 0.01); for (let i = 0; i < 34; i++) b.box('wood', 0.085, 0.92, 0.022, -2.04 + i * 0.1236, 0.08, 0.318, '#93663f', 0.008);
      b.at(-1.25, 1.065, 0.02, 0, () => { b.box('paint', 1.2, 0.03, 0.5, 0, 0, 0, BLACK, 0.005); for (const s of [-1, 1]) for (const z of [-0.23, 0.23]) b.box('metal', 0.014, 0.4, 0.014, s * 0.59, 0.03, z, BRASS); b.box('metal', 1.2, 0.014, 0.5, 0, 0.43, 0, BRASS, 0.004).box('glass', 1.17, 0.4, 0.004, 0, 0.03, 0.235, '#dfeaf0', 0); for (const y of [0.03, 0.23]) { b.box('glass', 1.17, 0.006, 0.44, 0, y, 0, '#eaf2f2', 0); for (let i = 0; i < 7; i++) { const x = -0.5 + i * 0.165; if (y > 0.1) { b.soft('paint', 0.12, 0.07, 0.1, x, y + 0.008, 0.06, i % 2 ? '#d9963f' : '#8a5130', 0.8, 0.7).ball('gloss', 0.018, x, y + 0.08, 0.06, i % 2 ? '#fff3dc' : '#e8a0a8'); } else { const t = new THREE.TorusGeometry(0.045, 0.024, 12, 24); t.rotateX(PI / 2); t.translate(x, y + 0.03, 0.06); b.add('gloss', t, ['#e79aa6', '#7a4a30', '#f0d9a6'][i % 3]); } } } });
      b.at(0.55, 1.065, -0.02, 0, () => { b.box('metal', 0.72, 0.42, 0.42, 0, 0.05, -0.02, '#d3d7da', 0.03).box('metal', 0.76, 0.03, 0.46, 0, 0.47, -0.02, '#b8443a', 0.01).box('paint', 0.6, 0.02, 0.3, 0, 0.03, 0.12, BLACK, 0.004).box('paint', 0.64, 0.2, 0.02, 0, 0.12, 0.185, '#33373b', 0.01); for (const s of [-1, 1]) { b.cyl('metal', 0.035, 0.035, 0.06, s * 0.16, 0.26, 0.23, STEEL).rod('paint', [s * 0.16, 0.28, 0.25], [s * 0.16, 0.26, 0.4], 0.013, BLACK); F.mug(b, { x: s * 0.16, y: 0.05, z: 0.22, color: '#f7f3ea' }); } for (let i = 0; i < 5; i++) F.mug(b, { x: -0.26 + i * 0.12, y: 0.5, z: 0, color: i % 2 ? '#f7f3ea' : '#6f8c84' }); for (const s of [-1, 1]) for (const z of [-0.18, 0.14]) b.cyl('metal', 0.02, 0.02, 0.05, s * 0.3, 0, z, BLACK); });
      b.at(1.55, 1.065, 0.05, -0.25, () => { b.box('paint', 0.3, 0.06, 0.3, 0, 0, 0, '#2b2d31', 0.01); b.at(0, 0.06, 0.02, PI, () => { b.box('paint', 0.34, 0.24, 0.02, 0, 0.02, 0, '#2b2d31', 0.008); }); }); });
    on.B(0.7, () => { for (const x of [-1.25, 0, 1.25]) frame(b, 'menu', 1.05, 0.85, x, 2.45, { mat: false, color: BLACK }); for (const y of [1.3, 1.72]) shelfBoard(b, 0, y, 3.8, (w) => { for (let i = 0; i < 24; i++) { const x = -w / 2 + 0.15 + i * 0.152; if (i % 5 === 4) b.at(x, 0, 0, i, () => F.pot(b, { s: 0.42, color: '#c8744c' })); else if (i % 3) F.mug(b, { x, y: 0, z: 0, color: ['#f7f3ea', '#6f8c84', '#d9a94f'][i % 3] }); else b.lathe('gloss', [[0, 0], [0.04, 0], [0.042, 0.15], [0.016, 0.2], [0.016, 0.25]], x, 0, 0, ['#4c6b4a', '#8a4a34', '#d7b36a'][i % 3]); } }); });
    for (const x of [-0.6, 0.35, 1.3, 2.25]) b.at(x, 0, -1.05, 0, () => F.stool(b)); for (const x of [-0.7, 0.7, 2.1]) b.at(x, 0, -1.75, 0, () => F.pendant(b, { H: 3.1, y: 2.12, color: '#33423f', i: 1.5, main: x > 0 && x < 1 }));
    b.at(0, 0, 1.6, 0, () => F.pendant(b, { H: 3.1, y: 2.4, color: '#33423f', i: 1.1 })); const tbl = (x, z) => b.at(x, 0, z, 0, () => { b.lathe('wood', [[0, 0], [0.36, 0], [0.37, 0.015], [0.36, 0.03], [0, 0.03]], 0, 0.71, 0, OAK).cyl('metal', 0.03, 0.03, 0.7, 0, 0.01, 0, BLACK).lathe('metal', [[0, 0.03], [0.06, 0.03], [0.22, 0.01], [0.22, 0], [0, 0]], 0, 0, 0, BLACK); F.mug(b, { x: 0.1, y: 0.74, z: 0.08, color: '#f7f3ea' }); b.at(-0.08, 0.74, -0.05, 0, () => F.pot(b, { s: 0.4, color: '#e8e0d2' })); b.at(0, 0, -0.62, 0, () => F.chair(b, { color: '#33423f', seat: '#c98b4a' })); b.at(0, 0, 0.62, PI, () => F.chair(b, { color: '#33423f', seat: '#c98b4a' })); }); tbl(-2.9, -1.1); tbl(-2.9, 1.2); tbl(3.1, 0.2); b.at(-3.5, 0, -2.85, 0, () => F.plant(b, { s: 1.15, pot: '#c8744c' })); on.R(-0.6, () => { frame(b, 'abstract', 0.7, 0.9, 0.2, 1.8); frame(b, 'sea', 0.6, 0.6, -0.7, 1.8); });
  },
  // a small film theatre with a vertical (9:16) screen; screen picture = 2.7 x 4.8 m, centre (0, 3.1, -3.9)
  cinema(b) {
    const on = shell(b, { w: 9.4, back: 4, front: 8, h: 6, wall: '#5a1f2b', walls: { B: '#3a1620' }, floor: ['fabric', '#5b2630'], ceiling: '#2b1a22', trim: '#2c1218', windows: [], doors: [{ wall: 'R', u: 2.6, color: '#3a1a20' }] });
    b.box('wood', 9.2, 0.45, 1.9, 0, 0, -3.0, '#6b4028', 0.02).box('gloss', 9.2, 0.04, 0.06, 0, 0.43, -2.04, BRASS, 0.005);
    b.box('paint', 3.0, 5.1, 0.08, 0, 0.55, -3.95, '#15141a', 0.03);
    for (const s of [-1, 1]) for (const i of [0, 1, 2]) curtain(b, s * (2.15 + i * 0.95), -0.02 + 0.45, 5.75, 1.15, '#a3222f', s);
    const C0 = b.b.fabric.length; for (let i = C0 - 6; i < C0; i++) b.b.fabric[i].translate(0, 0, -3.85);
    for (let i = 0; i < 14; i++) b.soft('fabric', 0.74, 0.62, 0.22, -4.3 + i * 0.66, 5.38, -3.62, '#8c1b28', 0.8, 0.6);
    b.box('wood', 9.2, 0.1, 0.3, 0, 5.8, -3.65, BRASS, 0.02);
    // the player: a lectern with a big button
    b.at(1.95, 0.45, -2.75, -0.25, () => { b.box('wood', 0.56, 0.86, 0.42, 0, 0, 0, '#7d5233', 0.02).box('metal', 0.62, 0.05, 0.48, 0, 0.86, 0, BRASS, 0.01).box('paint', 0.5, 0.12, 0.36, 0, 0.91, 0, '#24252b', 0.02).cyl('paint', 0.13, 0.13, 0.03, 0, 1.03, 0, '#f1ede4').cyl('gloss', 0.1, 0.09, 0.07, 0, 1.05, 0, '#e0392f'); });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { const x = (i < 4 ? -3.9 : 0.95) + (i % 4) * 0.72 + (i < 4 ? 0 : 0.8); b.at(x, 0, 0.6 + r * 1.25, 0, () => { b.soft('fabric', 0.56, 0.2, 0.56, 0, 0.36, 0, '#b02a36', 0.3).soft('fabric', 0.56, 0.72, 0.17, 0, 0.44, 0.28, '#b02a36', 0.35).box('paint', 0.4, 0.38, 0.4, 0, 0, 0, '#241a1e', 0.02); for (const s of [-1, 1]) b.box('wood', 0.07, 0.05, 0.5, s * 0.33, 0.6, 0, '#6b4028', 0.02).box('paint', 0.05, 0.6, 0.4, s * 0.33, 0, 0, '#241a1e', 0.01); }); }
    for (const s of ['L', 'R']) for (const u of [-1.2, 1.2, 5.2]) on[s](u, () => { b.box('metal', 0.12, 0.3, 0.05, 0, 2.5, 0.03, BRASS, 0.01).lathe('shade', [[0.07, 0], [0.16, 0.3]], 0, 2.55, 0.16, '#ffd9a0').ball('bulb', 0.05, 0, 2.66, 0.16, '#fff6e0'); if (u < 5) b.lamp(0, 2.95, 0.5, 1.1); });
    b.at(0, 0, 1.2, 0, () => { b.lamp(0, 5.4, 0, 2.4, true); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; b.ball('bulb', 0.05, Math.cos(a) * 0.8, 5.85, Math.sin(a) * 0.8, '#fff6e0'); } });
  },
};
ROOMS.livingroom = ROOMS.living; ROOMS.school = ROOMS.classroom; ROOMS.coffee = ROOMS.cafe;
const VIEW = { office: 'city', cafe: 'city', coffee: 'city' };
// a room of any size and style; everything else goes in as models. Metres; openings as in the rooms above
ROOMS.room = (b, g) => {
  const h = g.h || 2.8, each = (m) => (typeof m === 'string' ? { B: m, L: m, R: m, F: m } : m || {}), P = { x: 0, y: h - 0.4, z: 1 };
  shell(b, { w: g.w || 7, back: g.back || 3.4, front: g.front || 6.6, h, wall: g.wall || '#e9e2d4', walls: g.walls || {}, wallMat: each(g.wallMat), ceiling: g.ceiling, trim: g.trim, floor: [g.floor || 'floor', g.floorColor || '#d9ac78'], wainscot: g.wainscot || null, windows: (g.windows || []).map((q) => ({ y: 0.8, w: 1.4, h: 1.4, ...q })), doors: g.doors || [] });
  if (g.pendant !== false) b.at(0, 0, 1.2, 0, () => F.pendant(b, { H: h, y: Math.min(h - 0.5, 2.4), color: g.pendantColor || '#d8c7a4', main: true })); else b.lamps.push({ p: new THREE.Vector3(P.x, P.y, P.z), i: 1, main: true, cool: !!g.coolLight });
};
export const INTERIORS = Object.keys(ROOMS);
export const FURNITURE = ['sofa', 'armchair', 'coffeetable', 'bookshelf', 'plant', 'floorlamp', 'tv', 'chair', 'stool', 'table', 'desk', 'officechair', 'bed', 'nightstand', 'wardrobe', 'rug', 'schooldesk'];

// one piece of furniture as a movable model
export function furniture(d) { const b = new B(d.seed || 5), g = new THREE.Group(); F[d.model](b, d); const G = b.build(); G.scale.setScalar(M * (d.size || 1)); g.add(G); return { group: g, update() {} }; }

// ------------------------------------------------------------------ build + light
const built = new Map(), envs = new Map();
export function buildInterior(renderer, scene, bg, light, FLOOR) {
  const name = bg.world, night = light.night ?? 0, sky = { top: '#3f84d6', horizon: '#cfe4f2', ...(light.sky || {}), ...(bg.sky || {}) };
  const key = name + '|' + (bg.seed || 1) + '|' + FLOOR + (name === 'room' ? JSON.stringify({ ...bg, keepOut: 0, sun: 0, lamps: 0, bounce: 0, sky: 0, view: 0 }) : '');
  if (!built.has(key)) { RectAreaLightUniformsLib.init(); const b = new B(bg.seed || 1); ROOMS[name](b, bg); const g = b.build(); g.traverse((o) => { o.userData.shared = true; }); g.scale.setScalar(M); g.position.y = FLOOR; built.set(key, { g, lamps: b.lamps, windows: b.windows }); }
  const { g: root, lamps, windows } = built.get(key), on = bg.lamps ?? (night > 0.3 ? 1 : 0), lampI = on === true ? 1 : +on;
  // the sun always comes in through the left-hand windows, low enough to reach the floor
  const S = { color: '#fff0d8', intensity: 4.6, ...(light.sun3d || {}), az: -66, ...(bg.sun || {}) }; if (bg.sun?.el == null) S.el = Math.min(38, Math.max(15, light.sun3d?.el ?? 34));
  const el = (S.el * PI) / 180, az = (S.az * PI) / 180, dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const sun = new THREE.DirectionalLight(C(S.color), S.intensity * (night > 0.3 ? 0.5 : 1.75)); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  const sc = sun.shadow.camera, R = 8 * M; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 60 * M; sc.updateProjectionMatrix(); sun.target.position.set(0, FLOOR + 1.2 * M, 1.5 * M); sun.position.copy(sun.target.position).addScaledVector(dir, 30 * M); scene.add(sun, sun.target); sun.target.updateMatrixWorld();
  const day = 1 - night, flat = (light.sun3d?.intensity ?? 4) < 2 && night < 0.3;
  scene.add(new THREE.HemisphereLight(C('#fff6ea').lerp(C(sky.horizon), 0.25), C('#ead9c4'), 0.42 + 0.5 * day + (flat ? 0.5 : 0)));
  // sky light pouring in through each window
  const sc3 = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3();
  const base = new THREE.Matrix4().compose(new THREE.Vector3(0, FLOOR, 0), q, new THREE.Vector3(M, M, M)), vt = viewTex(bg.view || VIEW[name] || 'garden', sky, night);
  for (const w of windows) {
    base.clone().multiply(w.m).decompose(p, q, sc3); const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q), c = new THREE.Vector3(0, (w.h / 2) * M, 0.02 * M).add(p);
    const L = new THREE.RectAreaLight(C(sky.horizon).lerp(C('#ffffff'), 0.65), (flat ? 6 : 4.6) * (0.03 + 0.94 * day), w.w * M, w.h * M); L.position.copy(c); L.lookAt(c.clone().add(n)); scene.add(L); // a light's lookAt points its emitting side at the target
    const V = new THREE.Mesh(new THREE.PlaneGeometry(22 * M, 11 * M), new THREE.MeshBasicMaterial({ map: vt, color: C('#ffffff').multiplyScalar(1 + 0.12 * day), fog: false })); V.position.copy(c).addScaledVector(n, -7 * M); V.position.y = FLOOR + 1.9 * M; V.quaternion.copy(q); V.userData.noAO = true; V.userData.shared = true; scene.add(V);
  }
  for (let i = windows.length; i < 3; i++) scene.add(new THREE.RectAreaLight('#ffffff', 0, 1, 1));
  // lamps: the main one throws real shadows. EVERY room has the same number of lights of each kind (3 windows, 1 main lamp, 3 small):
  // the materials then share one compiled shader; a different count per room recompiles everything and fills the memory.
  const main = lamps.find((l) => l.main), small = lamps.filter((l) => l !== main).slice(0, 3), off = { p: new THREE.Vector3(0, 1.5, 0), i: 0 };
  while (small.length < 3) small.push(off);
  for (const l of [main || { ...off, main: true }, ...small]) { const P = new THREE.PointLight(l.cool ? '#fff4e4' : '#ffd6a6', (l.main ? 11 : 6.5) * l.i * lampI * M * M * 0.42, 0, 2); P.position.copy(l.p).multiplyScalar(M); P.position.y += FLOOR; if (l !== off && l === (main || l) && !small.includes(l)) { P.castShadow = true; P.shadow.mapSize.set(1024, 1024); P.shadow.bias = -0.002; P.shadow.normalBias = 0.06; P.shadow.radius = 5; P.shadow.camera.near = 0.6; P.shadow.camera.far = 14 * M; } scene.add(P); }
  const set = () => { const T = mats(); T.shade.emissiveIntensity = lampI * 1.5; T.bulb.emissiveIntensity = lampI * 5; T.screen.emissiveIntensity = 0.55 + 0.35 * day; if (root.parent !== scene) scene.add(root); };
  // reflections and bounced light come from the room itself
  const ek = key + JSON.stringify([light, bg.sun, lampI, bg.sky]); set(); scene.environmentIntensity = 0.9;
  if (!envs.has(ek)) for (let pass = 0; pass < 2; pass++) { /* second pass = second bounce */ const pm = new THREE.PMREMGenerator(renderer), prev = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = true; envs.set(ek, pm.fromScene(scene, 0.02, 0.1, 200, { position: new THREE.Vector3(0.3 * M, FLOOR + 1.4 * M, 0.9 * M) }).texture); renderer.autoClear = ac; renderer.setRenderTarget(prev); pm.dispose(); scene.environment = envs.get(ek); }
  scene.environment = envs.get(ek); scene.environmentIntensity = bg.bounce ?? 0.95;
  const G = light.grade || {}; // indoors the lamps, not the moon, decide the colour of the picture
  const look = night > 0.3 ? { ...light, grade: { ...G, exposure: 1, temp: [1.03, 1, 0.95], saturation: 1, shadows: ['#3d3550', 0.14], vignette: 0.34 } } : { ...light, grade: { ...G, exposure: (G.exposure || 1) * 1.06, vignette: 0.16, temp: (G.temp || [1, 1, 1]).map((v) => 1 + (v - 1) * 0.5), shadows: ['#5a5060', 0.08] } };
  return { sunDir: dir, height: null, indoor: true, look, ao: { radius: 1.5, thickness: 0.7 }, frame() { set(); }, follow() {} };
}
