// city.js — street props for the cartoon style: town houses, traffic lights, a hatchback,
// and flat ground decals (sidewalk, crosswalk, lane markings) used with "flat": true.
import { mulberry, shade, G } from './ink.js';
import { PROPS } from './library.js';

const def = (name, o) => { PROPS[name] = o; };
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

const BRICKS = ['#b5523b', '#c46a48', '#9c4a3a', '#d08a5c', '#8f5a4a', '#c9a27a', '#d9c3a0', '#7f8fa3', '#e6d6b8', '#a9b98f'];
const DOORS = ['#2f5d8a', '#2e6b4f', '#7a2e2e', '#3a3a46', '#a0522d'];

// A narrow town house: brick facade, white-framed windows, a stepped, bell or plain gable,
// a door or a shop front with a striped awning. Options: color, roof, top: step|bell|gable|flat,
// floors, shop (true or awning colour), door, seed, w, h.
def('townhouse', { size: (o) => ({ w: o.w || 3.2, h: o.h || 4.2 + (o.floors || 3) * 1.15 }), draw(k, o, st, box) {
  const r = mulberry(7 + (o.seed ?? 1) * 13);
  const w = box.w, floors = o.floors || 3, fh = 1.15, base = 1.7;
  const bodyH = base + floors * fh + 0.25;
  const c = o.color || pick(r, BRICKS), trim = '#f4efe4';
  const top = o.top || pick(r, ['step', 'bell', 'gable', 'flat', 'step']);
  const hw = w / 2;
  // gable outline
  let gable;
  if (top === 'step') {
    const s = [[-hw, bodyH]]; const steps = 4, sw = (w * 0.38) / steps, sh = 0.42;
    for (let i = 0; i < steps; i++) { s.push([-hw + i * sw, bodyH + (i + 1) * sh], [-hw + (i + 1) * sw, bodyH + (i + 1) * sh]); }
    s.push([-hw + steps * sw, bodyH + steps * sh + 0.5], [hw - steps * sw, bodyH + steps * sh + 0.5]);
    for (let i = steps - 1; i >= 0; i--) { s.push([hw - (i + 1) * sw, bodyH + (i + 1) * sh], [hw - i * sw, bodyH + (i + 1) * sh]); }
    s.push([hw, bodyH]); gable = s;
  } else if (top === 'bell') {
    gable = [[-hw, bodyH], ...G.arc(-hw + 0.45, bodyH + 0.1, 0.45, 0.6, 180, 90, 8), [-w * 0.18, bodyH + 1.2], ...G.arc(0, bodyH + 1.35, w * 0.2, 0.7, 180, 0, 12), [w * 0.18, bodyH + 1.2], ...G.arc(hw - 0.45, bodyH + 0.1, 0.45, 0.6, 90, 0, 8), [hw, bodyH]];
  } else if (top === 'gable') {
    gable = [[-hw, bodyH], [0, bodyH + w * 0.55], [hw, bodyH]];
  } else gable = [[-hw, bodyH], [-hw, bodyH + 0.35], [hw, bodyH + 0.35], [hw, bodyH]];
  // body + gable as one shape
  const outline = [[-hw, 0], ...gable, [hw, 0]];
  k.shape(outline, c, { w: 0.07, flat: true });
  // brick courses and a soft side shade
  for (let y = 0.3; y < bodyH; y += 0.26) k.line([[-hw + 0.05, y], [hw - 0.05, y]], { w: 0.012, color: shade(c, 0.18), taper: false });
  k.fill(G.rect(hw - 0.28, 0.02, 0.26, bodyH - 0.02), '#000', { alpha: 0.1 });
  // cornice
  k.shape(G.rect(-hw - 0.08, bodyH - 0.12, w + 0.16, 0.2), trim, { w: 0.04, flat: true });
  if (top !== 'flat') { // gable window or round ornament
    const gy = bodyH + (top === 'gable' ? w * 0.22 : 0.75);
    k.shape(G.circle(0, gy, 0.24, 18), trim, { w: 0.04, flat: true }); k.shape(G.circle(0, gy, 0.15, 16), '#9fc3d9', { w: 0.03, flat: true });
  }
  // upper floors: windows
  const cols = w > 3.6 ? 3 : 2, ww = Math.min(0.72, (w - 0.6) / cols - 0.25), lit = o.lit;
  for (let f = 0; f < floors; f++) {
    const y = base + f * fh + 0.18;
    for (let i = 0; i < cols; i++) {
      const x = -hw + (w / cols) * (i + 0.5);
      const glass = lit && r() > 0.45 ? '#ffd56b' : '#9fc3d9';
      k.shape(G.rect(x - ww / 2 - 0.07, y - 0.07, ww + 0.14, 0.88), trim, { w: 0.04, flat: true });
      k.shape(G.rect(x - ww / 2, y, ww, 0.74), glass, { w: 0.03, flat: true });
      k.fill(G.rect(x - ww / 2, y + 0.45, ww * 0.45, 0.29), '#fff', { alpha: 0.35 });
      k.line([[x, y], [x, y + 0.74]], { w: 0.03, color: trim, taper: false }); k.line([[x - ww / 2, y + 0.42], [x + ww / 2, y + 0.42]], { w: 0.03, color: trim, taper: false });
      if (f === 0 && r() > 0.55) { k.shape(G.rect(x - ww / 2 - 0.05, y - 0.12, ww + 0.1, 0.12), shade(c, 0.35), { w: 0.03, flat: true }); for (const fx of [-0.2, 0, 0.2]) k.dot(x + fx * ww, y - 0.02, 0.07, pick(r, ['#e8505b', '#f5c242', '#f08ab0'])); }
    }
  }
  // ground floor
  const door = o.door || pick(r, DOORS);
  const shop = o.shop ?? r() > 0.55;
  const dx = shop ? hw - 0.62 : (r() > 0.5 ? -hw + 0.75 : hw - 0.75);
  k.shape(G.rect(dx - 0.36, 0, 0.72, 1.35), trim, { w: 0.04, flat: true });
  k.shape(G.rrect(dx - 0.28, 0, 0.56, 1.25, 0.06), door, { w: 0.04, flat: true });
  k.dot(dx + 0.17, 0.62, 0.035, '#e9c46a');
  if (shop) {
    const sx0 = -hw + 0.2, sx1 = dx - 0.5;
    k.shape(G.rect(sx0, 0.25, sx1 - sx0, 1.05), '#bcd8e8', { w: 0.04, flat: true });
    k.fill(G.rect(sx0, 0.25, (sx1 - sx0) * 0.35, 1.05), '#fff', { alpha: 0.25 });
    const ac = typeof o.shop === 'string' ? o.shop : pick(r, ['#d94841', '#2a7f62', '#e0a43a', '#3c6fb4']);
    const ay = 1.42, n = Math.max(3, Math.round((sx1 - sx0 + 0.3) / 0.32)), sw = (sx1 - sx0 + 0.3) / n;
    for (let i = 0; i < n; i++) k.fill([[sx0 - 0.15 + i * sw, ay], [sx0 - 0.15 + (i + 1) * sw, ay], [sx0 - 0.15 + (i + 1) * sw + 0.05, ay - 0.32], [sx0 - 0.15 + i * sw + 0.05, ay - 0.32]], i % 2 ? '#fff' : ac);
    k.line([[sx0 - 0.15, ay], [sx1 + 0.15, ay], [sx1 + 0.2, ay - 0.32], [sx0 - 0.1, ay - 0.32]], { closed: true, w: 0.04 });
  } else {
    const wx = dx < 0 ? 0.55 : -0.55;
    k.shape(G.rect(wx - 0.4, 0.55, 0.8, 0.8), trim, { w: 0.04, flat: true }); k.shape(G.rect(wx - 0.32, 0.62, 0.64, 0.66), '#9fc3d9', { w: 0.03, flat: true });
  }
  k.shape(G.rect(-hw, 0, w, 0.18), shade(c, 0.3), { w: 0.04, flat: true }); // plinth
} });

