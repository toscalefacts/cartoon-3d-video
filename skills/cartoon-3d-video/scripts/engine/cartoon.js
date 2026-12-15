// cartoon.js — clean, bold-outline cartoon characters (style "cartoon").
// Big round head, simple tunic body, long thin legs, thin arms. Origin: feet.
// Shares pose / expression vocabulary with character.js. Original designs only.
import { G, clamp, lerp, smooth, shade } from './ink.js';
import { handTargetFor, ik } from './character.js';

export const CARTOON_SIZE = { w: 4.0, h: 5.2 };

const BUILDS = {
  normal: { bw: 0.44, flare: 0.2, bodyH: 1.5, leg: 1.35, hr: 0.8, arm: 0.6 },
  tall:   { bw: 0.4,  flare: 0.14, bodyH: 1.7, leg: 1.55, hr: 0.74, arm: 0.66 },
  stout:  { bw: 0.6,  flare: 0.26, bodyH: 1.45, leg: 1.2, hr: 0.82, arm: 0.58 },
  kid:    { bw: 0.36, flare: 0.14, bodyH: 1.05, leg: 0.95, hr: 0.76, arm: 0.45 },
};

// Original cast for the cartoon style. Override any field with "look".
export const CARTOON_PRESETS = {
  leo:    { build: 'normal', shirt: '#d9a441', legs: '#3a3340', skin: '#f3c9a4', hair: 'tuft',  hairColor: '#3a2a22' },
  mara:   { build: 'normal', shirt: '#3f8f8a', legs: '#4a3a30', skin: '#d9a072', hair: 'bun',   hairColor: '#6b3f26' },
  nora:   { build: 'tall',   shirt: '#c8503e', legs: '#2c2830', skin: '#a8714a', hair: 'long',  hairColor: '#231a18' },
  boss:   { build: 'stout',  shirt: '#2f3f5f', legs: '#2c2830', skin: '#f1c6a0', hair: 'bald',  accessory: 'tie', accColor: '#c0392b', mustache: true },
  kid:    { build: 'kid',    shirt: '#d65a4a', legs: '#2f4f7f', skin: '#b67a4f', hair: 'spiky', hairColor: '#2a201c' },
  abuela: { build: 'normal', shirt: '#7b5e8f', legs: '#5a5560', skin: '#f2cfb2', hair: 'bun',   hairColor: '#b8b3ad', accessory: 'glasses' },
  sam:    { build: 'tall',   shirt: '#5f8a45', legs: '#4a4a4a', skin: '#6f4730', hair: 'cap',   hairColor: '#b33a2e' },
  profe:  { build: 'stout',  shirt: '#e9e2d0', legs: '#5a4030', skin: '#e0ab80', hair: 'curly', hairColor: '#9a948a', accessory: 'glasses', beard: true },
  sargento: { build: 'normal', shirt: '#6b6a3a', legs: '#4a4430', skin: '#f3c9a4', hair: 'peaked', hairColor: '#5c5a32', belt: '#d8c79a', mustache: true },
  explorer: { build: 'normal', shirt: '#b8925a', legs: '#5a4a35', skin: '#e8b48a', hair: 'safari', hairColor: '#d9c59a', belt: '#5a3a22' },
  chef:   { build: 'stout',  shirt: '#f4f1ea', legs: '#3a3a3a', skin: '#f0c4a0', hair: 'chef',  hairColor: '#ffffff', mustache: true },
  dani:   { build: 'normal', shirt: '#3b5b8c', legs: '#c9a27a', skin: '#6f4730', hair: 'curly', hairColor: '#1d1714', accessory: 'scarf', accColor: '#e2aa3c' },
  zoe:    { build: 'kid',    shirt: '#eba7a1', legs: '#3d8087', skin: '#dca577', hair: 'long',  hairColor: '#e57f3a' },
  king:   { build: 'stout',  shirt: '#8a2f3a', legs: '#3a2a30', skin: '#f1c6a0', hair: 'crown', hairColor: '#e2b33c', beard: true, belt: '#e2b33c' },
  astronaut: { build: 'normal', shirt: '#f2f2f2', legs: '#d9d9d9', shoes: '#9aa3ad', skin: '#f3c9a4', hair: 'tuft', hairColor: '#3a2a22', helmet: 'bubble', belt: '#c8503e' },
  knight: { build: 'normal', shirt: '#9aa3ad', legs: '#5f6770', skin: '#f3c9a4', hair: 'helmet', hairColor: '#8c949c' },
};

