// ink.js — palette, maths helpers and the hand-inked drawing primitives.
// Every drawing API works in "units" with y pointing UP, measured from an origin
// (ox, oy) in canvas pixels. 1 unit = `u` pixels. At z = 0 the visible frame is
// 10 units tall, so a character (~4.6 units) fills roughly half the height.

export const PAL = {
  paper: '#f2e8d5', paper2: '#ebdfc6', white: '#fbf7ee', ink: '#1e1b18',
  red: '#d4553f', orange: '#e57f3a', mustard: '#e2aa3c', yellow: '#f0cf5a',
  green: '#6e9a57', lime: '#a9c46c', teal: '#3d8087', sky: '#a9cbd6',
  blue: '#3b5b8c', navy: '#26354f', pink: '#eba7a1', purple: '#7b5e8f',
  brown: '#8a5a3b', tan: '#c9a27a', grey: '#9a948a', dark: '#3a3632',
  skin1: '#f4cfab', skin2: '#dca577', skin3: '#ad7449', skin4: '#6f4730',
};
export const col = (c) => (c && PAL[c]) || c || PAL.ink;
export const FONTS = {
  ink: '"Ink Free","Segoe Print","Comic Sans MS","Chalkboard SE","Comic Neue",cursive',
  cartoon: '"Fredoka","Arial Rounded MT Bold","Segoe UI Black","Arial Black","Helvetica Rounded","Nunito",sans-serif',
};
export let FONT = FONTS.ink;
export function setFont(f) { FONT = FONTS[f] || f; }

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const EASE = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  elastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin(((t * 10 - 0.75) * 2 * Math.PI) / 3) + 1),
  bounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  step: (t) => (t < 1 ? 0 : 1),
};

// Keyframes: [{t, x, y, ..., ease}] -> interpolated numeric props at time t.
export function sampleKeys(keys, t, base = {}) {
  const out = { ...base };
  if (!keys || !keys.length) return out;
  const props = new Set();
  for (const k of keys) for (const p of Object.keys(k)) if (p !== 't' && p !== 'ease' && typeof k[p] === 'number') props.add(p);
  for (const p of props) {
    const ks = keys.filter((k) => typeof k[p] === 'number').sort((a, b) => a.t - b.t);
    if (t <= ks[0].t) { out[p] = ks[0][p]; continue; }
    if (t >= ks[ks.length - 1].t) { out[p] = ks[ks.length - 1][p]; continue; }
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i], b = ks[i + 1];
      if (t >= a.t && t <= b.t) {
        const e = EASE[b.ease || 'inOut'] || EASE.inOut;
        const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
        out[p] = lerp(a[p], b[p], e(u));
        break;
      }
    }
  }
  return out;
}

// ---------- shape generators (units, y-up) ----------
export const G = {
  ellipse(cx, cy, rx, ry, n = 32, rot = 0) {
    const out = [], cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      out.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
    }
    return out;
  },
  circle(cx, cy, r, n = 28) { return G.ellipse(cx, cy, r, r, n); },
  rect(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; },
  crect(cx, cy, w, h) { return G.rect(cx - w / 2, cy - h / 2, w, h); },
  rrect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    const out = [], cs = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
    for (const [cx, cy, a0] of cs) for (let i = 0; i <= 6; i++) {
      const a = ((a0 + i * 15) * Math.PI) / 180; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return out;
  },
  arc(cx, cy, rx, ry, a0, a1, n = 14) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return out;
  },
  blob(cx, cy, rx, ry, seed = 1, amt = 0.12, n = 11) {
    const r = mulberry(seed), k = [];
    for (let i = 0; i < n; i++) k.push(1 + (r() * 2 - 1) * amt);
    const out = [], N = n * 4;
    for (let i = 0; i < N; i++) {
      const f = i / 4, i0 = Math.floor(f) % n, i1 = (i0 + 1) % n, t = f - Math.floor(f);
      const m = lerp(k[i0], k[i1], t * t * (3 - 2 * t)), a = (i / N) * Math.PI * 2;
      out.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
    }
    return out;
  },
  cloud(cx, cy, w, h, lobes = 7) {
    const out = [], N = 64;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, s = Math.sin(a);
      const bump = s > -0.2 ? 0.86 + 0.2 * Math.abs(Math.sin(a * lobes * 0.5)) : 0.96;
      out.push([cx + Math.cos(a) * (w / 2) * bump, cy + s * (h / 2) * (s < 0 ? 0.55 : bump)]);
    }
    return out;
  },
  star(cx, cy, R, r, n = 5, rot = 90) {
    const out = [];
    for (let i = 0; i < n * 2; i++) {
      const a = ((rot + (i * 180) / n) * Math.PI) / 180, rr = i % 2 ? r : R;
      out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return out;
  },
  heart(cx, cy, s) {
    const out = [];
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      out.push([cx + (s * 16 * Math.pow(Math.sin(t), 3)) / 17, cy + (s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 17]);
    }
    return out;
  },
};

