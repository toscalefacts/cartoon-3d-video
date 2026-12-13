// world.js — the 3D world of the "cartoon" style: textured ground plane in real
// perspective, gradient sky, distance fog, and ready-made sets (environments).
// Everything placed "on the ground" uses y = FLOOR at any depth z.
import { mulberry, shade, G } from './ink.js';
import { PROPS } from './library.js';

const def = (name, o) => { PROPS[name] = o; };

// ---------------- extra props for 3D environments ----------------
def('fence', { size: (o) => ({ w: o.w || 12, h: o.h || 1.6 }), draw(k, o, st, box) {
  const w = box.w, h = box.h, c = o.color || '#c9962e';
  k.shape(G.rect(-w / 2, 0, w, h * 0.92), c, { w: 0.05, depth: 0.04 });
  for (let x = -w / 2 + 0.35; x < w / 2; x += 0.35) k.line([[x, 0.05], [x, h * 0.9]], { w: 0.025, color: shade(c, 0.35) });
  k.line([[-w / 2, h * 0.62], [w / 2, h * 0.62]], { w: 0.06 });
  for (let x = -w / 2 + 1.5; x < w / 2; x += 3) { k.shape(G.rect(x - 0.12, 0, 0.24, h * 1.05), shade(c, 0.4), { w: 0.04, flat: true }); }
} });
def('mesa', { size: (o) => ({ w: o.w || 26, h: o.h || 7 }), draw(k, o, st, box) {
  const w = box.w, h = box.h, c = o.color || '#d69a6c', r = mulberry(4 + (o.seed || 0));
  const pts = [[-w / 2, 0], [-w * 0.45, h * 0.7]]; let x = -w * 0.45;
  while (x < w * 0.45) { x += w * (0.06 + r() * 0.1); pts.push([Math.min(x, w * 0.45), h * (0.82 + r() * 0.18)]); }
  pts.push([w * 0.47, h * 0.6], [w / 2, 0]);
  k.shape(pts, c, { w: 0.08, depth: 0.05, dark: 0.12 });
  for (let i = 0; i < 6; i++) { const y = h * (0.15 + i * 0.1); k.line([[-w * 0.4 + r() * 2, y], [w * 0.1 + r() * 6, y + r() * 0.2]], { w: 0.04, color: shade(c, 0.15) }); }
} });
def('acacia', { w: 5.4, h: 6.6, draw(k, o) {
  k.line([[0, 0], [0.2, 2.8], [0.6, 5.2]], { w: 0.28, color: '#e9dcc0' }); k.line([[0, 0], [0.2, 2.8], [0.6, 5.2]], { w: 0.04 });
  k.line([[0.25, 3.4], [-0.9, 4.9]], { w: 0.16, color: '#e9dcc0' });
  for (const [x, y, rx] of [[-0.9, 5.2, 1.1], [0.7, 5.5, 1.5], [1.4, 5.1, 0.9]]) k.shape(G.ellipse(x, y, rx, rx * 0.38, 24), o.color || '#6c8a3e', { w: 0.05 });
} });
def('cactus', { w: 1.6, h: 2.6, draw(k, o) {
  const c = o.color || '#5f9a4a';
  k.shape(G.rrect(-0.22, 0, 0.44, 2.4, 0.22), c, { w: 0.05 });
  k.shape(G.rrect(-0.75, 0.9, 0.3, 1.0, 0.15), c, { w: 0.05 }); k.shape(G.rect(-0.5, 0.9, 0.3, 0.25), c, { w: 0.05, flat: true });
  k.shape(G.rrect(0.45, 1.2, 0.3, 0.9, 0.15), c, { w: 0.05 }); k.shape(G.rect(0.2, 1.2, 0.3, 0.25), c, { w: 0.05, flat: true });
} });
def('barn', { w: 6, h: 5, draw(k, o) {
  const c = o.color || '#b8453a';
  k.shape(G.rect(-2.6, 0, 5.2, 3.2), c, { w: 0.07 });
  k.shape([[-2.9, 3.1], [-1.6, 4.6], [1.6, 4.6], [2.9, 3.1]], shade(c, 0.25), { w: 0.07 });
  k.shape(G.rect(-0.9, 0, 1.8, 2.2), '#f1e6d0', { w: 0.06, flat: true }); k.line([[-0.9, 0], [0.9, 2.2]], { w: 0.05 }); k.line([[0.9, 0], [-0.9, 2.2]], { w: 0.05 });
} });
def('tent', { w: 4, h: 2.8, draw(k, o) { const c = o.color || '#e0a43a'; k.shape([[-1.9, 0], [0, 2.6], [1.9, 0]], c, { w: 0.07 }); k.shape([[-0.5, 0], [0, 1.4], [0.5, 0]], '#3a2a24', { w: 0.05, flat: true }); } });
def('crate', { w: 1.3, h: 1.3, draw(k, o) { const c = o.color || '#b98a52'; k.shape(G.rect(-0.6, 0, 1.2, 1.15), c, { w: 0.06 }); k.line([[-0.6, 0], [0.6, 1.15]], { w: 0.04, color: shade(c, 0.4) }); k.line(G.rect(-0.5, 0.1, 1.0, 0.95), { closed: true, w: 0.03, color: shade(c, 0.4) }); } });
def('table', { w: 3, h: 1.6, draw(k, o) { const c = o.color || '#9a6a42'; k.shape(G.rect(-1.45, 1.3, 2.9, 0.2), c, { w: 0.06 }); for (const x of [-1.25, 1.25]) k.shape(G.rect(x - 0.08, 0, 0.16, 1.3), shade(c, 0.2), { w: 0.04, flat: true }); } });
def('bench', { w: 3, h: 1.4, draw(k, o) { const c = o.color || '#8a5a3b'; k.shape(G.rect(-1.4, 0.65, 2.8, 0.16), c, { w: 0.05 }); k.shape(G.rect(-1.4, 1.0, 2.8, 0.14), c, { w: 0.05 }); for (const x of [-1.2, 1.2]) k.line([[x, 0], [x, 1.1]], { w: 0.08, color: '#2c2830' }); } });