const LINE = 0.07;

export function drawCartoon(k, def, st) {
  const P = { ...(CARTOON_PRESETS[def.preset] || CARTOON_PRESETS.leo), ...(def.look || {}) };
  const B = BUILDS[P.build] || BUILDS.normal;
  const t = st.t, phase = st.walkPhase || 0;
  const bob = st.moving ? Math.abs(Math.sin(phase * Math.PI * 2)) * (st.running ? 0.12 : 0.06) : 0;
  const breath = st.moving ? 0 : Math.sin(t * Math.PI * 2 * 0.3) * 0.02;
  const hop = st.pose === 'cheer' && st.expr === 'happy' ? Math.abs(Math.sin(t * 6)) * 0.12 : 0;
  const hipY = B.leg + 0.05 + bob + hop;
  const top = hipY + B.bodyH * (1 + breath);
  const lean = st.running ? 0.12 : st.moving ? 0.05 : 0;

  // ---- legs
  for (const side of [-1, 1]) {
    const hip = [side * B.bw * 0.45, hipY + 0.08];
    const ph = phase * Math.PI * 2 + (side > 0 ? 0 : Math.PI);
    const sw = st.moving ? Math.sin(ph) * (st.running ? 0.55 : 0.38) : 0;
    const lift = st.moving ? Math.max(0, Math.cos(ph)) * (st.running ? 0.28 : 0.13) : 0;
    const L = hipY + 0.08 - 0.06;
    const foot = [hip[0] + Math.sin(sw) * L, 0.06 + lift + hop];
    const knee = [lerp(hip[0], foot[0], 0.5) + (st.moving ? Math.max(0, Math.cos(ph)) * 0.12 : 0), lerp(hip[1], foot[1], 0.5)];
    k.line([hip, knee, foot], { w: 0.085, color: P.legs });
    k.shape(G.rrect(foot[0] - 0.08, foot[1] - 0.05, 0.3, 0.12, 0.06), P.shoes || '#3a2a24', { w: 0.04, flat: true });
  }

  // ---- body (tunic)
  const bw = B.bw, fl = B.flare, body = [];
  const N = 10;
  for (let i = 0; i <= N; i++) { const q = i / N; body.push([-(bw + fl * Math.pow(q, 1.4)) + lean * (1 - q), top - q * (top - hipY)]); }
  for (let i = 1; i < 8; i++) { const a = Math.PI + (i / 8) * Math.PI; body.push([Math.cos(a) * (bw + fl) * 0.98, hipY + Math.sin(a) * 0.12]); }
  for (let i = N; i >= 0; i--) { const q = i / N; body.push([(bw + fl * Math.pow(q, 1.4)) + lean * (1 - q), top - q * (top - hipY)]); }
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; body.push([Math.cos(a) * bw * 0.98 + lean, top + Math.sin(a) * 0.16]); }
  k.shape(body, P.shirt, { w: LINE, depth: 0.1, dark: 0.22 });
  if (P.belt) { k.c.save(); k.clipTo(body); k.fill(G.rect(-2, hipY + 0.32, 4, 0.14), P.belt); k.c.restore(); k.line([[-(bw + fl * 0.7), hipY + 0.32], [bw + fl * 0.7, hipY + 0.32]], { w: 0.03 }); }
  if (P.accessory === 'tie') k.shape([[lean, top + 0.05], [0.12 + lean, top - 0.12], [0.08 + lean, top - 0.85], [lean, top - 1.0], [-0.08 + lean, top - 0.85], [-0.12 + lean, top - 0.12]], P.accColor || '#c0392b', { w: 0.04, flat: true });
  else k.line([[-0.14 + lean, top + 0.02], [lean, top - 0.2], [0.14 + lean, top + 0.02]], { w: 0.04 }); // collar
  if (P.accessory === 'scarf') { k.shape(G.rrect(-bw - 0.05, top - 0.12, bw * 2 + 0.1, 0.3, 0.14), P.accColor, { w: 0.05 }); k.shape(G.rrect(0.15, top - 0.75, 0.24, 0.65, 0.1), P.accColor, { w: 0.05 }); }

  // ---- head
  const r = B.hr, nod = st.mouth > 0.05 ? Math.sin(t * 9) * 0.02 : 0;
  const H = [0.04 + lean * 1.5, top + r * 0.82 + nod];
  if (P.hair === 'long') k.shape(G.rrect(H[0] - r * 1.05, H[1] - r * 1.35, r * 2.1, r * 2.0, 0.45), P.hairColor, { w: LINE * 0.8 });
  if (P.hair === 'bun') k.shape(G.circle(H[0] - 0.1, H[1] + r * 1.02, r * 0.36), P.hairColor, { w: LINE * 0.8 });
  if (P.hair === 'curly') for (let i = 0; i < 8; i++) { const a = ((15 + i * 21) * Math.PI) / 180; k.shape(G.circle(H[0] + Math.cos(a) * r * 0.93, H[1] + Math.sin(a) * r * 0.93, r * 0.3, 16), P.hairColor, { w: LINE * 0.7 }); }
  k.shape(G.circle(H[0], H[1], r, 40), P.skin, { w: LINE, depth: 0.08, dark: 0.12 });

  // hair / hats in front
  const hc = P.hairColor;
  switch (P.hair) {
    case 'tuft': k.shape([[H[0] - 0.25, H[1] + r * 0.9], [H[0] - 0.05, H[1] + r * 1.28], [H[0] + 0.05, H[1] + r * 1.0], [H[0] + 0.28, H[1] + r * 1.18], [H[0] + 0.25, H[1] + r * 0.88]], hc, { w: 0.05, flat: true }); break;
    case 'spiky': { const pts = []; for (let i = 0; i <= 10; i++) { const a = ((12 + i * 15.6) * Math.PI) / 180, rr = i % 2 ? r * 1.3 : r * 1.0; pts.push([H[0] + Math.cos(a) * rr, H[1] + Math.sin(a) * rr]); } pts.push([H[0] - r * 0.95, H[1] + r * 0.3], [H[0] + r * 0.95, H[1] + r * 0.3]); k.shape(pts, hc, { w: 0.05 }); break; }
    case 'bun': case 'long': k.shape([...G.arc(H[0], H[1] + 0.02, r * 1.03, r * 1.03, 0, 180, 20), [H[0] - r * 0.7, H[1] + r * 0.4], [H[0] + r * 0.1, H[1] + r * 0.62], [H[0] + r * 0.9, H[1] + r * 0.32]], hc, { w: 0.05 }); break;
    case 'cap': k.shape(G.arc(H[0], H[1] + 0.1, r * 1.02, r * 0.95, 0, 180, 20), hc, { w: 0.055 }); k.shape(G.rrect(H[0] + r * 0.3, H[1] + 0.04, r * 1.05, 0.15, 0.07), hc, { w: 0.05, flat: true }); break;
    case 'peaked': // generic peaked service cap
      k.shape([...G.arc(H[0], H[1] + r * 0.52, r * 1.04, r * 0.55, 0, 180, 20)], hc, { w: 0.055 });
      k.shape(G.rect(H[0] - r * 1.0, H[1] + r * 0.44, r * 2.0, r * 0.17), shade(hc, 0.25), { w: 0.045, flat: true });
      k.shape([[H[0] + r * 0.15, H[1] + r * 0.46], [H[0] + r * 1.18, H[1] + r * 0.4], [H[0] + r * 1.12, H[1] + r * 0.3], [H[0] + r * 0.15, H[1] + r * 0.36]], '#1f1a1a', { w: 0.04, flat: true });
      break;
    case 'safari': k.shape(G.ellipse(H[0], H[1] + r * 0.45, r * 1.45, r * 0.18, 28), shade(hc, 0.1), { w: 0.05 }); k.shape(G.arc(H[0], H[1] + r * 0.5, r * 0.95, r * 0.75, 0, 180, 20), hc, { w: 0.05 }); k.fill(G.rect(H[0] - r * 0.93, H[1] + r * 0.5, r * 1.86, 0.12), '#5a3a22'); break;
    case 'beanie': k.shape([...G.arc(H[0], H[1] + r * 0.3, r * 1.04, r * 0.85, 0, 180, 20)], hc, { w: 0.05 }); k.shape(G.rrect(H[0] - r * 1.06, H[1] + r * 0.15, r * 2.12, 0.28, 0.1), shade(hc, 0.2), { w: 0.045, flat: true }); break;
    case 'tophat': k.shape(G.ellipse(H[0], H[1] + r * 0.62, r * 1.2, r * 0.16, 24), '#222', { w: 0.045, flat: true }); k.shape(G.rect(H[0] - r * 0.72, H[1] + r * 0.62, r * 1.44, r * 1.1), '#262229', { w: 0.05 }); k.fill(G.rect(H[0] - r * 0.72, H[1] + r * 0.72, r * 1.44, 0.14), '#8a2f3a'); break;
    case 'chef': k.shape(G.rect(H[0] - r * 0.75, H[1] + r * 0.55, r * 1.5, r * 0.45), '#fff', { w: 0.045 }); k.shape(G.cloud(H[0], H[1] + r * 1.3, r * 2.0, r * 1.0, 5), '#fff', { w: 0.05 }); break;
    case 'crown': k.shape([[H[0] - r * 0.7, H[1] + r * 0.6], [H[0] - r * 0.75, H[1] + r * 1.25], [H[0] - r * 0.35, H[1] + r * 0.95], [H[0], H[1] + r * 1.35], [H[0] + r * 0.35, H[1] + r * 0.95], [H[0] + r * 0.75, H[1] + r * 1.25], [H[0] + r * 0.7, H[1] + r * 0.6]], hc, { w: 0.05 }); break;
    case 'helmet': k.shape([...G.arc(H[0], H[1] + 0.05, r * 1.08, r * 1.08, -10, 190, 24)], hc, { w: 0.055 }); k.fill(G.rect(H[0] - r * 0.2, H[1] - r * 0.4, r * 0.18, r * 1.4), shade(hc, 0.3)); break;
    case 'bald': k.fill(G.ellipse(H[0] - r * 0.35, H[1] + r * 0.55, r * 0.22, r * 0.1, 12, 0.5), 'rgba(255,255,255,0.45)'); break;
  }

  // ---- face (shifted right = facing right)
  const fx = H[0] + 0.16, ey = H[1] + 0.05, ex = 0.22;
  const e = st.expr || 'neutral';
  for (const s of [-1, 1]) {
    const x = fx + s * ex;
    if (st.blink || e === 'smug') k.line([[x - 0.07, ey], [x + 0.07, ey]], { w: 0.05 });
    else if (e === 'happy') k.line(G.arc(x, ey - 0.04, 0.08, 0.08, 20, 160, 10), { w: 0.055 });
    else if (e === 'surprised') { k.shape(G.ellipse(x, ey + 0.02, 0.1, 0.13, 20), '#fff', { w: 0.04, flat: true }); k.fill(G.ellipse(x + 0.02 + (st.look || 0) * 0.6, ey + 0.02, 0.045, 0.065, 14), '#1d1720'); }
    else k.fill(G.ellipse(x + (st.look || 0), ey, 0.055, 0.085, 16), '#1d1720');
    const by = ey + 0.2;
    // brows: angry = inner ends pulled down; sad/worried = inner ends raised
    if (e === 'angry') k.line([[x - s * 0.13, by - 0.07], [x + s * 0.1, by + 0.07]], { w: 0.075 });
    else if (e === 'sad' || e === 'worried') k.line([[x - s * 0.11, by + 0.05], [x + s * 0.09, by - 0.05]], { w: 0.055 });
    else if (e === 'surprised') k.line(G.arc(x, by + 0.05, 0.1, 0.05, 30, 150, 8), { w: 0.05 });
    else if (e !== 'happy') k.line([[x - 0.09, by], [x + 0.09, by + (e === 'smug' && s > 0 ? 0.06 : 0.01)]], { w: 0.05 });
  }
  if (P.accessory === 'glasses') { for (const s of [-1, 1]) k.line(G.circle(fx + s * ex, ey, 0.15, 20), { closed: true, w: 0.035 }); k.line([[fx - 0.07, ey], [fx + 0.07, ey]], { w: 0.03 }); }
  k.line(G.arc(fx + 0.06, H[1] - 0.12, 0.07, 0.06, -80, 100, 8), { w: 0.035 }); // nose
  const mx = fx + 0.04, my = H[1] - 0.33, m = st.mouth || 0;
  if (P.mustache) k.shape([[mx - 0.2, my + 0.08], [mx - 0.05, my + 0.15], [mx, my + 0.11], [mx + 0.05, my + 0.15], [mx + 0.2, my + 0.08], [mx, my + 0.05]], P.hair === 'bald' ? '#6b4a32' : shade(P.hairColor, 0.15), { w: 0.03, flat: true });
  if (P.beard) k.shape([...G.arc(H[0] + 0.05, H[1] - 0.05, r * 0.9, r * 0.85, 200, 340, 16), [H[0] + 0.35, H[1] - 0.35], [H[0] - 0.25, H[1] - 0.35]], P.hairColor, { w: 0.045, flat: true });
  if (m > 0.05) {
    k.shape(G.ellipse(mx, my - 0.03, 0.11 + m * 0.03, 0.03 + m * 0.1, 18), '#5b1f22', { w: 0.04, flat: true });
    if (m > 0.5) k.fill(G.ellipse(mx, my - 0.03 - m * 0.05, 0.06, 0.03, 10), '#d0605f');
  } else if (e === 'happy' || e === 'smug') k.line(G.arc(mx, my + 0.07, 0.15, 0.11, 205, 335, 12), { w: 0.045 });
  else if (e === 'sad') k.line(G.arc(mx, my - 0.1, 0.12, 0.07, 30, 150, 10), { w: 0.045 });
  else if (e === 'surprised') k.shape(G.ellipse(mx, my - 0.02, 0.06, 0.08, 14), '#5b1f22', { w: 0.04, flat: true });
  else if (e === 'worried') k.line([[mx - 0.11, my], [mx - 0.04, my + 0.03], [mx + 0.04, my - 0.02], [mx + 0.11, my + 0.01]], { w: 0.04 });
  else if (e === 'angry') { k.shape(G.rrect(mx - 0.13, my - 0.1, 0.26, 0.11, 0.04), '#fff', { w: 0.04, flat: true }); k.line([[mx - 0.12, my - 0.045], [mx + 0.12, my - 0.045]], { w: 0.025 }); }
  else if (!P.mustache) k.line([[mx - 0.07, my], [mx + 0.07, my - 0.01]], { w: 0.045 });
  if (st.sweat) k.shape([[H[0] + r * 0.95, H[1] + 0.35], [H[0] + r * 0.88, H[1] + 0.18], [H[0] + r * 1.02, H[1] + 0.18]], '#bfe3f2', { w: 0.03 });

  if (P.helmet === 'bubble') { // space helmet: glass bubble around the head
    k.fill(G.circle(H[0], H[1] + 0.05, r * 1.3, 48), 'rgba(170,215,255,0.25)');
    k.line(G.circle(H[0], H[1] + 0.05, r * 1.3, 48), { closed: true, w: 0.075 });
    k.line(G.arc(H[0] - r * 0.2, H[1] + 0.15, r * 0.95, r * 0.95, 115, 160, 8), { w: 0.07, color: 'rgba(255,255,255,0.9)' });
    k.shape(G.rrect(H[0] - r * 0.95, H[1] - r * 1.28, r * 1.9, 0.26, 0.1), '#d9d9d9', { w: 0.05, flat: true });
  }
  // ---- arms (thin, in front)
  const swingArm = st.moving ? Math.sin(phase * Math.PI * 2) * (st.running ? 0.4 : 0.25) : 0;
  for (const side of [-1, 1]) {
    const S = [side * bw * 0.98 + lean, top - 0.12];
    let T = handTargetFor(st.pose, side, S, t, H, B.arm / 0.5);
    if (st.prevPose && st.blend < 1) { const T0 = handTargetFor(st.prevPose, side, S, t, H, B.arm / 0.5), b = smooth(st.blend); T = [lerp(T0[0], T[0], b), lerp(T0[1], T[1], b)]; }
    if (st.moving && !['wave', 'point', 'cheer', 'hold', 'pointup'].includes(st.pose)) T = [T[0] + swingArm * side, T[1]];
    const { E, H: hand } = ik(S, T, B.arm, B.arm, side);
    k.line([S, E, hand], { w: 0.075, color: shade(P.shirt, 0.45) });
    k.shape(G.circle(hand[0], hand[1], 0.085, 14), P.skin, { w: 0.035, flat: true });
  }
}
