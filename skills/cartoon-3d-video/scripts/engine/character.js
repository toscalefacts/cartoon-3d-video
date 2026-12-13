// character.js — original flat ink-on-paper cartoon characters, drawn per frame.
// Origin: bottom-centre (feet). Default facing: right (the mesh is mirrored for "left").
import { G, clamp, lerp, smooth } from './ink.js';

export const CHAR_SIZE = { w: 3.8, h: 4.9 };

const BODIES = {
  bean:  { bw: 0.74, bh: 1.12, cy: 1.62, hr: 0.62, arm: 0.5 },
  tall:  { bw: 0.6,  bh: 1.32, cy: 1.95, hr: 0.58, arm: 0.56 },
  round: { bw: 0.95, bh: 1.05, cy: 1.55, hr: 0.6,  arm: 0.48 },
  small: { bw: 0.62, bh: 0.86, cy: 1.28, hr: 0.62, arm: 0.42 },
};

// Original cast. Any field can be overridden per layer with "look": {...}.
export const CHAR_PRESETS = {
  leo:    { body: 'bean',  shirt: 'mustard', pants: 'navy',  skin: 'skin1', hair: 'tuft',  hairColor: 'ink' },
  mara:   { body: 'bean',  shirt: 'teal',    pants: 'brown', skin: 'skin2', hair: 'bun',   hairColor: 'brown' },
  nora:   { body: 'tall',  shirt: 'red',     pants: 'ink',   skin: 'skin3', hair: 'long',  hairColor: 'ink' },
  boss:   { body: 'round', shirt: 'navy',    pants: 'navy',  skin: 'skin1', hair: 'bald',  accessory: 'tie', accColor: 'red' },
  kid:    { body: 'small', shirt: 'red',     pants: 'blue',  skin: 'skin3', hair: 'spiky', hairColor: 'ink' },
  abuela: { body: 'bean',  shirt: 'purple',  pants: 'grey',  skin: 'skin1', hair: 'bun',   hairColor: 'grey', accessory: 'glasses' },
  sam:    { body: 'tall',  shirt: 'green',   pants: 'grey',  skin: 'skin4', hair: 'cap',   hairColor: 'red' },
  profe:  { body: 'round', shirt: 'white',   pants: 'brown', skin: 'skin2', hair: 'curly', hairColor: 'grey', accessory: 'glasses' },
  zoe:    { body: 'small', shirt: 'pink',    pants: 'teal',  skin: 'skin2', hair: 'long',  hairColor: 'orange' },
  dani:   { body: 'bean',  shirt: 'blue',    pants: 'tan',   skin: 'skin4', hair: 'curly', hairColor: 'ink', accessory: 'scarf', accColor: 'mustard' },
};

// Hand targets relative to the shoulder (right hand; left is mirrored).
// A function receives the time (s) for small loops.
const POSES = {
  idle:    { r: [0.25, -0.92], l: [0.25, -0.92] },
  wave:    { r: (t) => [0.42 + Math.sin(t * 15) * 0.17, 0.86], l: [0.25, -0.92] },
  point:   { r: [1.05, 0.12], l: [0.22, -0.9] },
  pointup: { r: [0.35, 1.0], l: [0.22, -0.9] },
  cheer:   { r: (t) => [0.36, 0.95 + Math.sin(t * 12) * 0.06], l: (t) => [0.36, 0.95 + Math.cos(t * 12) * 0.06] },
  think:   { r: 'chin', l: [0.25, -0.92] },
  facepalm:{ r: 'face', l: [0.25, -0.92] },
  shrug:   { r: [0.58, 0.22], l: [0.58, 0.22] },
  hips:    { r: [0.12, -0.52], l: [0.12, -0.52] },
  present: { r: [0.8, -0.22], l: [0.25, -0.92] },
  explain: { r: (t) => [0.62 + Math.sin(t * 5) * 0.08, -0.3 + Math.sin(t * 7) * 0.1], l: (t) => [0.45, -0.5 + Math.cos(t * 6) * 0.08] },
  hold:    { r: [0.62, -0.38], l: [0.62, -0.38] },
  sad:     { r: [0.02, -0.96], l: [0.02, -0.96] },
  scared:  { r: [0.15, 0.25], l: [0.15, 0.25] },
  walk:    { r: [0.25, -0.92], l: [0.25, -0.92] },
  run:     { r: [0.25, -0.6], l: [0.25, -0.6] },
};
export const POSE_NAMES = Object.keys(POSES);
export const EXPRESSIONS = ['neutral', 'happy', 'sad', 'surprised', 'angry', 'worried', 'smug'];