// Traffic light. state: red|amber|green|off, or states: [{ t, state }] (scene seconds).
// Lit lamps are bright enough to glow with the light pass.
const LAMP = { red: ['#ff3b30', '#5a1d1a'], amber: ['#ffb000', '#5a4214'], green: ['#2fe07a', '#18452c'] };
def('trafficlight', { w: 1.6, h: 4.6, animated: true, draw(k, o, st) {
  let state = o.state || 'red';
  for (const s of o.states || []) if ((st.tScene ?? st.t ?? 0) >= s.t) state = s.state;
  const blink = state === 'amber-blink' ? Math.floor((st.tScene || 0) * 2) % 2 === 0 : true;
  if (state === 'amber-blink') state = 'amber';
  const pole = o.color || '#3b3f46';
  k.shape(G.rect(-0.09, 0, 0.18, 3.1), pole, { w: 0.05, flat: true });
  k.shape(G.rect(-0.22, 0, 0.44, 0.16), pole, { w: 0.04, flat: true });
  k.shape(G.rrect(-0.42, 2.85, 0.84, 1.75, 0.18), '#2a2d33', { w: 0.06, flat: true });
  ['red', 'amber', 'green'].forEach((name, i) => {
    const y = 4.3 - i * 0.55, on = state === name && blink;
    k.shape(G.arc(0, y + 0.04, 0.3, 0.26, 180, 0, 10), '#1c1e22', { w: 0.03, flat: true });
    if (on) k.fill(G.circle(0, y, 0.42, 24), LAMP[name][0], { alpha: 0.28 });
    k.shape(G.circle(0, y, 0.2, 22), on ? LAMP[name][0] : LAMP[name][1], { w: 0.035, flat: true });
    if (on) { k.fill(G.circle(0, y, 0.12, 16), '#ffffff', { alpha: 0.75 }); }
  });
} });

