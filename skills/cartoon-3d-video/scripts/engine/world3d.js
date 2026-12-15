// world3d.js — real 3D worlds for the cartoon style: solid geometry, a sun with real shadows,
// sky dome with puffy clouds, image-based ambient light, and procedural streets and town houses.
// The 2D cast (characters, props, text) lives inside these worlds as camera-facing cut-outs.
// Scale: M units = 1 metre (a character is about 1.75 m tall). Ground at y = FLOOR.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cullInstances, landSky, makeSky, skyEnvironment, buildLandscape, LANDSCAPES, plant, weather, rnd as _r, TIME } from './nature.js';
import { makeBuild } from './build.js';
import { makeCar } from './vehicles.js';
import { buildInterior, furniture, INTERIORS, FURNITURE } from './interior.js';

export const M = 2.6;
const rnd = (seed) => { let a = seed >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const C = (h) => new THREE.Color(h);

// ------------------------------------------------------------------ textures (canvas, greyscale: tinted by vertex colour)
const texCache = {};
function canvasTex(key, size, draw, repeat = true) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return (texCache[key] = t);
}
const bricksTex = () => canvasTex('bricks', 512, (x, s) => { // 1 tile = 1 m
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, s, s);
  const r = rnd(11), rows = 14, bw = s / 4.5, bh = s / rows;
  for (let j = 0; j < rows; j++) for (let i = -1; i < 6; i++) {
    const g = 205 + Math.floor((r() - 0.5) * 46); x.fillStyle = `rgb(${g},${g},${g})`;
    x.fillRect(i * bw + (j % 2) * bw / 2 + 2, j * bh + 2, bw - 4, bh - 4);
  }
  x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 900; i++) x.fillRect(r() * s, r() * s, 2, 2);
});
const asphaltTex = () => canvasTex('asphalt', 512, (x, s) => { // 1 tile = 4 m
  x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, s, s); const r = rnd(5);
  for (let i = 0; i < 9000; i++) { const g = 150 + Math.floor(r() * 100); x.fillStyle = `rgba(${g},${g},${g},0.5)`; x.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(120,120,120,0.08)'; x.beginPath(); x.ellipse(r() * s, r() * s, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(70,70,70,0.5)'; x.lineWidth = 1.2; for (let i = 0; i < 4; i++) { let a = r() * 6.3, u = r() * s, v = r() * s; x.beginPath(); x.moveTo(u, v); for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 1.1; u += Math.cos(a) * 11; v += Math.sin(a) * 11; x.lineTo(u, v); } x.stroke(); }
});
const pavingTex = () => canvasTex('paving', 512, (x, s) => { // 1 tile = 2 m (4 x 4 slabs... herringbone-ish bricks)
  x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, s, s); const r = rnd(8), n = 8, b = s / n;
  for (let j = 0; j < n * 2; j++) for (let i = 0; i < n; i++) {
    const g = 200 + Math.floor((r() - 0.5) * 40); x.fillStyle = `rgb(${g},${g},${g})`;
    x.fillRect(i * b + ((j % 2) * b) / 2 + 2, (j * b) / 2 + 2, b - 4, b / 2 - 4);
  }
});
const tilesTex = () => canvasTex('rooftiles', 256, (x, s) => {
  x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, s, s); const r = rnd(3), rows = 8, h = s / rows;
  for (let j = 0; j < rows; j++) { const g = 190 + Math.floor((r() - 0.5) * 50); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, j * h, s, h - 3); x.fillStyle = 'rgba(0,0,0,0.15)'; for (let i = 0; i < 8; i++) x.fillRect(i * (s / 8) + (j % 2) * s / 16, j * h, 2, h); }
});
const awningTex = () => canvasTex('awning', 128, (x, s) => { x.fillStyle = '#fff'; x.fillRect(0, 0, s, s); x.fillStyle = '#888'; for (let i = 0; i < 4; i++) x.fillRect(i * s / 4, 0, s / 8, s); });