// ---------------- ground textures (tileable canvases) ----------------
const GROUNDS = {
  dirt:  { base: '#a8794f', spots: ['#b98a5e', '#946944', '#c49a6c'], pebbles: '#7d5a3c' },
  grass: { base: '#7aa04e', spots: ['#86ad57', '#6b9244', '#93b864'], blades: '#5d8439' },
  sand:  { base: '#e3c58f', spots: ['#ebd2a2', '#d6b67e'], pebbles: '#c4a26c' },
  snow:  { base: '#eef2f5', spots: ['#e2e9ef', '#f7f9fb'] },
  wood:  { base: '#b07d4f', planks: '#8c5f39' },
  tiles: { base: '#d9d2c3', grid: '#b9b0a0' },
  road:  { base: '#7c7a78', spots: ['#858381', '#706e6c'], pebbles: '#5c5a58' },
  stone: { base: '#9b968c', spots: ['#a8a399', '#8b867c'], grid: '#7e7970' },
  plain: { base: '#e8dfcf', spots: [] },
};
export const GROUND_NAMES = Object.keys(GROUNDS);

export function groundCanvas(type = 'dirt', color) {
  const g = { ...(GROUNDS[type] || GROUNDS.dirt) };
  if (color) { g.base = color; g.spots = [shade(color, -0.08), shade(color, 0.08)]; }
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), r = mulberry(31);
  x.fillStyle = g.base; x.fillRect(0, 0, S, S);
  const wrap = (fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { x.save(); x.translate(dx, dy); fn(); x.restore(); } };
  for (let i = 0; i < 70 && g.spots?.length; i++) {
    const px = r() * S, py = r() * S, rx = 30 + r() * 110, ry = rx * (0.3 + r() * 0.4), colr = g.spots[i % g.spots.length];
    x.globalAlpha = 0.55; wrap(() => { x.fillStyle = colr; x.beginPath(); x.ellipse(px, py, rx, ry, r() * 0.3, 0, Math.PI * 2); x.fill(); });
  }
  x.globalAlpha = 1;
  if (g.pebbles) for (let i = 0; i < 160; i++) {
    const px = r() * S, py = r() * S, rr = 3 + r() * 9;
    wrap(() => { x.fillStyle = g.pebbles; x.beginPath(); x.ellipse(px, py, rr, rr * 0.6, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.ellipse(px - rr * 0.2, py - rr * 0.2, rr * 0.4, rr * 0.25, 0, 0, Math.PI * 2); x.fill(); });
  }
  if (g.blades) { x.strokeStyle = g.blades; x.lineWidth = 3; for (let i = 0; i < 900; i++) { const px = r() * S, py = r() * S, l = 8 + r() * 14, a = -Math.PI / 2 + (r() - 0.5) * 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } }
  if (g.planks) { x.strokeStyle = g.planks; x.lineWidth = 6; for (let y = 0; y <= S; y += 128) { x.beginPath(); x.moveTo(0, y); x.lineTo(S, y); x.stroke(); for (let k2 = 0; k2 < 3; k2++) { const px = ((y / 128) * 337 + k2 * 341) % S; x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + 128); x.stroke(); } } }
  if (g.grid) { x.strokeStyle = g.grid; x.lineWidth = 5; for (let p = 0; p <= S; p += 256) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); } }
  return c;
}