// Small hatchback, side view facing right (face/flip to turn it). color, speed (wheel spin, 0 = parked),
// lines: true draws speed lines behind it, lights: true turns the headlights on.
def('hatchback', { w: 4.2, h: 2.2, animated: true, draw(k, o, st) {
  const c = o.color || '#3aa6b9', t = st.tScene ?? st.t ?? 0;
  if (o.lines) for (let i = 0; i < 5; i++) { const y = 0.45 + i * 0.28, l = 0.9 + ((i * 37) % 5) * 0.25; k.line([[-2.1 - l, y], [-1.95, y]], { w: 0.05, color: '#ffffffcc', taper: true }); }
  const body = [[-1.85, 0.42], [1.85, 0.42], [1.92, 0.75], [1.8, 1.02], [0.95, 1.18], [0.45, 1.78], [-1.2, 1.82], [-1.75, 1.3], [-1.9, 0.9]];
  k.shape(body, c, { w: 0.075, depth: 0.08 });
  k.fill([[-1.88, 0.62], [1.9, 0.62], [1.9, 0.74], [-1.89, 0.74]], shade(c, 0.25), { alpha: 0.9 });
  k.shape([[-1.0, 1.2], [-0.85, 1.68], [-0.15, 1.68], [-0.15, 1.2]], '#bfe3f0', { w: 0.045, flat: true });
  k.shape([[0.0, 1.2], [0.0, 1.68], [0.38, 1.68], [0.82, 1.2]], '#bfe3f0', { w: 0.045, flat: true });
  k.fill([[-0.8, 1.62], [-0.6, 1.62], [-0.78, 1.25], [-0.95, 1.25]], '#fff', { alpha: 0.6 });
  k.shape([[-1.68, 1.25], [-1.42, 1.25], [-1.3, 1.66], [-1.5, 1.66]], '#bfe3f0', { w: 0.04, flat: true });
  k.line([[-0.08, 0.48], [-0.08, 1.2]], { w: 0.035, color: shade(c, 0.45) });
  k.line([[0.25, 1.0], [0.45, 1.0]], { w: 0.05, color: shade(c, 0.5) });
  k.shape(G.rrect(1.7, 0.82, 0.22, 0.18, 0.05), o.lights ? '#fff6c8' : '#f3e7b0', { w: 0.03, flat: true });
  if (o.lights) k.fill([[1.92, 0.95], [3.4, 1.25], [3.4, 0.55], [1.92, 0.85]], '#fff6c8', { alpha: 0.35 });
  k.shape(G.rrect(-1.93, 0.86, 0.16, 0.22, 0.04), '#d8332c', { w: 0.03, flat: true });
  k.shape(G.rect(1.55, 0.4, 0.42, 0.12), '#d9d9d9', { w: 0.03, flat: true }); k.shape(G.rect(-1.95, 0.4, 0.42, 0.12), '#d9d9d9', { w: 0.03, flat: true });
  const ang = -(t * (o.speed ?? 0) * 6) % (Math.PI * 2);
  for (const x of [-1.15, 1.15]) {
    k.shape(G.arc(x, 0.42, 0.56, 0.5, 0, 180, 14), shade(c, 0.45), { w: 0.05, flat: true });
    k.shape(G.circle(x, 0.4, 0.42, 24), '#26262b', { w: 0.05, flat: true });
    k.shape(G.circle(x, 0.4, 0.22, 18), '#c9ced6', { w: 0.035, flat: true });
    for (let s = 0; s < 4; s++) { const a = ang + s * Math.PI / 2; k.line([[x, 0.4], [x + Math.cos(a) * 0.2, 0.4 + Math.sin(a) * 0.2]], { w: 0.035, color: '#7c818a', taper: false }); }
    if (o.speed) k.line(G.arc(x, 0.4, 0.33, 0.33, (ang * 180) / Math.PI, (ang * 180) / Math.PI + 70, 8), { w: 0.03, color: '#ffffff88', taper: false });
  }
} });

