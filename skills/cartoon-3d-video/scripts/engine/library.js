// library.js — props (scenery and objects) and ready-made background sets.
// A prop draws inside a box w x h units. anchor 'bottom': origin at bottom-centre
// (x in [-w/2, w/2], y in [0, h]); anchor 'center': origin at the centre.
import { G, col, mulberry, measure, wrapText, FONT, PAL } from './ink.js';

const P = {};
const def = (name, o) => { P[name] = o; };

// ---------------- nature ----------------
def('tree', { w: 2.4, h: 3.6, draw(k, o) {
  k.shape([[-0.18, 0], [0.18, 0], [0.13, 1.5], [-0.13, 1.5]], o.trunk || 'brown');
  const c = G.blob(0, 2.35, 1.1, 1.15, 7 + (o.seed || 0), 0.13);
  k.shape(c, o.color || 'green', { hatch: { region: G.rect(0.2, 1, 1.2, 2.6), gap: 0.13, angle: -50, w: 0.02 } });
} });
def('pine', { w: 1.8, h: 3.6, draw(k, o) {
  k.shape([[-0.13, 0], [0.13, 0], [0.13, 0.55], [-0.13, 0.55]], 'brown');
  for (let i = 0; i < 3; i++) { const y = 0.45 + i * 0.85, wd = 0.85 - i * 0.2; k.shape([[-wd, y], [wd, y], [0, y + 1.35]], o.color || 'teal'); }
} });
def('bush', { w: 1.8, h: 1.1, draw(k, o) { k.shape(G.blob(0, 0.5, 0.85, 0.5, 3 + (o.seed || 0), 0.15), o.color || 'lime', { hatch: { gap: 0.15, w: 0.018, region: G.rect(0.1, 0, 1, 1) } }); } });
def('flower', { w: 0.6, h: 1.0, draw(k, o) {
  k.line([[0, 0], [0.02, 0.7]], { w: 0.04 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.shape(G.circle(Math.cos(a) * 0.13, 0.75 + Math.sin(a) * 0.13, 0.1, 10), o.color || 'red', { w: 0.03 }); }
  k.shape(G.circle(0, 0.75, 0.08, 10), 'mustard', { w: 0.03 });
} });
def('rock', { w: 1.4, h: 0.8, draw(k, o) { k.shape(G.blob(0, 0.33, 0.65, 0.36, 5, 0.12), o.color || 'grey', { hatch: { gap: 0.11, region: G.rect(0.1, 0, 1, 1) } }); } });
def('hills', { size: (o) => ({ w: o.w || 18, h: o.h || 2.6 }), draw(k, o, st, box) {
  const w = box.w, h = box.h, pts = [[-w / 2, 0]];
  const r = mulberry(11 + (o.seed || 0)), n = o.waves || 7, ph = r() * 6, amp = o.amp ?? Math.min(0.9, h * 0.3);
  for (let i = 0; i <= 48; i++) { const x = -w / 2 + (w * i) / 48; pts.push([x, h - amp + amp * 0.95 * Math.sin((i / 48) * n + ph) * Math.sin((i / 48) * 2.3 + 1)]); }
  pts.push([w / 2, 0]);
  k.shape(pts, o.color || 'lime', { stroke: true });
} });
def('mountain', { w: 5, h: 4, draw(k, o) {
  k.shape([[-2.4, 0], [0, 3.9], [2.4, 0]], o.color || 'grey', { hatch: { region: [[0, 3.9], [2.4, 0], [0.4, 0]], gap: 0.14 } });
  k.shape([[-0.7, 2.75], [0, 3.9], [0.7, 2.75], [0.35, 2.9], [0, 2.6], [-0.35, 2.9]], 'white', { w: 0.05 });
} });
def('cloud', { anchor: 'center', size: (o) => ({ w: o.w || 2.8, h: (o.w || 2.8) * 0.45 }), draw(k, o, st, box) { k.shape(G.cloud(0, 0, box.w * 0.95, box.h * 0.9), o.color || 'white', { w: 0.055 }); } });
def('sun', { anchor: 'center', w: 2.4, h: 2.4, animated: true, draw(k, o, st) {
  const rot = (st.t || 0) * 0.25;
  for (let i = 0; i < 12; i++) { const a = rot + (i / 12) * Math.PI * 2; k.line([[Math.cos(a) * 0.75, Math.sin(a) * 0.75], [Math.cos(a) * 1.1, Math.sin(a) * 1.1]], { w: 0.06 }); }
  k.shape(G.circle(0, 0, 0.6), o.color || 'mustard', { w: 0.06 });
} });
def('moon', { anchor: 'center', w: 1.6, h: 1.6, draw(k, o) {
  k.shape([...G.arc(0, 0, 0.7, 0.7, 50, 310, 24), ...G.arc(0.45, 0, 0.55, 0.55, 260, 100, 16)], o.color || 'yellow');
} });
def('star', { anchor: 'center', w: 0.9, h: 0.9, draw(k, o) { k.shape(G.star(0, 0, 0.42, 0.18), o.color || 'mustard', { w: 0.045 }); } });
def('sparkle', { anchor: 'center', w: 0.8, h: 0.8, animated: true, draw(k, o, st) {
  const s = 0.75 + 0.25 * Math.sin((st.t || 0) * 8);
  k.shape(G.star(0, 0, 0.38 * s, 0.07 * s, 4), o.color || 'white', { w: 0.035 });
} });
def('planet', { anchor: 'center', w: 3, h: 2.2, draw(k, o) {
  k.line(G.ellipse(0, 0, 1.4, 0.35, 32, -0.25).slice(17, 32), { w: 0.06 });
  k.shape(G.circle(0, 0, 0.8), o.color || 'orange', { hatch: { region: G.rect(0.1, -1, 1, 2), gap: 0.12 } });
  k.line(G.ellipse(0, 0, 1.4, 0.35, 32, -0.25).slice(0, 17), { w: 0.06 });
} });
def('water', { size: (o) => ({ w: o.w || 18, h: o.h || 1.6 }), draw(k, o, st, box) {
  k.shape(G.rect(-box.w / 2, 0, box.w, box.h), o.color || 'sky');
  for (let y = box.h * 0.3; y < box.h; y += 0.4) for (let x = -box.w / 2 + 0.3; x < box.w / 2; x += 1.3) k.line(G.arc(x + (y * 1.7) % 1, y, 0.22, 0.08, 20, 160, 6), { w: 0.03 });
} });

// ---------------- built environment ----------------
def('house', { w: 3, h: 3.2, draw(k, o) {
  k.shape(G.rect(-1.2, 0, 2.4, 1.9), o.color || 'white', { hatch: { region: G.rect(0.6, 0, 1, 2), gap: 0.14 } });
  k.shape([[-1.45, 1.8], [0, 3.1], [1.45, 1.8]], o.roof || 'red');
  k.shape(G.rect(-0.3, 0, 0.6, 1.05), o.door || 'brown');
  k.shape(G.rect(0.55, 0.9, 0.45, 0.45), 'sky'); k.shape(G.rect(-1.0, 0.9, 0.45, 0.45), 'sky');
} });
def('building', { size: (o) => ({ w: o.w || 2, h: o.h || 5 }), draw(k, o, st, box) {
  const w = box.w, h = box.h;
  k.shape(G.rect(-w / 2 + 0.05, 0, w - 0.1, h - 0.1), o.color || 'tan', { hatch: { region: G.rect(w * 0.15, 0, w, h), gap: 0.15 } });
  const cols = Math.max(2, Math.round(w / 0.55)), rows = Math.max(2, Math.round((h - 0.6) / 0.7));
  const r = mulberry(3 + Math.round(w * 10 + h));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = -w / 2 + 0.2 + i * ((w - 0.4) / cols), y = 0.5 + j * ((h - 0.8) / rows);
    k.shape(G.rect(x + 0.04, y, (w - 0.4) / cols - 0.12, 0.38), r() > 0.65 ? 'yellow' : 'sky', { w: 0.035 });
  }
} });
def('skyline', { size: (o) => ({ w: o.w || 18, h: o.h || 4 }), draw(k, o, st, box) {
  const r = mulberry(21 + (o.seed || 0)); let x = -box.w / 2;
  while (x < box.w / 2) { const bw = 0.8 + r() * 1.4, bh = box.h * (0.35 + r() * 0.62); k.shape(G.rect(x, 0, bw, bh), o.color || '#b9b4c4', { w: 0.05 }); x += bw - 0.05; }
} });
def('streetlamp', { w: 1, h: 4, draw(k) { k.line([[0, 0], [0, 3.4]], { w: 0.1 }); k.shape(G.rect(-0.25, 3.3, 0.5, 0.45), 'yellow', { w: 0.05 }); k.line([[-0.32, 3.75], [0, 3.95], [0.32, 3.75]], { w: 0.06 }); } });
def('ground', { size: (o) => ({ w: o.w || 22, h: o.h || 2 }), draw(k, o, st, box) {
  k.shape(G.rect(-box.w / 2, 0, box.w, box.h), o.color || 'lime', { stroke: false });
  k.line([[-box.w / 2, box.h], [box.w / 2, box.h]], { w: 0.06 });
  const r = mulberry(9);
  for (let i = 0; i < box.w * 1.5; i++) { const x = -box.w / 2 + r() * box.w, y = r() * (box.h - 0.3) + 0.1; k.line([[x, y], [x + 0.08, y + 0.14]], { w: 0.025 }); }
} });
def('floor', { size: (o) => ({ w: o.w || 22, h: o.h || 2 }), draw(k, o, st, box) {
  k.shape(G.rect(-box.w / 2, 0, box.w, box.h), o.color || 'tan', { stroke: false });
  k.line([[-box.w / 2, box.h], [box.w / 2, box.h]], { w: 0.07 });
  for (let y = box.h - 0.5; y > 0; y -= 0.5) k.line([[-box.w / 2, y], [box.w / 2, y]], { w: 0.02 });
} });
def('road', { size: (o) => ({ w: o.w || 22, h: o.h || 2 }), draw(k, o, st, box) {
  k.shape(G.rect(-box.w / 2, 0, box.w, box.h), o.color || '#8f8c86', { stroke: false });
  k.line([[-box.w / 2, box.h], [box.w / 2, box.h]], { w: 0.06 });
  for (let x = -box.w / 2; x < box.w / 2; x += 1.6) k.shape(G.rect(x, box.h * 0.45, 0.8, 0.1), 'white', { w: 0.02 });
} });
def('wall', { size: (o) => ({ w: o.w || 24, h: o.h || 14 }), draw(k, o, st, box) {
  k.shape(G.rect(-box.w / 2, 0, box.w, box.h), o.color || '#eadcc0', { stroke: false });
  if (o.pattern !== false) { const r = mulberry(5); for (let i = 0; i < box.w * box.h * 0.12; i++) { const x = -box.w / 2 + r() * box.w, y = r() * box.h; k.line([[x, y], [x + 0.12, y + 0.05]], { w: 0.015, color: '#00000030' }); } }
} });
def('window', { w: 2, h: 2.2, draw(k, o) {
  k.shape(G.rect(-0.95, 0, 1.9, 2.1), o.sky || 'sky', { w: 0.08 });
  k.shape(G.cloud(-0.25, 1.4, 0.9, 0.45), 'white', { w: 0.03 });
  k.line([[0, 0], [0, 2.1]], { w: 0.07 }); k.line([[-0.95, 1.05], [0.95, 1.05]], { w: 0.07 });
} });
def('door', { w: 1.3, h: 2.6, draw(k, o) { k.shape(G.rect(-0.6, 0, 1.2, 2.5), o.color || 'brown', { hatch: { region: G.rect(0.1, 0, 1, 3), gap: 0.14 } }); k.dot(0.4, 1.2, 0.06); } });
def('frame', { w: 1.6, h: 1.3, draw(k, o) {
  k.shape(G.rect(-0.75, 0, 1.5, 1.2), 'white', { w: 0.08 });
  k.shape([[-0.6, 0.15], [-0.15, 0.85], [0.15, 0.45], [0.35, 0.7], [0.6, 0.15]], o.color || 'teal', { w: 0.035 });
  k.shape(G.circle(0.35, 0.95, 0.1, 10), 'mustard', { w: 0.03 });
} });
def('desk', { w: 3, h: 1.6, draw(k, o) {
  k.shape(G.rect(-1.45, 1.3, 2.9, 0.18), o.color || 'brown');
  k.line([[-1.3, 1.3], [-1.3, 0]], { w: 0.08 }); k.line([[1.3, 1.3], [1.3, 0]], { w: 0.08 });
  k.shape(G.rect(0.4, 0.5, 0.85, 0.8), o.color || 'brown', { hatch: { gap: 0.12 } });
} });
def('chair', { w: 1.2, h: 2, draw(k, o) {
  k.shape(G.rect(-0.45, 0.85, 0.9, 0.15), o.color || 'red'); k.shape(G.rect(-0.45, 1, 0.15, 0.9), o.color || 'red');
  k.line([[-0.38, 0.85], [-0.38, 0]], { w: 0.07 }); k.line([[0.38, 0.85], [0.38, 0]], { w: 0.07 });
} });
def('sofa', { w: 4, h: 1.9, draw(k, o) {
  const c = o.color || 'teal';
  k.shape(G.rrect(-1.8, 0.25, 3.6, 1.5, 0.3), c, { hatch: { region: G.rect(0.8, 0, 2, 2), gap: 0.14 } });
  k.shape(G.rrect(-1.95, 0.25, 0.5, 1.0, 0.2), c); k.shape(G.rrect(1.45, 0.25, 0.5, 1.0, 0.2), c);
  k.line([[-1.4, 0.75], [1.4, 0.75]], { w: 0.04 });
  k.line([[-1.6, 0.25], [-1.6, 0]], { w: 0.07 }); k.line([[1.6, 0.25], [1.6, 0]], { w: 0.07 });
} });
def('lamp', { w: 1.2, h: 3.2, draw(k, o) { k.line([[0, 0.05], [0, 2.4]], { w: 0.07 }); k.shape(G.ellipse(0, 0.05, 0.4, 0.08, 14), 'ink', { stroke: false }); k.shape([[-0.5, 2.3], [0.5, 2.3], [0.3, 3.0], [-0.3, 3.0]], o.color || 'mustard'); } });
def('plant', { w: 1.2, h: 1.8, draw(k, o) {
  for (const [a, l] of [[-40, 1.0], [-15, 1.2], [10, 1.25], [35, 1.0], [60, 0.8]]) {
    const r = (a * Math.PI) / 180 + Math.PI / 2, tip = [Math.cos(r) * l * 0.55, 0.7 + Math.sin(r) * l * 0.8];
    k.shape([[0, 0.7], [tip[0] * 0.5 - 0.12, (0.7 + tip[1]) / 2], tip, [tip[0] * 0.5 + 0.12, (0.7 + tip[1]) / 2]], o.color || 'green', { w: 0.035 });
  }
  k.shape([[-0.35, 0], [0.35, 0], [0.45, 0.75], [-0.45, 0.75]], o.pot || 'orange');
} });
def('car', { w: 3.4, h: 1.7, draw(k, o) {
  k.shape([[-1.6, 0.35], [1.6, 0.35], [1.6, 0.85], [0.8, 0.95], [0.4, 1.5], [-0.9, 1.5], [-1.3, 0.95], [-1.6, 0.9]], o.color || 'red', { hatch: { region: G.rect(0.6, 0, 2, 2), gap: 0.13 } });
  k.shape([[-0.8, 1.0], [-0.55, 1.38], [0.3, 1.38], [0.55, 1.0]], 'sky', { w: 0.04 });
  for (const x of [-0.95, 0.95]) { k.shape(G.circle(x, 0.35, 0.33), 'ink', { stroke: false, mis: 0 }); k.shape(G.circle(x, 0.35, 0.13), 'grey', { w: 0.03 }); }
} });
def('rocket', { w: 1.4, h: 3, animated: true, draw(k, o, st) {
  const f = 0.25 + 0.12 * Math.sin((st.t || 0) * 30);
  k.shape([[-0.2, 0.35], [0, 0.35 - f * 1.6], [0.2, 0.35]], 'orange', { w: 0.04 });
  k.shape([[-0.32, 0.4], [0.32, 0.4], [0.32, 2.1], [0, 2.85], [-0.32, 2.1]], o.color || 'white', { hatch: { region: G.rect(0.1, 0, 1, 3), gap: 0.12 } });
  k.shape([[-0.32, 0.4], [-0.65, 0.3], [-0.32, 1.1]], 'red'); k.shape([[0.32, 0.4], [0.65, 0.3], [0.32, 1.1]], 'red');
  k.shape(G.circle(0, 1.7, 0.17, 12), 'sky', { w: 0.04 });
} });