// sky: vertical gradient with soft clouds; returns canvas
export function skyCanvas(top = '#6d9fd6', horizon = '#d3e6f1', clouds = 3, seed = 5) {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H / 2);
  g.addColorStop(0, top); g.addColorStop(1, horizon);
  x.fillStyle = g; x.fillRect(0, 0, W, H / 2); x.fillStyle = horizon; x.fillRect(0, H / 2, W, H / 2);
  const r = mulberry(seed);
  x.filter = 'blur(6px)';
  for (let i = 0; i < clouds; i++) {
    const cx = r() * W, cy = 60 + r() * 260, w = 120 + r() * 220;
    x.fillStyle = 'rgba(255,255,255,0.85)';
    for (let j = 0; j < 6; j++) { x.beginPath(); x.ellipse(cx + (j - 2.5) * w * 0.16, cy + Math.sin(j * 1.7) * 8, w * (0.16 + r() * 0.1), w * 0.11, 0, 0, Math.PI * 2); x.fill(); }
  }
  x.filter = 'none';
  return c;
}

// ---------------- sets (environments) ----------------
// env: { hw(z), hh(z), FLOOR }. A set returns { sky, ground, fog, layers }.
//   sky: { top, horizon, clouds } or { color } (interiors)   ground: { type, color }
const F = (env) => env.FLOOR;
const row = (kind, n, z, spread, extra = {}, seed = 1) => {
  const r = mulberry(seed); const out = [];
  for (let i = 0; i < n; i++) out.push({ kind, z: z - r() * 6, x: (i / (n - 1 || 1) - 0.5) * spread + (r() - 0.5) * 2, scale: 0.8 + r() * 0.5, seed: i, ...extra });
  return out;
};
const grounded = (env, list) => list.map((l) => ({ y: F(env), ...l }));