// world-scale UVs for boxes and extrusions: tile = metres per texture repeat
function worldUV(geo, tile = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2), k = 1 / (tile * M);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
function paint(geo, color, ao = null) { // vertex colours; ao(y) darkens near the ground
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Float32Array(p.count * 3), col = C(color);
  for (let i = 0; i < p.count; i++) { const f = ao ? ao(p.getY(i)) : 1; c[i * 3] = col.r * f; c[i * 3 + 1] = col.g * f; c[i * 3 + 2] = col.b * f; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  return g;
}
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

// 8 rooms seen through a window (curtains, blinds, plants, lamps, shelves; the last two are shop displays). lit = the same rooms at night
function rooms(lit) {
  return canvasTex('rooms' + lit, 2048, (x, S) => {
    const r = rnd(21), c = S / 4;
    for (let i = 0; i < 16; i++) {
      const X = (i % 4) * c, Y = Math.floor(i / 4) * c, shop = i >= 12, on = !lit || (i * 7) % 5 < 3 || shop; x.save(); x.beginPath(); x.rect(X, Y, c, c); x.clip(); x.translate(X, Y);
      const g = x.createLinearGradient(0, 0, 0, c), wall = lit ? (on ? ['#ffd48a', '#d98f45'] : ['#0a0e16', '#06080d']) : shop ? ['#5b5348', '#2e2a26'] : [['#2c3a46', '#151c23'], ['#3a3a3c', '#1c1b1d'], ['#33403c', '#171d1b']][i % 3];
      g.addColorStop(0, wall[0]); g.addColorStop(1, wall[1]); x.fillStyle = g; x.fillRect(0, 0, c, c);
      const ink = (a) => (lit ? (on ? `rgba(90,45,20,${a})` : `rgba(10,14,22,${a})`) : `rgba(10,12,16,${a})`);
      x.fillStyle = ink(0.35); x.fillRect(c * 0.12, c * 0.1, c * 0.76, c * 0.06); // ceiling line
      if (shop) {
        for (let j = 0; j < 3; j++) { x.fillStyle = lit ? '#8a5228' : '#7b6248'; x.fillRect(c * 0.06, c * (0.36 + j * 0.2), c * 0.88, c * 0.02); for (let k = 0; k < 9; k++) { const h = c * (0.05 + r() * 0.1); x.fillStyle = ['#c65a43', '#e0b64a', '#5c8fa0', '#7a9a58', '#d9cdb8', '#a3677e'][Math.floor(r() * 6)]; x.beginPath(); x.roundRect(c * (0.09 + k * 0.094), c * (0.36 + j * 0.2) - h, c * 0.06, h, 8); x.fill(); } }
        x.fillStyle = lit ? '#fff0c4' : '#e9dcc0'; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(c * (0.2 + k * 0.2), c * 0.12, c * 0.035, c * 0.025, 0, 0, 7); x.fill(); }
      } else {
        x.fillStyle = ink(0.4); x.fillRect(c * 0.55, c * 0.5, c * 0.3, c * 0.5); x.fillRect(c * 0.16, c * 0.3, c * 0.2, c * 0.16);
        if (i % 3 === 0) { x.fillStyle = lit && on ? '#fff3cf' : '#cdbb94'; x.beginPath(); x.moveTo(c * 0.64, c * 0.36); x.lineTo(c * 0.76, c * 0.36); x.lineTo(c * 0.8, c * 0.48); x.lineTo(c * 0.6, c * 0.48); x.fill(); }
        const cur = ['#e9e2d2', '#d8cdb9', '#b9c4c6', '#c9a98e'][i % 4];
        if (i % 4 === 3) { for (let y = 0; y < (i > 7 ? 10 : 18); y++) { x.fillStyle = lit && on ? '#f2c27c' : y % 2 ? '#d9d6cd' : '#c3c0b7'; x.fillRect(0, (y * c) / 22, c, c / 26); } }
        else for (const sd of [0, 1]) { const w = c * (0.14 + r() * 0.16); for (let k = 0; k < 7; k++) { const t = k / 7; x.fillStyle = cur; x.globalAlpha = lit && !on ? 0.12 : 0.95; x.fillRect(sd ? c - w + t * w : t * w, 0, w / 7 + 1, c); x.fillStyle = k % 2 ? 'rgba(60,50,40,0.22)' : 'rgba(255,255,255,0.08)'; x.fillRect(sd ? c - w + t * w : t * w, 0, w / 7 + 1, c); } x.globalAlpha = 1; }
        if (i % 5 === 1) { x.fillStyle = lit ? '#3c4a22' : '#4d7a3c'; for (let k = 0; k < 14; k++) { const a = -2.8 + r() * 2.5; x.beginPath(); x.ellipse(c * 0.5 + Math.cos(a) * c * 0.09, c * 0.86 + Math.sin(a) * c * 0.1, c * 0.055, c * 0.018, a, 0, 7); x.fill(); } x.fillStyle = '#a9603f'; x.fillRect(c * 0.45, c * 0.88, c * 0.1, c * 0.12); }
      }
      x.restore();
    }
  }, false);
}
const roomUV = (g, r, shop) => { const uv = g.attributes.uv, i = shop ? 12 + Math.floor(r() * 4) : Math.floor(r() * 12), u0 = (i % 4) / 4, v0 = 1 - (Math.floor(i / 4) + 1) / 4, fl = r() < 0.5; for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + 0.25 * (fl ? 1 - uv.getX(k) : uv.getX(k)), v0 + 0.25 * uv.getY(k)); return g; };