// ---------------- objects & icons ----------------
def('laptop', { w: 1.5, h: 1.0, draw(k) { k.shape([[-0.5, 0.1], [0.5, 0.1], [0.6, 0.85], [-0.4, 0.85]], 'grey'); k.shape(G.rect(-0.7, 0, 1.4, 0.12), 'dark'); } });
def('phone', { anchor: 'center', w: 0.9, h: 1.5, draw(k, o) { k.shape(G.rrect(-0.35, -0.65, 0.7, 1.3, 0.1), o.color || 'dark'); k.shape(G.rect(-0.27, -0.5, 0.54, 1.0), 'sky', { w: 0.03 }); } });
def('book', { anchor: 'center', w: 1.4, h: 1.1, draw(k, o) { k.shape(G.rect(-0.55, -0.42, 1.1, 0.84), o.color || 'blue', { hatch: { gap: 0.14, region: G.rect(0.1, -1, 1, 2) } }); k.line([[-0.42, -0.42], [-0.42, 0.42]], { w: 0.04 }); k.shape(G.rect(-0.25, 0.05, 0.6, 0.18), 'white', { w: 0.03 }); } });
def('document', { anchor: 'center', w: 1.3, h: 1.6, draw(k) { k.shape([[-0.5, -0.7], [0.5, -0.7], [0.5, 0.45], [0.25, 0.7], [-0.5, 0.7]], 'white'); for (let y = 0.35; y > -0.55; y -= 0.2) k.line([[-0.35, y], [0.3, y]], { w: 0.025 }); } });
def('coin', { anchor: 'center', w: 1.2, h: 1.2, draw(k, o) { k.shape(G.circle(0, 0, 0.5), o.color || 'mustard', { hatch: { region: G.rect(0.15, -1, 1, 2), gap: 0.1 } }); k.line(G.circle(0, 0, 0.37), { closed: true, w: 0.03 }); k.text(o.symbol || '€', 0, -0.02, { size: 0.5 }); } });
def('moneybag', { w: 1.6, h: 1.8, draw(k, o) {
  k.shape([[-0.25, 1.2], [-0.7, 0.6], [-0.65, 0.1], [0, 0], [0.65, 0.1], [0.7, 0.6], [0.25, 1.2]], o.color || 'tan', { hatch: { region: G.rect(0.2, 0, 1, 2), gap: 0.12 } });
  k.shape([[-0.3, 1.2], [0.3, 1.2], [0.4, 1.55], [0, 1.4], [-0.4, 1.55]], o.color || 'tan');
  k.text(o.symbol || '€', 0, 0.55, { size: 0.6 });
} });
def('lightbulb', { anchor: 'center', w: 1.6, h: 2, animated: true, draw(k, o, st) {
  if (o.on !== false) { const s = 1 + 0.08 * Math.sin((st.t || 0) * 6); for (let i = 0; i < 7; i++) { const a = (Math.PI * (0.05 + (i / 6) * 0.9)); k.line([[Math.cos(a) * 0.62 * s, 0.25 + Math.sin(a) * 0.62 * s], [Math.cos(a) * 0.82 * s, 0.25 + Math.sin(a) * 0.82 * s]], { w: 0.05 }); } }
  k.shape([...G.arc(0, 0.25, 0.45, 0.45, -40, 220, 20), [-0.2, -0.3], [0.2, -0.3]], o.on === false ? 'white' : 'yellow');
  k.shape(G.rect(-0.2, -0.62, 0.4, 0.32), 'grey', { w: 0.04 });
} });
def('heart', { anchor: 'center', w: 1.2, h: 1.1, draw(k, o) { k.shape(G.heart(0, 0, 0.5), o.color || 'red'); } });
def('arrow', { anchor: 'center', size: (o) => ({ w: o.length || 2.4, h: 1 }), draw(k, o, st, box) {
  const L = box.w / 2 - 0.1;
  k.shape([[-L, -0.13], [L - 0.5, -0.13], [L - 0.5, -0.38], [L, 0], [L - 0.5, 0.38], [L - 0.5, 0.13], [-L, 0.13]], o.color || 'red');
} });
def('chart', { w: 3, h: 2.4, animated: true, draw(k, o, st) {
  const v = o.values || [2, 3, 5, 8], max = Math.max(...v), n = v.length, bw = 2.3 / n;
  const g = Math.min(1, (st.t || 0) / (o.growTime || 1.2));
  k.line([[-1.4, 2.2], [-1.4, 0.1], [1.4, 0.1]], { w: 0.06 });
  v.forEach((val, i) => { const h = Math.max(0.02, (val / max) * 1.9 * (1 - Math.pow(1 - g, 3))); k.shape(G.rect(-1.25 + i * bw + 0.08, 0.12, bw - 0.18, h), o.colors?.[i] || o.color || 'teal', { w: 0.04, hatch: { gap: 0.12, w: 0.015 } }); });
} });
def('linechart', { w: 3, h: 2.4, animated: true, draw(k, o, st) {
  const v = o.values || [1, 3, 2, 5, 4, 7], max = Math.max(...v), g = Math.min(1, (st.t || 0) / (o.growTime || 1.5));
  k.line([[-1.4, 2.2], [-1.4, 0.1], [1.4, 0.1]], { w: 0.06 });
  const pts = v.map((val, i) => [-1.3 + (i * 2.6) / (v.length - 1), 0.2 + (val / max) * 1.85]);
  const upto = Math.max(2, Math.ceil(g * pts.length));
  k.line(pts.slice(0, upto), { w: 0.08, color: o.color || 'red' });
  pts.slice(0, upto).forEach(([x, y]) => k.dot(x, y, 0.07));
} });
def('clock', { anchor: 'center', w: 1.6, h: 1.6, animated: true, draw(k, o, st) {
  k.shape(G.circle(0, 0, 0.7), o.color || 'white');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.line([[Math.cos(a) * 0.55, Math.sin(a) * 0.55], [Math.cos(a) * 0.62, Math.sin(a) * 0.62]], { w: 0.03 }); }
  const t = (st.t || 0) * (o.speed ?? 1);
  const m = Math.PI / 2 - t * 2, h = Math.PI / 2 - t / 6;
  k.line([[0, 0], [Math.cos(m) * 0.5, Math.sin(m) * 0.5]], { w: 0.05 }); k.line([[0, 0], [Math.cos(h) * 0.32, Math.sin(h) * 0.32]], { w: 0.07 });
} });
def('gear', { anchor: 'center', w: 1.6, h: 1.6, animated: true, draw(k, o, st) {
  const rot = (st.t || 0) * (o.speed ?? 1), pts = [];
  for (let i = 0; i < 40; i++) { const a = rot + (i / 40) * Math.PI * 2, r = Math.floor(i / 2.5) % 2 ? 0.55 : 0.7; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  k.shape(pts, o.color || 'grey'); k.shape(G.circle(0, 0, 0.18, 12), 'paper', { w: 0.04 });
} });
def('globe', { anchor: 'center', w: 1.8, h: 1.8, draw(k, o) {
  k.shape(G.circle(0, 0, 0.8), o.color || 'sky');
  k.shape(G.blob(-0.25, 0.25, 0.3, 0.25, 4, 0.3), 'green', { w: 0.035 }); k.shape(G.blob(0.3, -0.2, 0.25, 0.32, 8, 0.3), 'green', { w: 0.035 });
  k.line(G.ellipse(0, 0, 0.35, 0.8, 24), { closed: true, w: 0.025 }); k.line([[-0.8, 0], [0.8, 0]], { w: 0.025 });
} });
def('trophy', { w: 1.4, h: 1.9, draw(k, o) {
  k.shape(G.rect(-0.45, 0, 0.9, 0.25), 'brown'); k.shape(G.rect(-0.1, 0.25, 0.2, 0.45), o.color || 'mustard');
  k.shape([...G.arc(0, 1.3, 0.5, 0.65, 180, 360, 14)], o.color || 'mustard', { hatch: { region: G.rect(0.1, 0, 1, 2), gap: 0.1 } });
  for (const s of [-1, 1]) k.line(G.arc(s * 0.55, 1.12, 0.2, 0.22, s > 0 ? -90 : 90, s > 0 ? 90 : 270, 8), { w: 0.05 });
} });
def('magnifier', { anchor: 'center', w: 1.6, h: 1.6, draw(k) { k.line([[0.25, -0.25], [0.65, -0.65]], { w: 0.14 }); k.shape(G.circle(-0.12, 0.12, 0.45), 'sky', { w: 0.08 }); } });
def('flag', { w: 1.4, h: 2.4, draw(k, o) { k.line([[-0.5, 0], [-0.5, 2.3]], { w: 0.07 }); k.shape([[-0.5, 2.25], [0.6, 2.0], [-0.5, 1.6]], o.color || 'red'); } });
def('gift', { w: 1.3, h: 1.4, draw(k, o) { k.shape(G.rect(-0.55, 0, 1.1, 0.95), o.color || 'red'); k.shape(G.rect(-0.12, 0, 0.24, 0.95), 'mustard', { w: 0.03 }); k.shape(G.ellipse(-0.2, 1.1, 0.22, 0.13, 12, 0.4), 'mustard', { w: 0.035 }); k.shape(G.ellipse(0.2, 1.1, 0.22, 0.13, 12, -0.4), 'mustard', { w: 0.035 }); } });
def('cup', { w: 0.9, h: 0.9, draw(k, o) { k.line(G.arc(0.33, 0.4, 0.17, 0.17, -90, 90, 8), { w: 0.05 }); k.shape([[-0.3, 0], [0.3, 0], [0.34, 0.7], [-0.34, 0.7]], o.color || 'white'); } });
def('question', { anchor: 'center', w: 1, h: 1.4, draw(k, o) { k.text('?', 0, 0, { size: 1.3, color: o.color || 'mustard', stroke: 0.06 }); } });
def('exclaim', { anchor: 'center', w: 0.8, h: 1.4, draw(k, o) { k.text('!', 0, 0, { size: 1.3, color: o.color || 'red', stroke: 0.06 }); } });
def('check', { anchor: 'center', w: 1.2, h: 1.2, draw(k, o) { k.line([[-0.4, 0], [-0.1, -0.35], [0.45, 0.4]], { w: 0.16, color: o.color || 'green' }); } });
def('cross', { anchor: 'center', w: 1.2, h: 1.2, draw(k, o) { k.line([[-0.38, -0.38], [0.38, 0.38]], { w: 0.15, color: o.color || 'red' }); k.line([[-0.38, 0.38], [0.38, -0.38]], { w: 0.15, color: o.color || 'red' }); } });
def('zzz', { anchor: 'center', w: 1.2, h: 1.2, animated: true, draw(k, o, st) { for (let i = 0; i < 3; i++) { const p = ((st.t || 0) * 0.6 + i / 3) % 1; k.text('z', -0.3 + p * 0.6, -0.4 + p * 0.8, { size: 0.25 + p * 0.25, color: 'ink' }); } } });
def('wash', { size: (o) => ({ w: o.w || 30, h: o.h || 16 }), anchor: 'center', draw(k, o, st, box) { k.fill(G.crect(0, 0, box.w * 0.98, box.h * 0.98), o.color || 'sky', { mis: 0, amp: 0.05, alpha: o.alpha ?? 0.55 }); } });

// speech / thought bubble with text; size follows the text
def('bubble', { anchor: 'center', size: (o) => {
  const s = o.size || 0.42, lines = wrapText(o.text || '...', s, o.maxWidth || 3.2);
  const w = Math.max(...lines.map((l) => measure(l, s))) + 0.7;
  return { w: Math.max(1.3, w), h: lines.length * s * 1.3 + 0.75, lines, s };
}, draw(k, o, st, box) {
  const w = box.w, h = box.h - 0.35, cy = 0.17;
  const tail = o.tail || 'left', tx = tail === 'right' ? w * 0.25 : -w * 0.25;
  if (o.thought) { k.shape(G.cloud(0, cy, w * 0.98, h), 'white', { w: 0.05 }); k.shape(G.circle(tx, -box.h / 2 + 0.2, 0.1, 10), 'white', { w: 0.03 }); }
  else {
    const body = G.rrect(-w / 2 + 0.05, cy - h / 2, w - 0.1, h, 0.35);
    if (tail !== 'none') { const tb = [[tx - 0.18, cy - h / 2 + 0.05], [tx + (tail === 'right' ? 0.25 : -0.25), -box.h / 2 + 0.02], [tx + 0.18, cy - h / 2 + 0.05]]; k.shape(tb, 'white', { w: 0.05 }); }
    k.shape(body, o.color || 'white', { w: 0.055 });
    if (tail !== 'none') k.fill([[tx - 0.13, cy - h / 2 + 0.1], [tx + 0.13, cy - h / 2 + 0.1], [tx, cy - h / 2 - 0.05]], o.color || 'white', { mis: 0 });
  }
  box.lines.forEach((l, i) => k.text(l, 0, cy + ((box.lines.length - 1) / 2 - i) * box.s * 1.3, { size: box.s }));
} });
def('sign', { size: (o) => ({ w: Math.max(1.8, measure(o.text || 'Sign', 0.45) + 0.8), h: 2.4 }), draw(k, o, st, box) {
  k.line([[0, 0], [0, 1.4]], { w: 0.1 });
  k.shape(G.rect(-box.w / 2 + 0.1, 1.25, box.w - 0.2, 0.95), o.color || 'tan', { hatch: { region: G.rect(box.w * 0.2, 1, box.w, 2), gap: 0.13 } });
  k.text(o.text || '', 0, 1.72, { size: 0.45 });
} });

export const PROPS = P;

// ---------------- background sets ----------------
// env: { hw(z): visible half-width at depth z, hh(z): half-height, FLOOR }
// Each returns a list of layer definitions (same format as spec layers).
// at(s, z): world y at depth z that appears at screen height s (in z=0 units).
const at = (env, s, z) => (s * env.hh(z)) / 5;
// a strip from below the bottom of the frame up to screen height s, at depth z
const fill = (env, z, s) => ({ z, x: 0, y: -env.hh(z) - 1, w: env.hw(z) * 3, h: env.hh(z) + 1 + at(env, s, z) });
const sky = (env, color = 'sky', alpha) => ({ kind: 'wash', color, alpha, z: -40, x: 0, y: 0, w: env.hw(-40) * 3.2, h: env.hh(-40) * 3.2 });
const ground = (env, kind, color) => ({ kind, color, ...fill(env, -0.6, env.FLOOR + 0.15) });

export const SETS = {
  blank: () => [],
  park: (env) => [
    sky(env),
    { kind: 'sun', z: -30, x: env.hw(-30) * 0.5, y: env.hh(-30) * 0.62, scale: 1.6 },
    { kind: 'cloud', z: -24, x: -env.hw(-24) * 0.45, y: env.hh(-24) * 0.55, scale: 1.8, idle: 'drift' },
    { kind: 'cloud', z: -18, x: env.hw(-18) * 0.2, y: env.hh(-18) * 0.78, scale: 1.2, idle: 'drift' },
    { kind: 'hills', color: 'lime', amp: 1.4, ...fill(env, -12, env.FLOOR + 1.9) },
    { kind: 'tree', z: -5, x: -env.hw(-5) * 0.72, y: at(env, env.FLOOR + 0.35, -5), seed: 1 },
    { kind: 'tree', z: -7, x: env.hw(-7) * 0.68, y: at(env, env.FLOOR + 0.45, -7), seed: 2, color: 'teal' },
    ground(env, 'ground', 'green'),
    { kind: 'bush', z: 3, x: env.hw(3) * 0.98, y: -env.hh(3) - 0.2, scale: 1.4 },
  ],
  city: (env) => [
    sky(env),
    { kind: 'cloud', z: -26, x: env.hw(-26) * 0.4, y: env.hh(-26) * 0.6, scale: 1.6, idle: 'drift' },
    { kind: 'skyline', color: '#b9b4c4', ...fill(env, -18, env.FLOOR + 4.2) },
    { kind: 'building', z: -8, x: -env.hw(-8) * 0.62, y: at(env, env.FLOOR, -8), w: 2.6, h: 7.5, color: 'tan' },
    { kind: 'building', z: -9, x: env.hw(-9) * 0.62, y: at(env, env.FLOOR, -9), w: 2.2, h: 6, color: 'pink' },
    ground(env, 'road'),
    { kind: 'streetlamp', z: -1.5, x: env.hw(-1.5) * 0.85, y: at(env, env.FLOOR + 0.1, -1.5) },
  ],
  office: (env) => [
    { kind: 'wall', color: '#e6d6b8', ...fill(env, -6, 8) },
    { kind: 'window', z: -5.9, x: -env.hw(-6) * 0.45, y: at(env, env.FLOOR + 1.6, -6), scale: 1.3 },
    { kind: 'frame', z: -5.9, x: env.hw(-6) * 0.45, y: at(env, env.FLOOR + 2.5, -6), scale: 1.2 },
    ground(env, 'floor', 'tan'),
    { kind: 'desk', z: -2.5, x: env.hw(-2.5) * 0.62, y: at(env, env.FLOOR + 0.2, -2.5) },
    { kind: 'laptop', z: -2.5, x: env.hw(-2.5) * 0.62 - 0.4, y: at(env, env.FLOOR + 0.2, -2.5) + 1.47 },
    { kind: 'plant', z: 2.5, x: -env.hw(2.5) * 0.92, y: -env.hh(2.5) + 0.3, scale: 1.5 },
  ],
  room: (env) => [
    { kind: 'wall', color: '#efd2c4', ...fill(env, -6, 8) },
    { kind: 'window', z: -5.9, x: env.hw(-6) * 0.45, y: at(env, env.FLOOR + 1.8, -6), scale: 1.2 },
    { kind: 'frame', z: -5.9, x: -env.hw(-6) * 0.5, y: at(env, env.FLOOR + 2.7, -6) },
    ground(env, 'floor', '#c99f75'),
    { kind: 'sofa', z: -3, x: -env.hw(-3) * 0.45, y: at(env, env.FLOOR + 0.2, -3) },
    { kind: 'lamp', z: -3.2, x: env.hw(-3.2) * 0.8, y: at(env, env.FLOOR + 0.2, -3.2) },
  ],
  night: (env) => [
    sky(env, 'navy', 0.92),
    { kind: 'moon', z: -30, x: env.hw(-30) * 0.45, y: env.hh(-30) * 0.6, scale: 1.8 },
    ...[[-0.6, 0.7], [-0.2, 0.45], [0.15, 0.8], [-0.8, 0.3], [0.75, 0.25]].map(([a, b]) => ({ kind: 'sparkle', z: -28, x: env.hw(-28) * a, y: env.hh(-28) * b, scale: 1.4 })),
    { kind: 'hills', color: '#4f6d5a', amp: 1.4, ...fill(env, -12, env.FLOOR + 1.9) },
    { kind: 'pine', z: -6, x: -env.hw(-6) * 0.7, y: at(env, env.FLOOR + 0.4, -6), color: '#2f5a55' },
    ground(env, 'ground', '#567a4f'),
  ],
  space: (env) => [
    sky(env, 'navy', 0.95),
    ...[[-0.7, 0.6], [-0.3, 0.2], [0.2, 0.7], [0.6, -0.3], [-0.5, -0.5], [0.8, 0.4], [0.1, -0.7]].map(([a, b], i) => ({ kind: i % 2 ? 'star' : 'sparkle', color: i % 2 ? 'yellow' : 'white', z: -20 - i * 2, x: env.hw(-20) * a, y: env.hh(-20) * b, scale: 1.3 })),
    { kind: 'planet', z: -14, x: env.hw(-14) * 0.5, y: env.hh(-14) * 0.45, scale: 1.6 },
  ],
  mountains: (env) => [
    sky(env),
    { kind: 'cloud', z: -26, x: -env.hw(-26) * 0.3, y: env.hh(-26) * 0.62, scale: 1.6, idle: 'drift' },
    { kind: 'mountain', z: -18, x: -env.hw(-18) * 0.35, y: at(env, env.FLOOR + 0.8, -18), scale: 2.2 },
    { kind: 'mountain', z: -15, x: env.hw(-15) * 0.4, y: at(env, env.FLOOR + 0.8, -15), scale: 1.7, color: '#8c97a6' },
    { kind: 'hills', color: 'lime', amp: 0.7, ...fill(env, -10, env.FLOOR + 1.3) },
    { kind: 'pine', z: -6, x: -env.hw(-6) * 0.75, y: at(env, env.FLOOR + 0.4, -6) },
    { kind: 'pine', z: -7, x: env.hw(-7) * 0.7, y: at(env, env.FLOOR + 0.5, -7), scale: 1.2 },
    ground(env, 'ground', 'green'),
  ],
  beach: (env) => [
    sky(env),
    { kind: 'sun', z: -30, x: -env.hw(-30) * 0.45, y: env.hh(-30) * 0.55, scale: 1.6 },
    { kind: 'water', color: 'teal', ...fill(env, -12, env.FLOOR + 1.4) },
    ground(env, 'ground', '#e8cf9a'),
    { kind: 'rock', z: 2, x: env.hw(2) * 0.9, y: -env.hh(2) + 0.2, scale: 1.4 },
  ],
};

export const PAPER = PAL.paper;
export { col, FONT };