export const SETS3D = {
  studio: () => ({ sky: { color: '#efe6d6' }, ground: { type: 'plain' }, fog: null, layers: [] }),
  outback: (env) => ({
    sky: { top: '#6f9fd8', horizon: '#cfe0ec', clouds: 2 }, ground: { type: 'dirt' },
    layers: grounded(env, [
      { kind: 'mesa', z: -70, x: -18, w: 34, h: 9 }, { kind: 'mesa', z: -85, x: 22, w: 40, h: 7, color: '#cf9468', seed: 3 },
      { kind: 'acacia', z: -24, x: 7, scale: 1.3 }, { kind: 'acacia', z: -32, x: 14, scale: 1.2 },
      { kind: 'fence', z: -7, x: 0, w: 40 },
      { kind: 'rock', z: -3, x: -5.5, scale: 0.8 },
    ]),
  }),
  desert: (env) => ({
    sky: { top: '#5f97d4', horizon: '#f1dfbf', clouds: 1 }, ground: { type: 'sand' },
    layers: grounded(env, [
      { kind: 'mesa', z: -80, x: 10, w: 40, h: 8, color: '#d9956a' },
      { kind: 'cactus', z: -12, x: -6, scale: 1.3 }, { kind: 'cactus', z: -20, x: 9, scale: 1.4 }, { kind: 'rock', z: -5, x: 4.5 },
    ]),
  }),
  park: (env) => ({
    sky: { top: '#6aa2dc', horizon: '#d8ebf3', clouds: 4 }, ground: { type: 'grass' },
    layers: grounded(env, [
      { kind: 'hills', z: -120, x: 0, w: 260, h: 14, amp: 4, color: '#8db36a' },
      ...row('tree', 9, -30, 70, {}, 3), ...row('tree', 4, -14, 34, { color: 'teal' }, 7), ...row('bush', 4, -10, 22, {}, 5),
      { kind: 'tree', z: -6, x: -6.5, seed: 9 }, { kind: 'bench', z: -4, x: 4.2 },
    ]),
  }),
  forest: (env) => ({
    sky: { top: '#7aa8d6', horizon: '#dbe9e2', clouds: 2 }, ground: { type: 'grass', color: '#6f8f45' },
    layers: grounded(env, [...row('pine', 14, -40, 110, { color: '#3f6b55' }, 2), ...row('pine', 8, -18, 44, {}, 4), { kind: 'pine', z: -5, x: 6, scale: 1.3 }, { kind: 'rock', z: -4, x: -5 }]),
  }),
  farm: (env) => ({
    sky: { top: '#6aa2dc', horizon: '#e2eef2', clouds: 4 }, ground: { type: 'grass', color: '#8aab55' },
    layers: grounded(env, [
      { kind: 'hills', z: -110, x: 0, w: 260, h: 12, amp: 3, color: '#9cbd6a' },
      { kind: 'barn', z: -26, x: -9, scale: 1.6 }, ...row('tree', 4, -34, 50, {}, 8),
      { kind: 'fence', z: -9, x: 3, w: 30, color: '#b98a52' }, { kind: 'crate', z: -4, x: 5 },
    ]),
  }),
  city: (env) => ({
    sky: { top: '#7fa6d4', horizon: '#dfe6ec', clouds: 2 }, ground: { type: 'road' },
    layers: grounded(env, [
      ...[-30, -18, -6, 6, 18, 30].map((x, i) => ({ kind: 'building', z: -40 - (i % 2) * 8, x, w: 9 + (i % 3) * 2, h: 16 + ((i * 7) % 11), color: ['#c9a27a', '#b9b4c4', '#d9b8a8', '#a8b8c8'][i % 4] })),
      ...[-14, -4, 7, 15].map((x, i) => ({ kind: 'building', z: -22, x, w: 6, h: 9 + (i % 2) * 4, color: ['#e0c9a6', '#c7d1d9', '#e8b7a0', '#d6d0b4'][i] })),
      { kind: 'streetlamp', z: -6, x: -5.5, scale: 1.3 }, { kind: 'streetlamp', z: -6, x: 6.5, scale: 1.3 },
    ]),
  }),
  beach: (env) => ({
    sky: { top: '#5ea2dc', horizon: '#dff0f5', clouds: 3 }, ground: { type: 'sand' }, water: { z: -30, color: '#3f9fb5' },
    layers: grounded(env, [{ kind: 'rock', z: -9, x: -6, scale: 1.4 }, { kind: 'crate', z: -5, x: 5 }]),
  }),
  snow: (env) => ({
    sky: { top: '#8fb2d8', horizon: '#eef3f7', clouds: 3 }, ground: { type: 'snow' },
    layers: grounded(env, [
      { kind: 'mountain', z: -110, x: -25, scale: 9, color: '#9aa7b8' }, { kind: 'mountain', z: -130, x: 30, scale: 11, color: '#a8b3c2' },
      ...row('pine', 9, -26, 70, { color: '#3f6b55' }, 6),
    ]),
  }),
  mountains: (env) => ({
    sky: { top: '#6a9fd8', horizon: '#dce9f1', clouds: 3 }, ground: { type: 'grass', color: '#7f9f52' },
    layers: grounded(env, [
      { kind: 'mountain', z: -120, x: -30, scale: 10, color: '#8f9aab' }, { kind: 'mountain', z: -140, x: 25, scale: 13, color: '#9eaabb' },
      ...row('pine', 10, -30, 80, {}, 3), { kind: 'rock', z: -6, x: 5 },
    ]),
  }),
  night: (env) => ({
    sky: { top: '#16203a', horizon: '#3b4a6b', clouds: 0 }, ground: { type: 'grass', color: '#3f5a3a' }, dark: true,
    layers: [
      { kind: 'moon', z: -200, x: 40, y: 60, scale: 14 },
      ...grounded(env, [...row('pine', 10, -30, 80, { color: '#22382f' }, 3), { kind: 'tent', z: -8, x: -5 }]),
    ],
  }),
  office: (env) => ({
    sky: { color: '#e9dcc2' }, ground: { type: 'wood' }, fog: null,
    layers: grounded(env, [
      { kind: 'wall', z: -8, x: 0, w: env.hw(-8) * 3, h: 16, color: '#e6d6b8', pattern: false },
      { kind: 'window', z: -7.9, x: -4, y: F(env) + 2.2, scale: 1.6 }, { kind: 'frame', z: -7.9, x: 4, y: F(env) + 3.2, scale: 1.4 },
      { kind: 'desk', z: -4, x: 4.2 }, { kind: 'laptop', z: -4, x: 3.8, y: F(env) + 1.48 }, { kind: 'plant', z: -6, x: -6.8, scale: 1.4 },
    ]),
  }),
  room: (env) => ({
    sky: { color: '#efd2c4' }, ground: { type: 'wood', color: '#c99f75' }, fog: null,
    layers: grounded(env, [
      { kind: 'wall', z: -8, x: 0, w: env.hw(-8) * 3, h: 16, color: '#efd2c4', pattern: false },
      { kind: 'window', z: -7.9, x: 4, y: F(env) + 2.4, scale: 1.4 }, { kind: 'frame', z: -7.9, x: -4.5, y: F(env) + 3.4 },
      { kind: 'sofa', z: -6, x: -4.5, scale: 1.2 }, { kind: 'lamp', z: -6.5, x: 7 },
    ]),
  }),
  classroom: (env) => ({
    sky: { color: '#e8e1cf' }, ground: { type: 'tiles' }, fog: null,
    layers: grounded(env, [
      { kind: 'wall', z: -8, x: 0, w: env.hw(-8) * 3, h: 16, color: '#dfe6d6', pattern: false },
      { kind: 'sign', z: -7.9, x: 0, y: F(env) + 1.2, text: '', color: '#2f4a3a', scale: 2.4 },
      { kind: 'table', z: -4.5, x: -4.5 }, { kind: 'table', z: -4.5, x: 4.5 }, { kind: 'globe', z: -4.5, x: 4.5, y: F(env) + 2.35 },
    ]),
  }),
};