// ------------------------------------------------------------------ materials (shared)
let MAT;
function materials() {
  if (MAT) return MAT;
  const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.7, ...o });
  MAT = {
    brick: weather(S({ map: bricksTex(), bumpMap: bricksTex(), bumpScale: 2.2, roughness: 0.92 }), 0.26, 0.3, 0.14),
    paint: weather(S({ roughness: 0.66 }), 0.1, 0.5, 0.05),
    glass: new THREE.MeshPhysicalMaterial({ map: rooms(0), emissive: '#ffffff', emissiveMap: rooms(1), emissiveIntensity: 0, roughness: 0.04, ior: 2.1, envMapIntensity: 1.15 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff0cc', emissive: '#ffd48a', emissiveIntensity: 0.1, roughness: 0.3 }),
    roof: weather(S({ map: tilesTex(), bumpMap: tilesTex(), bumpScale: 3, roughness: 0.85 }), 0.3, 0.4, 0.12),
    asphalt: weather(S({ map: asphaltTex(), bumpMap: asphaltTex(), bumpScale: 0.9, roughness: 0.9 }), 0.3, 0.16, 0.1),
    paving: weather(S({ map: pavingTex(), bumpMap: pavingTex(), bumpScale: 1.6, roughness: 0.88 }), 0.2, 0.4, 0.12),
    awning: S({ map: awningTex(), roughness: 0.85, side: THREE.DoubleSide }),
    leaf: weather(S({ roughness: 0.85 }), 0.3, 3, 0.4),
  };
  return MAT;
}

// ------------------------------------------------------------------ town house (local: facade on z = 0 facing +z, centred on x)
const BRICK = ['#c9694c', '#d27a52', '#b85a45', '#c4785a', '#a9695a', '#d9986c', '#9c5a4e', '#cfa27a'];
const PAINTED = ['#e9dcc0', '#d9e3e8', '#c8d6c4', '#f0d7b8', '#b9c7d8', '#ead1cf'];
const DOORS = ['#2d5a86', '#2b6a4d', '#7a2b2b', '#30343c', '#8a5a2b', '#3e6f7a'];
const AWN = ['#d64a3f', '#2a7f62', '#e3a33a', '#3a6db4', '#7a3d8a'];

function house(out, r, W, opt = {}) {
  const floors = opt.floors || 2 + Math.floor(r() * 3), gH = 3.6, fH = 3.0;
  const H = gH + floors * fH, D = 10;
  const painted = r() < 0.28, wall = painted ? PAINTED[Math.floor(r() * PAINTED.length)] : BRICK[Math.floor(r() * BRICK.length)];
  const trim = r() < 0.8 ? '#f3efe6' : '#e8d9b5', frame = '#f6f4ee', glassC = r() < 0.5 ? '#26384a' : '#2e3f52';
  const ao = (y) => 0.55 + 0.45 * Math.min(1, (y + 0.0) / (1.4 * M)); // darker at the foot of the wall
  const push = (mat, g) => out[mat].push(g);
  const m = (v) => v * M;
  // body
  push(painted ? 'paint' : 'brick', paint(worldUV(box(m(W), m(H), m(D), 0, m(H / 2), -m(D / 2)), 1), wall, ao));
  // plinth + cornice
  push('paint', paint(box(m(W) + 0.02, m(0.45), m(0.12) + 0.02, 0, m(0.225), m(0.03)), '#6f6a66'));
  push('paint', paint(box(m(W + 0.24), m(0.32), m(0.4), 0, m(H - 0.1), m(0.12)), trim));
  // gable
  const top = opt.top || ['step', 'bell', 'neck', 'gable', 'step', 'flat'][Math.floor(r() * 6)];
  const hw = m(W / 2), base = m(H);
  const s = new THREE.Shape();
  if (top === 'step') {
    const steps = 4, sw = (m(W) * 0.36) / steps, sh = m(0.95);
    s.moveTo(-hw, base);
    for (let i = 0; i < steps; i++) { s.lineTo(-hw + i * sw, base + (i + 1) * sh); s.lineTo(-hw + (i + 1) * sw, base + (i + 1) * sh); }
    s.lineTo(-hw + steps * sw, base + steps * sh + m(1.1)); s.lineTo(hw - steps * sw, base + steps * sh + m(1.1));
    for (let i = steps - 1; i >= 0; i--) { s.lineTo(hw - (i + 1) * sw, base + (i + 1) * sh); s.lineTo(hw - i * sw, base + (i + 1) * sh); }
    s.lineTo(hw, base);
  } else if (top === 'bell' || top === 'neck') {
    const nw = m(W) * 0.28, nh = m(top === 'bell' ? 4.2 : 3.6);
    s.moveTo(-hw, base);
    s.quadraticCurveTo(-hw, base + m(1.4), -nw, base + m(1.6));
    s.lineTo(-nw, base + nh - (top === 'bell' ? m(0.9) : 0));
    if (top === 'bell') s.quadraticCurveTo(-nw, base + nh + m(0.3), 0, base + nh + m(0.3)), s.quadraticCurveTo(nw, base + nh + m(0.3), nw, base + nh - m(0.9));
    else s.lineTo(-nw - m(0.2), base + nh), s.lineTo(nw + m(0.2), base + nh), s.lineTo(nw, base + nh - 0.01);
    s.lineTo(nw, base + m(1.6)); s.quadraticCurveTo(hw, base + m(1.4), hw, base);
  } else if (top === 'gable') { s.moveTo(-hw, base); s.lineTo(0, base + m(W * 0.62)); s.lineTo(hw, base); }
  else { s.moveTo(-hw, base); s.lineTo(-hw, base + m(0.9)); s.lineTo(hw, base + m(0.9)); s.lineTo(hw, base); }
  s.lineTo(-hw, base);
  const gab = new THREE.ExtrudeGeometry(s, { depth: m(0.45), bevelEnabled: false, curveSegments: 10 }); gab.translate(0, 0, -m(0.3));
  push(painted ? 'paint' : 'brick', paint(worldUV(gab, 1), wall));
  // pitched roof behind the gable
  const rh = top === 'flat' ? 0.6 : Math.min(W * 0.7, 5.5);
  const tri = new THREE.Shape(); tri.moveTo(-hw * 0.98, base); tri.lineTo(0, base + m(rh)); tri.lineTo(hw * 0.98, base); tri.lineTo(-hw * 0.98, base);
  const roof = new THREE.ExtrudeGeometry(tri, { depth: m(D - 0.6), bevelEnabled: false }); roof.translate(0, 0, -m(D));
  push('roof', paint(worldUV(roof, 1.2), r() < 0.6 ? '#7d3a2f' : '#4b4f57'));
  // gable ornament: round window or anchor plate
  if (top !== 'flat') {
    const oy = base + m(top === 'gable' ? W * 0.28 : 2.2);
    const ring = new THREE.TorusGeometry(m(0.38), m(0.07), 8, 24); ring.translate(0, oy, m(0.2)); push('paint', paint(ring, frame));
    const disc = new THREE.CircleGeometry(m(0.36), 24); disc.translate(0, oy, m(0.17)); push('glass', paint(roomUV(disc, r, false), '#ffffff'));
  }
  // windows on the upper floors
  const cols = W > 6.2 ? 3 : 2, ww = Math.min(1.25, (W - 1.2) / cols - 0.55), wh = 1.75;
  for (let f = 0; f < floors; f++) {
    const y = gH + f * fH + 0.55;
    for (let i = 0; i < cols; i++) {
      const x = -W / 2 + (W / cols) * (i + 0.5);
      window3d(out, m(x), m(y), m(ww), m(wh), frame, glassC, f === 0 && r() < 0.45 ? AWN[Math.floor(r() * AWN.length)] : null, r);
    }
  }
  // string courses, drainpipe, chimney and gutter
  for (let f = 0; f < floors; f++) push('paint', paint(box(m(W) + 0.02, m(0.12), m(0.09), 0, m(gH + f * fH + 0.02), m(0.03)), trim));
  { const px = W / 2 - 0.1, pipe = new THREE.CylinderGeometry(m(0.05), m(0.05), m(H - 0.3), 8); pipe.translate(m(px), m((H - 0.3) / 2), m(0.1)); push('paint', paint(pipe, '#4c5054')); for (let i = 0; i < 4; i++) push('paint', paint(box(m(0.16), m(0.05), m(0.1), m(px), m(1 + i * 2.6), m(0.07)), '#3c4044')); }
  if (r() < 0.75) { const cxx = (r() < 0.5 ? -1 : 1) * W * 0.27, cy = H + rh * 0.45; push('brick', paint(worldUV(box(m(0.75), m(2.6), m(0.75), m(cxx), m(cy + 1.0), -m(3.6)), 1), wall)); push('paint', paint(box(m(0.9), m(0.14), m(0.9), m(cxx), m(cy + 2.3), -m(3.6)), '#8d857b')); for (const o of [-0.18, 0.18]) { const pot = new THREE.CylinderGeometry(m(0.11), m(0.14), m(0.4), 10); pot.translate(m(cxx + o), m(cy + 2.55), -m(3.6)); push('paint', paint(pot, '#a85a3c')); } }
  // ground floor: shop or door + window
  const shop = opt.shop ?? r() < 0.55, door = DOORS[Math.floor(r() * DOORS.length)];
  const dx = shop ? W / 2 - 0.95 : (r() < 0.5 ? -W / 2 + 1.1 : W / 2 - 1.1);
  push('paint', paint(box(m(1.3), m(2.75), m(0.16), m(dx), m(1.375), m(0.06)), frame));
  push('paint', paint(box(m(1.0), m(2.5), m(0.1), m(dx), m(1.25), m(0.12)), door));
  for (const [py, ph] of [[0.55, 0.7], [1.45, 0.75]]) for (const ox of [-0.23, 0.23]) { push('paint', paint(box(m(0.36), m(ph), m(0.03), m(dx + ox), m(py), m(0.175)), '#' + C(door).multiplyScalar(0.72).getHexString())); push('paint', paint(box(m(0.28), m(ph - 0.08), m(0.035), m(dx + ox), m(py), m(0.18)), door)); }
  push('glass', paint(roomUV(box(m(0.8), m(0.34), m(0.03), m(dx), m(2.2), m(0.175)), r, false), '#ffffff'));
  push('paint', paint(box(m(0.08), m(0.08), m(0.12), m(dx + 0.32), m(1.2), m(0.2)), '#d9b44a'));
  push('paint', paint(box(m(1.5), m(0.18), m(0.5), m(dx), m(0.09), m(0.25)), '#a7a29a')); // step
  if (shop) {
    const x0 = -W / 2 + 0.35, x1 = dx - 0.8, sw = x1 - x0, cx = (x0 + x1) / 2;
    window3d(out, m(cx), m(0.55), m(sw - 0.1), m(2.15), frame, glassC, null, r, true);
    push('paint', paint(box(m(sw + 0.2), m(0.5), m(0.2), m(cx), m(0.25), m(0.08)), '#5a5550'));
    const awn = AWN[Math.floor(r() * AWN.length)];
    const ag = new THREE.BoxGeometry(m(sw + 0.5), m(0.05), m(1.3)); ag.rotateX(0.42); ag.translate(m(cx), m(3.0), m(0.62));
    const uv = ag.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (sw + 0.5) / 0.9);
    push('awning', paint(ag, awn));
    push('awning', paint(box(m(sw + 0.5), m(0.28), m(0.04), m(cx), m(2.62), m(1.23)), awn));
    push('paint', paint(box(m(sw + 0.3), m(0.46), m(0.1), m(cx), m(3.25), m(0.06)), '#' + C(awn).multiplyScalar(0.45).getHexString())); // fascia board
    for (let i = 0; i < 2; i++) { const bx = cx + (i ? 1 : -1) * (sw / 2 - 0.35), pot = new THREE.CylinderGeometry(m(0.24), m(0.18), m(0.42), 14); pot.translate(m(bx), m(0.21), m(0.75)); push('paint', paint(pot, '#8d6a50')); for (let k = 0; k < 9; k++) { const b = new THREE.IcosahedronGeometry(m(0.11 + r() * 0.08), 1); b.translate(m(bx + (r() - 0.5) * 0.36), m(0.5 + r() * 0.34), m(0.75 + (r() - 0.5) * 0.36)); push('leaf', paint(b, ['#4f7f36', '#6b9a44', '#3f6c30'][k % 3])); } }
  } else {
    const wx = dx < 0 ? W / 2 - 1.3 : -W / 2 + 1.3;
    window3d(out, m(wx), m(0.9), m(1.2), m(1.8), frame, glassC, null, r);
  }
}