// ---------- the inker ----------
// Darken (amt > 0) or lighten (amt < 0) a colour. Non-hex colours fall back to a translucent shadow.
export function shade(color, amt = 0.2) {
  let c = col(color);
  if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + c.slice(1).split('').map((x) => x + x).join('');
  if (!/^#[0-9a-f]{6}$/i.test(c)) return amt > 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.3)';
  const n = parseInt(c.slice(1), 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const out = ch.map((v) => Math.round(amt > 0 ? v * (1 - amt) : v + (255 - v) * -amt));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
}

export class Ink {
  // clean = true: crisp, even-width cartoon outlines with cel shading (style "cartoon").
  // clean = false: wobbly brush ink, off-register fills and hatching (style "ink").
  constructor(ctx, { u, ox, oy, seed = 1, wobble = 1, ink, clean = false, light = 1 }) {
    this.c = ctx; this.u = u; this.ox = ox; this.oy = oy;
    this.r = mulberry(seed); this.wob = wobble; this.inkC = ink || PAL.ink; this.clean = clean;
    this.light = light; // +1: light from the upper-left (shadow bottom-right); -1: mirrored
  }
  n(a) { return (this.r() * 2 - 1) * a; }
  px([x, y]) { return [this.ox + x * this.u, this.oy - y * this.u]; }

  // smooth path through pixel points (quadratic through midpoints when the shape is curvy)
  path(P, closed) {
    const c = this.c; c.beginPath();
    if (closed && P.length >= 8) {
      const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const s = m(P[P.length - 1], P[0]); c.moveTo(s[0], s[1]);
      for (let i = 0; i < P.length; i++) { const e = m(P[i], P[(i + 1) % P.length]); c.quadraticCurveTo(P[i][0], P[i][1], e[0], e[1]); }
      c.closePath(); return;
    }
    P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (closed) c.closePath();
  }

  // Subdivide and jitter a path so it looks hand drawn. Returns pixel points.
  rough(pts, closed, amp = 0.02) {
    if (this.clean) return pts.map((p) => this.px(p));
    const P = pts.map((p) => this.px(p));
    if (closed) P.push(P[0]);
    const seg = 0.16 * this.u, out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / seg));
      for (let k = 0; k < n; k++) { const t = k / n; out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); }
    }
    if (!closed) out.push(P[P.length - 1]);
    const a = amp * this.u * this.wob;
    let ox = 0, oy = 0;
    return out.map(([x, y]) => { ox = ox * 0.7 + this.n(a); oy = oy * 0.7 + this.n(a); return [x + ox, y + oy]; });
  }

  // Brush line with pressure variation and tapered ends.
  line(pts, o = {}) {
    const { w = 0.06, closed = false, color, amp = 0.02, taper = true } = o;
    if (this.clean) {
      const c = this.c; this.path(pts.map((q) => this.px(q)), closed);
      c.lineWidth = w * this.u * 1.05; c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = color ? col(color) : this.inkC; c.stroke(); return;
    }
    const c = this.c, p = this.rough(pts, closed, amp);
    if (p.length < 2) return;
    if (closed) p.push(p[0]);
    const W = w * this.u, L = [], R = [];
    let k = 1;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      k = clamp(k * 0.75 + (0.7 + this.r() * 0.7) * 0.25, 0.65, 1.3);
      let hw = (W * k) / 2;
      if (!closed && taper) { const e = Math.min(i, p.length - 1 - i); if (e < 3) hw *= 0.45 + e * 0.18; }
      L.push([p[i][0] - dy * hw, p[i][1] + dx * hw]);
      R.push([p[i][0] + dy * hw, p[i][1] - dx * hw]);
    }
    c.fillStyle = color ? col(color) : this.inkC;
    c.beginPath();
    L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    c.closePath(); c.fill();
  }

  // Flat colour, slightly off-register from the ink line (printed look).
  fill(pts, color, o = {}) {
    const { mis = 1, amp = 0.012, alpha = 1 } = o;
    if (this.clean) {
      const c = this.c; c.save(); c.globalAlpha *= alpha; c.fillStyle = col(color);
      this.path(pts.map((q) => this.px(q)), true); c.fill(); c.restore(); return;
    }
    const c = this.c, p = this.rough(pts, true, amp);
    const dx = (0.022 + this.n(0.008)) * this.u * mis, dy = (0.018 + this.n(0.008)) * this.u * mis;
    c.save(); c.globalAlpha *= alpha; c.fillStyle = col(color); c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
    c.closePath(); c.fill(); c.restore();
  }

  // Cel shading: a darker crescent on the side away from the light, plus a soft highlight.
  cel(pts, color, o = {}) {
    const c = this.c, P = pts.map((q) => this.px(q));
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
    const size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const d = size * (o.depth ?? 0.12), L = this.light;
    c.save(); this.path(P, true); c.clip();
    c.fillStyle = shade(color, o.dark ?? 0.2); c.fillRect(Math.min(...xs) - 5, Math.min(...ys) - 5, Math.max(...xs) - Math.min(...xs) + 10, Math.max(...ys) - Math.min(...ys) + 10);
    c.translate(-d * L, -d * 0.8); c.fillStyle = col(color); this.path(P, true); c.fill();
    if (o.highlight !== false && size > 0.35 * this.u) {
      c.translate(-d * 0.6 * L, -d * 0.5); c.globalAlpha = 0.22; c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse((Math.min(...xs) + Math.max(...xs)) / 2 - size * 0.18 * L, Math.min(...ys) + size * 0.3, size * 0.16, size * 0.1, -0.5 * L, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  shape(pts, fill, o = {}) {
    if (this.clean) {
      if (fill) { if (o.flat || fill === 'ink' || pts.length < 3) this.fill(pts, fill, o); else this.cel(pts, fill, o); }
      if (o.stroke !== false) this.line(pts, { closed: true, w: (o.w ?? 0.06) * 1.1, color: typeof o.stroke === 'string' ? o.stroke : undefined });
      return;
    }
    if (fill) this.fill(pts, fill, o);
    if (o.hatch) this.hatch(pts, o.hatch === true ? {} : o.hatch);
    if (o.stroke !== false) this.line(pts, { closed: true, w: o.w ?? 0.06, color: typeof o.stroke === 'string' ? o.stroke : undefined });
  }

  clipTo(pts) {
    const c = this.c; c.beginPath();
    pts.map((p) => this.px(p)).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath(); c.clip();
  }

  hatch(pts, o = {}) {
    const { angle = -40, gap = 0.13, w = 0.022, color, region } = o;
    if (this.clean) { // shadow band instead of hatching
      const c = this.c; c.save(); this.clipTo(pts); if (region) this.clipTo(region);
      c.fillStyle = 'rgba(20,10,30,0.16)'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); return;
    }
    const c = this.c; c.save(); this.clipTo(pts); if (region) this.clipTo(region);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + 0.2;
    const a = (angle * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a);
    for (let s = -R; s <= R; s += gap) {
      const px = cx - uy * s, py = cy + ux * s;
      this.line([[px - ux * R, py - uy * R], [px + ux * R, py + uy * R]], { w, color, amp: 0.01, taper: false });
    }
    c.restore();
  }

  dot(x, y, r, color) {
    const [px, py] = this.px([x + this.n(0.004), y + this.n(0.004)]);
    this.c.fillStyle = color ? col(color) : this.inkC;
    this.c.beginPath(); this.c.arc(px, py, r * this.u, 0, Math.PI * 2); this.c.fill();
  }

  text(str, x, y, o = {}) {
    const { size = 0.6, color, align = 'center', weight = 'bold', font = FONT, rot = 0, stroke } = o;
    const c = this.c, [px, py] = this.px([x, y]);
    c.save(); c.translate(px, py); if (rot) c.rotate((-rot * Math.PI) / 180);
    c.font = `${weight} ${size * this.u}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    if (stroke) { c.lineJoin = 'round'; c.lineWidth = stroke * this.u; c.strokeStyle = this.inkC; c.strokeText(str, 0, 0); }
    c.fillStyle = color ? col(color) : this.inkC; c.fillText(str, 0, 0);
    c.restore();
  }
}

export function measure(str, size, weight = 'bold', font = FONT) {
  const c = measure.ctx || (measure.ctx = document.createElement('canvas').getContext('2d'));
  c.font = `${weight} ${size * 100}px ${font}`;
  return c.measureText(str).width / 100;
}

export function wrapText(str, size, maxW) {
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const tryL = line ? line + ' ' + word : word;
      if (line && measure(tryL, size) > maxW) { out.push(line); line = word; } else line = tryL;
    }
    out.push(line);
  }
  return out;
}