// ---------------- flat ground decals: use with "flat": true (drawn lying on the ground) ----------------
// sidewalk: paving slabs with a kerb on the road side. w = width across x, h = length into depth.
// kerb: "left" | "right" | "front" | "back" (which edge meets the road).
def('sidewalk', { anchor: 'center', size: (o) => ({ w: o.w || 2, h: o.h || 10 }), draw(k, o, st, box) {
  const w = box.w, h = box.h, c = o.color || '#c9c3b8';
  k.fill(G.rect(-w / 2, -h / 2, w, h), c);
  const s = o.tile || 0.75;
  for (let x = -w / 2 + s; x < w / 2; x += s) k.line([[x, -h / 2], [x, h / 2]], { w: 0.02, color: shade(c, 0.16), taper: false });
  for (let y = -h / 2 + s; y < h / 2; y += s) k.line([[-w / 2, y], [w / 2, y]], { w: 0.02, color: shade(c, 0.16), taper: false });
  const kerb = o.kerb || 'left', kc = '#e7e2d8', kw = 0.22;
  const R = { left: G.rect(-w / 2, -h / 2, kw, h), right: G.rect(w / 2 - kw, -h / 2, kw, h), front: G.rect(-w / 2, -h / 2, w, kw), back: G.rect(-w / 2, h / 2 - kw, w, kw) }[kerb];
  if (R) { k.fill(R, kc); k.line(R, { closed: true, w: 0.03, color: shade(c, 0.4), taper: false }); }
} });
// crosswalk: zebra stripes. dir "z" (default: people cross into depth, stripes run left-right) or "x".
def('crosswalk', { anchor: 'center', size: (o) => ({ w: o.w || 3, h: o.h || 5 }), draw(k, o, st, box) {
  const w = box.w, h = box.h, n = o.stripes || 7, c = o.color || '#f4f1ea';
  if ((o.dir || 'z') === 'z') { const g = h / (n * 2 - 1); for (let i = 0; i < n; i++) k.fill(G.rect(-w / 2, -h / 2 + i * g * 2, w, g), c, { alpha: 0.95 }); }
  else { const g = w / (n * 2 - 1); for (let i = 0; i < n; i++) k.fill(G.rect(-w / 2 + i * g * 2, -h / 2, g, h), c, { alpha: 0.95 }); }
} });
// lane: dashed (or solid) road marking. dir "z" runs into depth, "x" runs left-right.
def('lane', { anchor: 'center', size: (o) => ((o.dir || 'z') === 'z' ? { w: 0.3, h: o.length || 20 } : { w: o.length || 20, h: 0.3 }), draw(k, o, st, box) {
  const c = o.color || '#f4f1ea', along = (o.dir || 'z') === 'z', L = along ? box.h : box.w, d = o.dash ?? 1.2;
  for (let s = -L / 2; s < L / 2; s += o.solid ? L : d * 2) {
    const e = o.solid ? L : d;
    k.fill(along ? G.rect(-0.07, s, 0.14, e) : G.rect(s, -0.07, e, 0.14), c, { alpha: 0.9 });
  }
} });
// stopline: a thick white line across a lane
def('stopline', { anchor: 'center', size: (o) => ({ w: o.w || 4, h: 0.4 }), draw(k, o, st, box) { k.fill(G.rect(-box.w / 2, -0.12, box.w, 0.24), o.color || '#f4f1ea', { alpha: 0.95 }); } });
// puff: a cartoon dust cloud (e.g. behind a braking car); animated, grows and fades over `dur` seconds
def('puff', { w: 2.4, h: 1.6, animated: true, draw(k, o, st) {
  const dur = o.dur || 0.8, q = Math.min(1, Math.max(0, (st.t || 0) / dur));
  if (q >= 1) return;
  const r = mulberry(o.seed || 3), s = 0.5 + q * 0.7;
  k.c.save(); k.c.globalAlpha *= 1 - q;
  for (let i = 0; i < 6; i++) k.shape(G.circle((r() - 0.5) * 1.6 * s, 0.4 + r() * 0.7 * s, (0.25 + r() * 0.25) * s, 16), '#efe9de', { w: 0.04, flat: true });
  k.c.restore();
} });