// ---------------- landmarks & space (added for history/science shorts) ----------------
def('greatwall', { size: (o) => ({ w: o.w || 14, h: o.h || 2.4 }), draw(k, o, st, box) {
  const w = box.w, h = box.h, c = o.color || '#bba887', mh = 0.34, mw = 0.32;
  const top = h - mh;
  k.shape(G.rect(-w / 2, 0, w, top), c, { w: 0.06, depth: 0.03, dark: 0.15 });
  for (let y = 0.35; y < top - 0.1; y += 0.35) {
    k.line([[-w / 2, y], [w / 2, y]], { w: 0.018, color: shade(c, 0.28) });
    const off = Math.round(y / 0.35) % 2 ? 0.35 : 0;
    for (let x = -w / 2 + off; x < w / 2; x += 0.7) k.line([[x, y - 0.35], [x, y]], { w: 0.016, color: shade(c, 0.28) });
  }
  k.fill(G.rect(-w / 2, top - 0.16, w, 0.16), shade(c, 0.22));
  for (let x = -w / 2; x < w / 2 - 0.01; x += mw * 2) k.shape(G.rect(x, top - 0.02, Math.min(mw, w / 2 - x), mh + 0.02), c, { w: 0.045, flat: true });
} });
def('watchtower', { w: 3, h: 4.4, draw(k, o) {
  const c = o.color || '#b3a07f';
  k.shape(G.rect(-1.25, 0, 2.5, 3.7), c, { w: 0.06, depth: 0.04 });
  for (let y = 0.4; y < 3.6; y += 0.4) k.line([[-1.25, y], [1.25, y]], { w: 0.018, color: shade(c, 0.28) });
  for (let x = -1.25; x < 1.2; x += 0.62) k.shape(G.rect(x, 3.68, 0.36, 0.42), c, { w: 0.045, flat: true });
  k.shape([...G.arc(0, 0.85, 0.36, 0.4, 0, 180, 10), [-0.36, 0], [0.36, 0]], '#3a2a24', { w: 0.045, flat: true });
  for (const x of [-0.65, 0.65]) k.shape(G.rect(x - 0.15, 2.4, 0.3, 0.45), '#3a2a24', { w: 0.035, flat: true });
} });
def('earth', { anchor: 'center', size: (o) => ({ w: (o.r || 4) * 2.2, h: (o.r || 4) * 2.2 }), draw(k, o) {
  const r = o.r || 4, night = !!o.night;
  k.c.save();
  k.shape(G.circle(0, 0, r, 72), night ? '#1b2b55' : '#3f8fd0', { w: 0.08, depth: 0.08, highlight: !night });
  k.clipTo(G.circle(0, 0, r, 72));
  const land = night ? '#24344f' : '#6aa84f';
  for (const [x, y, rx, ry, s] of [[-0.35, 0.3, 0.32, 0.22, 2], [0.3, -0.15, 0.28, 0.35, 5], [0.45, 0.45, 0.2, 0.14, 8], [-0.4, -0.45, 0.25, 0.15, 11]]) k.shape(G.blob(x * r, y * r, rx * r, ry * r, s, 0.25), land, { w: 0.05, flat: true });
  if (night) { const rr = mulberry(7); for (let i = 0; i < 160; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * r * 0.95; k.dot(Math.cos(a) * d, Math.sin(a) * d, 0.02 + rr() * 0.05, rr() > 0.3 ? '#ffd76a' : '#fff3c4'); } }
  k.c.restore();
  k.line(G.circle(0, 0, r * 1.03, 72), { closed: true, w: 0.12, color: night ? 'rgba(120,160,255,0.35)' : 'rgba(180,220,255,0.6)' });
} });
def('station', { anchor: 'center', w: 5, h: 2.4, draw(k, o) {
  for (const s of [-1, 1]) { k.shape(G.rect(s > 0 ? 0.7 : -2.35, -0.6, 1.65, 1.2), '#2f4f8f', { w: 0.05, flat: true }); for (let x = 0; x < 1.65; x += 0.33) k.line([[(s > 0 ? 0.7 : -2.35) + x, -0.6], [(s > 0 ? 0.7 : -2.35) + x, 0.6]], { w: 0.02, color: '#9fb4dd' }); }
  k.line([[-2.35, 0], [2.35, 0]], { w: 0.08 });
  k.shape(G.rrect(-0.7, -0.35, 1.4, 0.7, 0.3), '#e6e6e6', { w: 0.05 }); k.shape(G.circle(0, 0, 0.16, 14), '#8fc3e8', { w: 0.03, flat: true });
} });