function window3d(out, x, y, w, h, frame, glassC, flowers, r, shop = false) {
  const t = 0.08 * M, d = 0.07 * M;
  out.glass.push(paint(roomUV(box(w, h, 0.02, x, y + h / 2, 0.012), r, shop), '#ffffff'));
  out.paint.push(paint(box(w + t * 2, t, d, x, y + h + t / 2, d / 2), frame));
  out.paint.push(paint(box(w + t * 2, t, d, x, y - t / 2, d / 2), frame));
  out.paint.push(paint(box(t, h, d, x - w / 2 - t / 2, y + h / 2, d / 2), frame));
  out.paint.push(paint(box(t, h, d, x + w / 2 + t / 2, y + h / 2, d / 2), frame));
  out.paint.push(paint(box(t * 0.6, h, d * 0.6, x, y + h / 2, d * 0.3), frame));
  out.paint.push(paint(box(w, t * 0.6, d * 0.6, x, y + h * 0.62, d * 0.3), frame));
  out.paint.push(paint(box(w + t * 2.6, t * 0.7, d * 2.4, x, y - t * 1.2, d * 1.2), '#e9e4da')); // sill
  // a lintel stone above
  out.paint.push(paint(box(w + t * 3, t * 1.1, d * 0.6, x, y + h + t * 1.7, d * 0.3), '#efe8da'));
  if (flowers) {
    out.paint.push(paint(box(w * 0.95, 0.22 * M, 0.3 * M, x, y - 0.05 * M, 0.3 * M), '#6b4a32'));
    for (let i = 0; i < 6; i++) {
      const b = new THREE.IcosahedronGeometry(0.17 * M * (0.8 + r() * 0.4), 1); b.translate(x - w * 0.4 + (w * 0.8 * i) / 5, y + 0.15 * M, 0.32 * M);
      out.leaf.push(paint(b, i % 2 ? flowers : '#4f8a3a'));
    }
  }
}