// shared with cartoon.js: hand target for a pose, offsets scaled for longer arms
export function handTargetFor(pose, side, S, t, head, scale = 1) {
  const p = (POSES[pose] || POSES.idle)[side > 0 ? 'r' : 'l'];
  if (p === 'chin') return [head[0] + 0.42, head[1] - 0.72];
  if (p === 'face') return [head[0] + 0.25, head[1] + 0.0];
  const off = typeof p === 'function' ? p(t) : p;
  return [S[0] + side * off[0] * scale, S[1] + off[1] * scale];
}

export function ik(S, T, a, b, side) {
  let dx = T[0] - S[0], dy = T[1] - S[1], d = Math.hypot(dx, dy);
  if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
  const dm = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, d));
  const ux = dx / d, uy = dy / d, H = [S[0] + ux * dm, S[1] + uy * dm];
  const A = Math.acos(clamp((a * a + dm * dm - b * b) / (2 * a * dm), -1, 1)), base = Math.atan2(uy, ux);
  const e1 = [S[0] + Math.cos(base + A) * a, S[1] + Math.sin(base + A) * a];
  const e2 = [S[0] + Math.cos(base - A) * a, S[1] + Math.sin(base - A) * a];
  const sc = (e) => e[0] * side - e[1] * 0.3;
  return { E: sc(e1) >= sc(e2) ? e1 : e2, H };
}

function handTarget(pose, sideKey, side, S, t, head) {
  const p = (POSES[pose] || POSES.idle)[sideKey];
  if (p === 'chin') return [head[0] + 0.34, head[1] - 0.6];
  if (p === 'face') return [head[0] + 0.18, head[1] + 0.02];
  const off = typeof p === 'function' ? p(t) : p;
  return [S[0] + side * off[0], S[1] + off[1]];
}