SETS3D.space = (env) => ({
  sky: { color: '#0b1026' }, ground: { type: 'none' }, fog: null,
  layers: [[-0.8, 0.7], [-0.3, 0.85], [0.35, 0.6], [0.8, 0.8], [-0.6, 0.2], [0.7, 0.15], [0.05, 0.35], [-0.9, -0.2], [0.9, -0.1]]
    .map(([a, b], i) => ({ kind: 'sparkle', color: i % 3 ? '#ffffff' : '#ffe9a8', z: -30, x: env.hw(-30) * a, y: env.hh(-30) * b, scale: 0.9 + (i % 3) * 0.3, idle: 'pulse', blur: false })),
});
SETS3D.greatwall = (env) => ({
  sky: { top: '#7aa6d8', horizon: '#e3ecef', clouds: 3 }, ground: { type: 'grass', color: '#7f9a52' },
  layers: [
    { kind: 'mountain', z: -120, x: -28, y: env.FLOOR, scale: 10, color: '#8e9fb0' }, { kind: 'mountain', z: -140, x: 30, y: env.FLOOR, scale: 12, color: '#9eaebc' },
    { kind: 'hills', z: -60, x: 0, y: env.FLOOR, w: 200, h: 16, amp: 5, color: '#7d9a5a' },
    { kind: 'greatwall', z: -58, x: -18, y: env.FLOOR + 10, w: 30, h: 2.6, shadow: false },
    { kind: 'watchtower', z: -57, x: 2, y: env.FLOOR + 11.5, scale: 1.6, shadow: false },
    { kind: 'greatwall', z: -57, x: 20, y: env.FLOOR + 12, w: 34, h: 2.6, shadow: false },
    { kind: 'hills', z: -30, x: 0, y: env.FLOOR, w: 140, h: 6, amp: 2.2, color: '#8daf62', seed: 4 },
    { kind: 'greatwall', z: -20, x: 0, y: env.FLOOR, w: 70, h: 3.2 },
    { kind: 'watchtower', z: -19.5, x: -9, scale: 1.4 }, { kind: 'watchtower', z: -19.5, x: 14, scale: 1.4 },
    { kind: 'pine', z: -9, x: -7, color: '#3f6b55' }, { kind: 'bush', z: -5, x: 5.5 },
  ],
});