// ------------------------------------------------------------------ street furniture
function tree3d(out, x, z, s, r, F) {
  out.trees.push({ x: x / M, z: z / M, y: F / M + 0.14, s: s * (0.9 + r() * 0.2), ry: r() * 6.28, tint: 0.9 + r() * 0.2, warm: 0.96 + r() * 0.08 });
  const soil = new THREE.CylinderGeometry(0.62 * M, 0.62 * M, 0.03 * M, 20); soil.translate(x, F + 0.155 * M, z); out.paint.push(paint(soil, '#5a4636'));
  const ring = new THREE.TorusGeometry(0.64 * M, 0.04 * M, 6, 28); ring.rotateX(Math.PI / 2); ring.translate(x, F + 0.165 * M, z); out.paint.push(paint(ring, '#4a4e52'));
}
function lamp3d(out, x, z, F) {
  const at = (g, y, c, k = 'paint') => { g.translate(x, F + y * M, z); out[k].push(paint(g, c)); }, I = '#2b3036';
  at(new THREE.CylinderGeometry(0.13 * M, 0.17 * M, 0.5 * M, 12), 0.25, I); at(new THREE.TorusGeometry(0.11 * M, 0.03 * M, 8, 16).rotateX(Math.PI / 2), 0.55, I); at(new THREE.CylinderGeometry(0.045 * M, 0.075 * M, 3.5 * M, 12), 2.3, I);
  at(new THREE.TorusGeometry(0.07 * M, 0.025 * M, 8, 16).rotateX(Math.PI / 2), 3.75, I); at(new THREE.BoxGeometry(0.62 * M, 0.04 * M, 0.04 * M), 3.6, I);
  at(new THREE.CylinderGeometry(0.2 * M, 0.12 * M, 0.5 * M, 6), 4.3, '#fff3c6', 'lamp'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, g = new THREE.CylinderGeometry(0.014 * M, 0.014 * M, 0.52 * M, 5); g.rotateX(0.155); g.translate(0, 0, 0.165 * M); g.rotateY(a); at(g, 4.3, I); }
  at(new THREE.CylinderGeometry(0.05 * M, 0.28 * M, 0.2 * M, 6), 4.65, I); at(new THREE.SphereGeometry(0.05 * M, 10, 8), 4.8, I); at(new THREE.CylinderGeometry(0.14 * M, 0.1 * M, 0.06 * M, 6), 4.03, I);
}
function bench(out, x, z, ry, F) {
  const gs = [], add = (g, c) => gs.push(paint(g, c)), m = (v) => v * M;
  for (let i = 0; i < 4; i++) add(box(m(1.7), m(0.04), m(0.095), 0, m(0.45), m(-0.17 + i * 0.115)), i % 2 ? '#9a6b42' : '#8a5d38');
  for (let i = 0; i < 3; i++) { const g = box(m(1.7), m(0.1), m(0.035), 0, 0, 0); g.rotateX(-0.2); g.translate(0, m(0.58 + i * 0.13), m(-0.24 - i * 0.027)); add(g, i % 2 ? '#8a5d38' : '#9a6b42'); }
  for (const s of [-0.7, 0.7]) { add(box(m(0.05), m(0.45), m(0.05), m(s), m(0.22), m(0.16)), '#2b3036'); add(box(m(0.05), m(0.95), m(0.05), m(s), m(0.45), m(-0.25)), '#2b3036'); add(box(m(0.05), m(0.04), m(0.46), m(s), m(0.42), m(-0.03)), '#2b3036'); add(box(m(0.05), m(0.035), m(0.42), m(s), m(0.66), m(-0.02)), '#2b3036'); }
  const mx = new THREE.Matrix4().makeRotationY(ry).setPosition(x, F, z); for (const g of gs) { g.applyMatrix4(mx); out.paint.push(g); }
}
function bin(out, x, z, F) { const g = new THREE.CylinderGeometry(0.24 * M, 0.2 * M, 0.8 * M, 16); g.translate(x, F + 0.42 * M, z); out.paint.push(paint(g, '#39463c')); const t = new THREE.TorusGeometry(0.24 * M, 0.025 * M, 8, 20); t.rotateX(Math.PI / 2); t.translate(x, F + 0.83 * M, z); out.paint.push(paint(t, '#23282a')); const d = new THREE.CircleGeometry(0.21 * M, 18); d.rotateX(-Math.PI / 2); d.translate(x, F + 0.8 * M, z); out.paint.push(paint(d, '#101214')); }
function bollard(out, x, z, F) { const b = new THREE.CylinderGeometry(0.08 * M, 0.1 * M, 0.9 * M, 10); b.translate(x, F + 0.45 * M, z); out.paint.push(paint(b, '#3a3f46')); const c = new THREE.SphereGeometry(0.09 * M, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); c.translate(x, F + 0.9 * M, z); out.paint.push(paint(c, '#3a3f46')); }

// ------------------------------------------------------------------ the town: a crossroads with houses on all four corners
// opts: { center: [x, z], length: m, cross: true, seed, trees: true }
// Layout in metres from the junction centre: carriageway |a| < 3, bike lane 3..4.6 (red), kerb, pavement 4.6..7.6, facades at 7.6.
function town(F, opts = {}) {
  const r = rnd(opts.seed || 7), out = { brick: [], paint: [], glass: [], roof: [], asphalt: [], paving: [], awning: [], leaf: [], lamp: [], trees: [] };
  PLACE_Y = F + 0.15 * M;
  const [cx, cz] = opts.center || [0, 0], L = opts.length || 140, Lx = opts.crossLength || 110, m = (v) => v * M;
  const RO = 3, BK = 4.6, PV = 7.6, curbH = 0.15;
  // ground: asphalt everywhere (big), pavements raised on the four corners
  const ground = new THREE.PlaneGeometry(m(L * 2.4), m(L * 2.4)); ground.rotateX(-Math.PI / 2); ground.translate(0, F, 0);
  out.asphalt.push(paint(worldUV(ground, 4), '#8b8a88'));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // pavement slab of each corner block (L-shaped: along both streets) + the block interior
    const blk = box(m(L), m(curbH), m(L), sx * m(BK + L / 2), F + m(curbH / 2), sz * m(BK + L / 2));
    out.paving.push(paint(worldUV(blk, 2), '#c9c2b6'));
    // kerb stones
    out.paint.push(paint(box(m(0.25), m(curbH + 0.02), m(L), sx * m(BK + 0.125), F + m(curbH / 2), sz * m(BK + L / 2)), '#e2ddd3'));
    out.paint.push(paint(box(m(L), m(curbH + 0.02), m(0.25), sx * m(BK + L / 2), F + m(curbH / 2), sz * m(BK + 0.125)), '#e2ddd3'));
    // red bike lanes
    const bl = box(m(BK - RO), 0.02, m(L), sx * m((RO + BK) / 2), F + 0.04, sz * m(BK + L / 2)); out.asphalt.push(paint(worldUV(bl, 4), '#a8433b'));
    const bl2 = box(m(L), 0.02, m(BK - RO), sx * m(BK + L / 2), F + 0.04, sz * m((RO + BK) / 2)); out.asphalt.push(paint(worldUV(bl2, 4), '#a8433b'));
  }
  // lane markings: dashed centre lines + zebra crossings on all four arms + stop lines
  const dash = (x, z, w, d) => out.paint.push(paint(box(w, 0.02, d, x, F + 0.06, z), '#f1eee6'));
  for (let a = BK + 6; a < L; a += 5) { for (const s of [-1, 1]) { dash(0, s * m(a), m(0.15), m(2.5)); dash(s * m(a), 0, m(2.5), m(0.15)); } }
  for (const s of [-1, 1]) {
    for (let i = -5; i <= 5; i++) { dash(m(i * 0.82), s * m(BK + 1.6), m(0.45), m(2.8)); dash(s * m(BK + 1.6), m(i * 0.82), m(2.8), m(0.45)); }
    dash(m(s * 1.5), s * m(BK + 3.6), m(3), m(0.35)); dash(-s * m(BK + 3.6), m(s * 1.5), m(0.35), m(3));
  }
  // houses: along the main street (x = ±PV, facing the street) and the cross street (z = ±PV)
  const row = (len, place) => { let a = PV + 0.2; while (a < len) { const W = 4.6 + r() * 2.6; place(a + W / 2, W); a += W + 0.02; } };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    row(L, (a, W) => { const g = { brick: [], paint: [], glass: [], roof: [], awning: [], leaf: [] }; house(g, r, W); if ((opts.clear || []).some((q) => q.side === sx && sz * a + W / 2 > q.from && sz * a - W / 2 < q.to)) return; place(out, g, sx * m(PV), sz * m(a), sx < 0 ? Math.PI / 2 : -Math.PI / 2); });
    row(Lx, (a, W) => { if (a < PV + 10.5) return; const g = { brick: [], paint: [], glass: [], roof: [], awning: [], leaf: [] }; house(g, r, W); place(out, g, sx * m(a), sz * m(PV), sz < 0 ? 0 : Math.PI); });
  }
  // trees, lamps, bollards on the pavements
  if (opts.trees !== false) for (const s of [-1, 1]) for (let a = 14; a < L; a += 13) {
    tree3d(out, s * m(6.3), m(a + r() * 2), 1, r, F); tree3d(out, s * m(6.3), -m(a + r() * 2), 1, r, F);
    if (a < Lx) { tree3d(out, m(a + 3), s * m(6.3), 0.95, r, F); tree3d(out, -m(a + 3), s * m(6.3), 0.95, r, F); }
  }
  for (const s of [-1, 1]) for (let a = 10; a < L; a += 18) { lamp3d(out, s * m(5.2), m(a), F); lamp3d(out, -s * m(5.2), -m(a), F); }
  for (const s of [-1, 1]) for (let a = 20; a < L; a += 26) for (const t of [-1, 1]) { if (opts.walk && s > 0 && t < 0) continue; bench(out, s * m(5.75), t * m(a), s > 0 ? Math.PI / 2 : -Math.PI / 2, F + m(curbH)); bin(out, s * m(5.6), t * m(a + 1.5), F + m(curbH)); }
  // manhole covers and gutter drains
  for (let i = 0; i < 7; i++) { const g = new THREE.CylinderGeometry(m(0.33), m(0.33), 0.03, 26); g.translate(m(i % 2 ? 1.3 : -1.4), F + 0.03, m(-44 + i * 15 + r() * 3)); out.paint.push(paint(g, '#3d3f41')); const q = new THREE.TorusGeometry(m(0.25), m(0.018), 5, 26); q.rotateX(Math.PI / 2); q.translate(m(i % 2 ? 1.3 : -1.4), F + 0.05, g.attributes.position.getZ(g.attributes.position.count - 1)); out.paint.push(paint(q, '#2b2d2f')); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) bollard(out, sx * m(BK + 0.6 + i * 0.9), sz * m(BK + 0.5), F + m(0.15));
  const group = new THREE.Group();
  const mats = materials();
  plant(group, 'tree', out.trees, [0, 0], 60);
  for (const k of Object.keys(out)) {
    if (k === 'trees' || !out[k].length) continue;
    const geo = mergeGeometries(out[k].map((g) => (g.index ? g.toNonIndexed() : g)), false);
    const mesh = new THREE.Mesh(geo, mats[k]); mesh.castShadow = k !== 'asphalt' && k !== 'paving'; mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.position.set(cx, 0, cz);
  return group;
}
let PLACE_Y = 0;
function place(out, g, x, z, ry) {
  const mtx = new THREE.Matrix4().makeRotationY(ry).setPosition(x, PLACE_Y, z);
  for (const k of Object.keys(g)) for (const geo of g[k]) { geo.applyMatrix4(mtx); out[k].push(geo); }
}