// st: { t, pose, prevPose, blend, expr, mouth (0..1), walkPhase, moving, running, blink }
export function drawCharacter(k, def, st) {
  const P = { ...(CHAR_PRESETS[def.preset] || CHAR_PRESETS.leo), ...(def.look || {}) };
  const B = BODIES[P.body] || BODIES.bean;
  const t = st.t;
  const phase = st.walkPhase || 0;
  const bob = st.moving ? Math.abs(Math.sin(phase * Math.PI * 2)) * (st.running ? 0.14 : 0.07) : 0;
  const breath = st.moving ? 0 : Math.sin(t * Math.PI * 2 * 0.33) * 0.018;
  const bounce = st.expr === 'happy' && st.pose === 'cheer' ? Math.abs(Math.sin(t * 6)) * 0.12 : 0;
  const cy = B.cy + bob + bounce, bw = B.bw, bh = B.bh * (1 + breath);

  // ---- legs (behind the body)
  const hipY = cy - bh * 0.78;
  const legLen = hipY - 0.1;
  for (const side of [-1, 1]) {
    const hip = [side * bw * 0.36, hipY];
    const ph = phase * Math.PI * 2 + (side > 0 ? 0 : Math.PI);
    const swing = st.moving ? Math.sin(ph) * (st.running ? 0.6 : 0.42) : 0;
    const lift = st.moving ? Math.max(0, Math.cos(ph)) * (st.running ? 0.25 : 0.12) : 0;
    const foot = [hip[0] + Math.sin(swing) * legLen, 0.1 + lift + bounce];
    k.line([hip, foot], { w: 0.1 });
    k.shape(G.ellipse(foot[0] + 0.1, foot[1], 0.17, 0.09, 16), 'ink', { stroke: false, mis: 0 });
  }

  // ---- body
  const body = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, s = Math.sin(a);
    body.push([Math.cos(a) * bw * (1 - 0.08 * s), cy + s * bh]);
  }
  if (P.hair === 'long') {
    const H = [0.06, cy + bh + B.hr * 0.72];
    k.shape(G.rrect(H[0] - B.hr * 1.08, H[1] - B.hr * 1.25, B.hr * 2.16, B.hr * 1.9, 0.4), P.hairColor || 'ink', { w: 0.05 });
  }
  k.fill(body, P.shirt);
  k.c.save(); k.clipTo(body);
  k.fill(G.rect(-bw * 1.3, 0, bw * 2.6, cy - bh * 0.4), P.pants || 'navy', { mis: 0.5 });
  k.c.restore();
  k.hatch(body, { region: G.rect(bw * 0.38, cy - bh * 1.2, bw, bh * 2.4), gap: 0.12, angle: -55, w: 0.018 });
  if (P.accessory === 'tie') {
    const top = cy + bh * 0.82;
    k.shape([[0.04, top], [0.2, top - 0.12], [0.14, top - 0.9], [0.06, top - 1.05], [-0.04, top - 0.9], [-0.06, top - 0.12]], P.accColor || 'red', { w: 0.04 });
  }
  if (P.accessory === 'scarf') {
    k.shape(G.rrect(-bw * 0.72, cy + bh * 0.62, bw * 1.44, 0.32, 0.15), P.accColor || 'mustard', { w: 0.045 });
    k.shape(G.rrect(bw * 0.2, cy + bh * 0.05, 0.26, 0.65, 0.1), P.accColor || 'mustard', { w: 0.045 });
  }
  k.line(body, { closed: true, w: 0.065 });

  // ---- head
  const nod = st.mouth > 0.05 ? Math.sin(t * 9) * 0.025 : 0;
  const H = [0.06, cy + bh + B.hr * 0.72 + nod];
  const r = B.hr;
  const head = G.circle(H[0], H[1], r, 30);
  if (P.hair === 'bun') k.shape(G.circle(H[0] - 0.05, H[1] + r * 1.05, r * 0.38), P.hairColor || 'brown', { w: 0.05 });
  if (P.hair === 'curly') for (let i = 0; i < 7; i++) {
    const a = ((20 + i * 23) * Math.PI) / 180;
    k.shape(G.circle(H[0] + Math.cos(a) * r * 0.92, H[1] + Math.sin(a) * r * 0.92, r * 0.3, 14), P.hairColor || 'ink', { w: 0.04 });
  }
  k.shape(head, P.skin || 'skin1', { w: 0.065 });
  // ear (on the far side, suggests a 3/4 view)
  k.shape(G.ellipse(H[0] - r * 0.86, H[1] - 0.02, 0.1, 0.15, 12), P.skin || 'skin1', { w: 0.045 });

  if (P.hair === 'tuft') {
    k.line([[H[0] - 0.12, H[1] + r * 0.95], [H[0] - 0.05, H[1] + r * 1.32], [H[0] + 0.08, H[1] + r * 1.05]], { w: 0.07 });
    k.line([[H[0] + 0.05, H[1] + r * 0.98], [H[0] + 0.22, H[1] + r * 1.28]], { w: 0.06 });
  } else if (P.hair === 'spiky') {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const a = ((10 + i * 16) * Math.PI) / 180, rr = i % 2 ? r * 1.32 : r * 1.02;
      pts.push([H[0] + Math.cos(a) * rr, H[1] + Math.sin(a) * rr]);
    }
    pts.push([H[0] - r * 0.9, H[1] + r * 0.25], [H[0] + r * 0.9, H[1] + r * 0.25]);
    k.shape(pts, P.hairColor || 'ink', { w: 0.05 });
  } else if (P.hair === 'bun' || P.hair === 'long') {
    k.shape([...G.arc(H[0], H[1] + 0.02, r * 1.04, r * 1.04, 5, 175, 16), [H[0] - r * 0.6, H[1] + r * 0.45], [H[0] + r * 0.2, H[1] + r * 0.62], [H[0] + r * 0.85, H[1] + r * 0.38]], P.hairColor || 'ink', { w: 0.05 });
  } else if (P.hair === 'cap') {
    k.shape([...G.arc(H[0], H[1] + 0.08, r * 1.02, r * 0.98, 0, 180, 16)], P.hairColor || 'red', { w: 0.055 });
    k.shape(G.rrect(H[0] + r * 0.4, H[1] + 0.02, r * 1.05, 0.16, 0.07), P.hairColor || 'red', { w: 0.05 });
  } else if (P.hair === 'bald') {
    k.line(G.arc(H[0] - 0.1, H[1] + 0.05, r * 0.7, r * 0.7, 110, 150, 6), { w: 0.03, color: 'white' });
  }

  // ---- face (shifted right = facing right)
  const fx = H[0] + 0.13, fy = H[1];
  const ex = 0.21, ey = fy + 0.06, er = 0.068;
  const e = st.expr || 'neutral';
  for (const s of [-1, 1]) {
    const x = fx + s * ex;
    if (st.blink || e === 'smug') k.line([[x - 0.08, ey], [x + 0.08, ey]], { w: 0.045 });
    else if (e === 'surprised') { k.shape(G.circle(x, ey + 0.02, er * 1.6, 14), 'white', { w: 0.04, mis: 0 }); k.dot(x, ey + 0.02, er * 0.75); }
    else if (e === 'happy') k.line(G.arc(x, ey - 0.03, 0.085, 0.08, 20, 160, 8), { w: 0.045 });
    else k.dot(x, ey, er);
    // brows
    const by = ey + 0.2;
    if (e === 'angry') k.line([[x - s * 0.1, by + 0.05], [x + s * 0.08, by - 0.05]], { w: 0.05 });
    else if (e === 'sad' || e === 'worried') k.line([[x - s * 0.1, by - 0.04], [x + s * 0.08, by + 0.05]], { w: 0.045 });
    else if (e === 'surprised') k.line(G.arc(x, by + 0.04, 0.1, 0.05, 30, 150, 6), { w: 0.045 });
    else if (e === 'smug') k.line([[x - 0.09, by], [x + 0.09, by + (s > 0 ? 0.06 : 0)]], { w: 0.045 });
  }
  if (P.accessory === 'glasses') {
    for (const s of [-1, 1]) k.line(G.circle(fx + s * ex, ey, 0.15, 16), { closed: true, w: 0.035 });
    k.line([[fx - ex + 0.15, ey], [fx + ex - 0.15, ey]], { w: 0.03 });
  }
  for (const s of [-1, 1]) k.fill(G.ellipse(fx + s * 0.36, fy - 0.16, 0.1, 0.06, 12), 'pink', { mis: 0, alpha: 0.75 });
  // mouth
  const mx = fx + 0.02, my = fy - 0.27, m = st.mouth || 0;
  if (m > 0.05) {
    k.shape(G.ellipse(mx, my - 0.02, 0.12 + m * 0.03, 0.035 + m * 0.11, 16), '#5a221c', { w: 0.04, mis: 0 });
  } else if (e === 'happy' || e === 'smug') k.line(G.arc(mx, my + 0.06, 0.16, 0.12, 200, 340, 10), { w: 0.045 });
  else if (e === 'sad') k.line(G.arc(mx, my - 0.1, 0.13, 0.08, 25, 155, 8), { w: 0.045 });
  else if (e === 'surprised') k.shape(G.ellipse(mx, my, 0.06, 0.08, 12), '#5a221c', { w: 0.04, mis: 0 });
  else if (e === 'worried') k.line([[mx - 0.12, my], [mx - 0.04, my + 0.03], [mx + 0.04, my - 0.02], [mx + 0.12, my + 0.01]], { w: 0.04 });
  else if (e === 'angry') k.line([[mx - 0.1, my - 0.02], [mx + 0.1, my - 0.02]], { w: 0.05 });
  else k.line([[mx - 0.08, my], [mx + 0.08, my - 0.01]], { w: 0.045 });

  // ---- arms (in front)
  const armA = B.arm, armB = B.arm * 1.02;
  const swingArm = st.moving ? Math.sin(phase * Math.PI * 2) * (st.running ? 0.45 : 0.3) : 0;
  for (const side of [-1, 1]) {
    const key = side > 0 ? 'r' : 'l';
    const S = [side * bw * 0.84, cy + bh * 0.42];
    let T = handTarget(st.pose, key, side, S, t, H);
    if (st.prevPose && st.blend < 1) {
      const T0 = handTarget(st.prevPose, key, side, S, t, H), b = smooth(st.blend);
      T = [lerp(T0[0], T[0], b), lerp(T0[1], T[1], b)];
    }
    if ((st.pose === 'walk' || st.pose === 'run' || st.moving) && !['wave', 'point', 'cheer', 'hold', 'pointup'].includes(st.pose)) T = [T[0] + swingArm * side, T[1]];
    const { E, H: hand } = ik(S, T, armA, armB, side);
    k.line([S, E, hand], { w: 0.085 });
    k.shape(G.circle(hand[0], hand[1], 0.115, 14), P.skin || 'skin1', { w: 0.045 });
  }
}