// ------------------------------------------------------------------ models (moving objects): car, traffic light
export function makeModel(d, F, models = {}) {
  const kind = d.model;
  if (kind === 'car') return car3d(d);
  if (kind === 'cinema') return cinema3d(d);
  if (kind === 'pedlight') return pedLight3d(d);
  if (kind === 'trafficlight') return trafficLight3d(d);
  if (FURNITURE.includes(kind)) return furniture(d);
  if (isBuilt(d, models)) return makeBuild(d, { night: NIGHT, roomUV, windows: () => materials().glass }, models);
  console.warn('unknown model', kind, '- use build, a name from spec.models,', BUILT.join(', '), FURNITURE.join(', ')); return { group: new THREE.Group(), update() {} };
}
const BUILT = ['build', 'house', 'animal', 'tree', 'hull', 'rock', 'fence', 'roof', 'wall', 'smoke', 'light', 'flag', 'text', 'flowers', 'stairs'];
export const isBuilt = (d, models = {}) => !!models[d.model] || BUILT.includes(d.model);
function car3d(d) {
  const c = makeCar(d, { night: NIGHT }), m = (v) => v * M;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(m(4.9), m(2.3)), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, map: blobTex() }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.08; c.group.add(shadow); return c;
}
let _blob;
function blobTex() {
  if (_blob) return _blob;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return (_blob = new THREE.CanvasTexture(c));
}
// pedestrian light: base at the ground, facing +z; d.state 'red' | 'green'
function pedLight3d(d) {
  const g = new THREE.Group(), m = (v) => v * M, metal = new THREE.MeshStandardMaterial({ color: '#2c3036', roughness: 0.45, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(m(0.06), m(0.07), m(3), 14), metal); pole.position.y = m(1.5); pole.castShadow = true; g.add(pole);
  const body = new THREE.Mesh(new THREE.BoxGeometry(m(0.44), m(0.86), m(0.2)), metal); body.position.set(0, m(2.65), m(0.16)); body.castShadow = true; g.add(body);
  ['red', 'green'].forEach((k, i) => {
    const on = (d.state || 'red') === k, c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#0c0d10'; x.fillRect(0, 0, 512, 512);
    const col = on ? (k === 'red' ? '#ff3a2c' : '#2fe878') : '#23262b'; x.strokeStyle = x.fillStyle = col; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.arc(256, 92, 44, 0, 7); x.fill(); x.lineWidth = 74; x.beginPath(); x.moveTo(256, 190); x.lineTo(256, 280); x.stroke(); x.lineWidth = 36;
    const L = k === 'red' ? [[[206, 180], [196, 300]], [[306, 180], [316, 300]], [[236, 300], [232, 440]], [[276, 300], [280, 440]]] : [[[230, 180], [150, 270]], [[282, 180], [350, 260]], [[246, 300], [170, 440]], [[266, 300], [340, 440]]];
    for (const [a, b] of L) { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const q = new THREE.Mesh(new THREE.PlaneGeometry(m(0.35), m(0.35)), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: on ? 1.1 : 0.1, roughness: 0.4 })); q.position.set(0, m(2.86 - i * 0.41), m(0.265)); g.add(q);
    const vis = new THREE.Mesh(new THREE.BoxGeometry(m(0.4), m(0.025), m(0.2)), metal); vis.position.set(0, m(3.05 - i * 0.41), m(0.34)); g.add(vis);
  });
  return { group: g, update() {} };
}
// a cinema front: base centre at the facade line, facing +z; w = width in metres
function cinema3d(d) {
  const g = new THREE.Group(), W = d.w || 10, m = (v) => v * M, mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  const add = (w, h, dp, x, y, z, mt, sh = true) => { const q = new THREE.Mesh(new THREE.BoxGeometry(m(w), m(h), m(dp)), mt); q.position.set(m(x), m(y + h / 2), m(z)); q.castShadow = sh; q.receiveShadow = true; g.add(q); return q; };
  const red = mat('#8f2430'), cream = mat('#efe0c0'), dark = mat('#17141a'), gold = mat('#d9a441', { metalness: 0.5, roughness: 0.35 }), glow = mat('#fff2cf', { emissive: '#ffd98a', emissiveIntensity: 0.9 }), DW = 2.6, DH = 2.9;
  const s = (W - DW) / 2; for (const k of [-1, 1]) add(s, 3.4, 6, k * (DW + s) / 2, 0, -3, red); add(DW, 0.5, 6, 0, DH, -3, red);
  add(W, 6.4, 6, 0, 3.4, -3, red); add(W + 0.3, 0.45, 6.2, 0, 9.8, -3, cream); for (const k of [-1, 1]) add(s, 0.5, 0.08, k * (DW + s) / 2, 0, 0.04, cream);
  for (const x of [-1, 1]) for (const t of [0.46, 0.3]) add(0.35, 5.2, 0.18, x * W * t, 4.4, 0.09, cream);
  add(DW, DH, 0.1, 0, 0, -2.2, dark, false); add(DW, 0.04, 2.3, 0, 0, -1.1, mat('#a3222f')); add(DW - 0.3, 0.06, 1.6, 0, DH - 0.1, -1.1, glow, false);
  for (const k of [-1, 1]) { add(0.1, DH, 0.16, k * DW / 2, 0, 0.02, gold); const lf = add(1.15, DH - 0.15, 0.05, k * (DW / 2 - 0.02), 0, 0.55, mat('#7a1c27')); lf.rotation.y = k * 1.5; }
  // canopy with rows of bulbs
  add(W * 0.74, 0.75, 1.7, 0, 3.3, 0.85, cream); add(W * 0.74 + 0.1, 0.08, 1.8, 0, 3.24, 0.85, gold); add(W * 0.74 + 0.1, 0.08, 1.8, 0, 4.05, 0.85, gold);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(m(0.06), 10, 8), glow, 200), mx = new THREE.Matrix4(); let n = 0;
  const bulb = (x, y, z) => { if (n < 200) bulbs.setMatrixAt(n++, mx.makeTranslation(m(x), m(y), m(z))); };
  const cw = W * 0.74; for (const y of [3.42, 3.93]) for (let i = 0; i <= 26; i++) bulb(-cw / 2 + 0.1 + (i / 26) * (cw - 0.2), y, 1.73);
  const panel = (w, h, x, y, z, draw, em = 0.2) => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const q = new THREE.Mesh(new THREE.PlaneGeometry(m(w), m(h)), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: em, roughness: 0.6 })); q.position.set(m(x), m(y), m(z)); g.add(q); };
  panel(cw - 0.3, 0.4, 0, 3.675, 1.715, (x, w, h) => { x.fillStyle = '#fff8e4'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a1a1e'; x.font = `700 ${h * 0.78}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d.show || 'HOY: ANIMACIÓN 3D', w / 2, h * 0.55); });
  // sign
  add(5.2, 1.9, 0.3, 0, 5.2, 0.25, gold); panel(4.9, 1.6, 0, 6.15, 0.42, (x, w, h) => { x.fillStyle = '#b3202e'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff3cf'; x.font = `700 ${h * 0.86}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d.sign || 'CINE', w / 2, h * 0.55); }, 0.3);
  for (let i = 0; i <= 18; i++) for (const y of [5.3, 7.0]) bulb(-2.5 + (i / 18) * 5, y, 0.45); for (let i = 1; i < 6; i++) for (const k of [-1, 1]) bulb(k * 2.52, 5.3 + i * 0.29, 0.45);
  bulbs.count = n; g.add(bulbs);
  // posters
  const names = d.posters || ['MUNDOS', 'CASAS'], post = [['#f2b63c', '#2f7f6b', names[0]], ['#3f84c6', '#e7663f', names[1]]];
  post.forEach(([a, b, t], i) => { const x = (i ? 1 : -1) * (DW / 2 + s * 0.48); add(1.5, 2.1, 0.08, x, 0.75, 0.05, gold); panel(1.34, 1.94, x, 1.8, 0.1, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; if (i) { c.beginPath(); c.moveTo(w * 0.15, h * 0.5); c.lineTo(w * 0.5, h * 0.22); c.lineTo(w * 0.85, h * 0.5); c.fill(); c.fillRect(w * 0.24, h * 0.5, w * 0.52, h * 0.26); } else { c.beginPath(); c.moveTo(0, h * 0.75); c.lineTo(w * 0.35, h * 0.3); c.lineTo(w * 0.6, h * 0.58); c.lineTo(w * 0.78, h * 0.4); c.lineTo(w, h * 0.75); c.fill(); } c.fillStyle = '#fff8e8'; c.font = `700 ${w * 0.2}px Fredoka, sans-serif`; c.textAlign = 'center'; c.fillText(t, w / 2, h * 0.91); }, 0.06); });
  return { group: g, update() {} };
}
const LAMPS = { red: '#ff2b1f', amber: '#ffae00', green: '#22e06e' };
function trafficLight3d(d) {
  const g = new THREE.Group(), m = (v) => v * M;
  const metal = new THREE.MeshStandardMaterial({ color: '#2c3036', roughness: 0.45, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(m(0.07), m(0.09), m(3.2), 12), metal); pole.position.y = m(1.6); pole.castShadow = true; g.add(pole);
  const head = new THREE.Mesh(new RoundedBoxGeometry(m(0.42), m(1.2), m(0.32), 3, m(0.06)), metal); head.position.set(0, m(3.5), 0); head.castShadow = true; g.add(head);
  const back = new THREE.Mesh(new THREE.BoxGeometry(m(0.62), m(1.4), m(0.03)), new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.6 })); back.position.set(0, m(3.5), -m(0.17)); g.add(back);
  const lamps = {};
  ['red', 'amber', 'green'].forEach((n, i) => {
    const y = m(3.88 - i * 0.38);
    const mat = new THREE.MeshStandardMaterial({ color: '#222', emissive: LAMPS[n], emissiveIntensity: 0, roughness: 0.3 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(m(0.12), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat); lens.rotation.x = Math.PI / 2; lens.position.set(0, y, m(0.16)); g.add(lens);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(m(0.16), m(0.16), m(0.2), 16, 1, true, -Math.PI / 2, Math.PI), metal); visor.rotation.x = Math.PI / 2; visor.rotation.y = Math.PI; visor.position.set(0, y + m(0.02), m(0.26));
    visor.material = metal; g.add(visor);
    lamps[n] = mat;
  });
  const glow = new THREE.PointLight('#ff3020', 0, m(4), 2); glow.position.set(0, m(3.5), m(0.6)); g.add(glow);
  return {
    group: g,
    update(st) {
      let state = d.state || 'red';
      for (const s of d.states || []) if (st.ts >= s.t) state = s.state;
      for (const n of Object.keys(lamps)) { lamps[n].emissiveIntensity = n === state ? 6 : 0; lamps[n].color.set(n === state ? LAMPS[n] : '#2a2a2a'); }
      glow.color.set(LAMPS[state] || '#000'); glow.intensity = LAMPS[state] ? 4 : 0;
    },
  };
}

// ------------------------------------------------------------------ build a world into a scene
// bg: { world: 'town' | a landscape name, center, length, seed, trees, grass, sky: { top, horizon, cover }, fog, clouds: false }
let NIGHT = 0; // of the scene being built (cars switch on real headlight beams)
const townCache = new Map();
export const WORLDS = ['town', ...LANDSCAPES, ...INTERIORS];
export function buildWorld3D(renderer, scene, bg, light, F) {
  if (INTERIORS.includes(bg.world)) { NIGHT = 0; return buildInterior(renderer, scene, bg, light, F); }
  const ls = landSky(bg.world) || {}, haze = bg.fog?.color || ls.fog, sky = { top: '#3f84d6', horizon: '#cfe4f2', ...(light.sky || {}), ...(ls.sky || {}), ...(bg.sky || {}) }, night = light.night ?? 0, land = bg.world !== 'town'; NIGHT = night;
  if (land && !LANDSCAPES.includes(bg.world)) console.warn('unknown world', bg.world, 'use one of', WORLDS.join(', '));
  const S = { az: -62, el: 38, color: '#fff0d8', intensity: 4.6, ...(light.sun3d || {}), ...(bg.sun || {}) };
  const el = (S.el * Math.PI) / 180, az = (S.az * Math.PI) / 180, dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const gc = { town: '#8f8a80', beach: '#4f8f9c', desert: '#c79a62', snow: '#dfe7ef' }[bg.world] || [].concat(bg.ground || (ls.sky && ls.ground) || [])[0] || '#6d7f4a';
  scene.add(makeSky(sky, { ...light, sun3d: S }, dir, { seed: bg.seed, clouds: bg.clouds ?? ls.clouds, stars: bg.stars ?? ls.stars, ground: haze || light.fog || sky.horizon }));
  scene.environment = skyEnvironment(renderer, sky, { ...light, sun3d: S }, dir, bg.world, gc); scene.environmentIntensity = light.skyLight ?? 0.85;
  const sun = new THREE.DirectionalLight(C(S.color), S.intensity);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.00012; sun.shadow.normalBias = 0.35; sun.shadow.radius = 2.5;
  const B = land ? 130 : 110, sc = sun.shadow.camera; sc.left = -B; sc.right = B; sc.top = B; sc.bottom = -B; sc.near = 1; sc.far = 3200; sc.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const H = { sky: '#bcd6ff', ground: '#a08a70', intensity: 0.75, ...(light.hemi || {}) };
  scene.add(new THREE.HemisphereLight(C(H.sky), C(land ? gc : H.ground), H.intensity * (land ? 0.8 : 1.15)));
  let W = null, root = null;
  if (!land) {
    const key = JSON.stringify([F, bg.center, bg.length, bg.crossLength, bg.seed, bg.trees, bg.clear, bg.walk]);
    if (!townCache.has(key)) townCache.set(key, town(F, bg)); root = townCache.get(key);
    if (night > 0.3) for (const s of [-1, 1]) for (const a of [10, 28, 46]) { const p = new THREE.PointLight('#ffc67a', 130 * night, 15 * M, 1.8); p.position.set(s * 5.2 * M, F + 4.3 * M, s * a * M); scene.add(p); }
  } else { W = buildLandscape(LANDSCAPES.includes(bg.world) ? bg.world : 'countryside', bg, { ...light, sun3d: S }, sky, dir, F); root = W.group; }
  const far = land ? W.far * M : 1100; scene.fog = new THREE.Fog(C(haze || light.fog || sky.horizon), bg.fog?.near ?? far * (land ? 0.1 : 0.15), bg.fog?.far ?? far * (land ? 1.7 : 1));
  return {
    sunDir: dir, height: W ? W.height : null,
    // called before every frame: `t` is the video time (wind, water, clouds); worlds are shared between scenes, so re-attach
    frame(t, camera) {
      TIME.value = t; if (root.parent !== scene) scene.add(root);
      const MT = materials(); MT.glass.emissiveIntensity = night * 1.5; MT.lamp.emissiveIntensity = 0.1 + night * 5;
      scene.userData.culled = root;
      const mirrored = W && W.water && W.water.reflect(renderer, scene, camera);
      cullInstances(root, camera); return !!mirrored; // true: this frame's shadows are already drawn
    },
    // keep the sun's shadow box around what the camera looks at
    follow(target, eye) {
      const c = target.clone(); if (eye) { const d = target.clone().sub(eye); d.y = 0; const L = d.length(); if (L > 1) c.copy(eye).addScaledVector(d, Math.min(1, (B * 0.72) / L)).setY(target.y); }
      const tx = (2 * B) / 4096 * 8; c.x = Math.round(c.x / tx) * tx; c.z = Math.round(c.z / tx) * tx; // whole texel steps: shadows don't shimmer
      sun.target.position.copy(c); sun.position.copy(c).addScaledVector(dir, 1500); sun.target.updateMatrixWorld();
    },
  };
}
