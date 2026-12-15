// vehicles.js — cars with curved bodywork. The body is lofted from cross-sections along its length, and every lamp,
// grille, seam and window is a patch that follows that same surface, so nothing looks stuck on.
// Metres; front at +x, width along z. Types: sedan, hatch, suv, taxi (sedan with a roof sign), police-free by design.
import * as THREE from 'three';
import { M, sstep } from './nature.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
function curve(pts) { // monotone-ish smooth interpolation through [x, y] points
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (x) => { x = cl(x, pts[0][0], pts[n - 1][0]); let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h * m[i] + (-2 * b + 3 * a) * pts[i + 1][1] + (b - a) * h * m[i + 1]; };
}
const TYPES = {
  sedan: { top: [[-2.2, 0.92], [-2.15, 0.975], [-1.95, 1.0], [-1.3, 1.0], [0.9, 0.975], [1.5, 0.935], [1.9, 0.885], [2.1, 0.83], [2.2, 0.765]], gh: { belt: 0.945, roof: 1.45, f0: 1.12, f1: 0.28, r0: -1.72, r1: -0.92, w0: 0.80, w1: 0.60 }, b: 0.06, WB: [1.36, -1.34], WR: 0.335 },
  hatch: { top: [[-1.95, 0.93], [-1.9, 0.98], [-1.75, 1.0], [-1.0, 1.0], [0.85, 0.985], [1.45, 0.945], [1.8, 0.895], [2.0, 0.84], [2.08, 0.775]], gh: { belt: 0.95, roof: 1.49, f0: 1.08, f1: 0.30, r0: -1.90, r1: -1.45, w0: 0.80, w1: 0.62 }, b: 0.02, WB: [1.28, -1.24], WR: 0.33 },
  suv: { top: [[-2.15, 0.98], [-2.1, 1.1], [-1.9, 1.15], [-1.0, 1.15], [0.9, 1.14], [1.5, 1.11], [1.9, 1.06], [2.1, 0.99], [2.18, 0.91]], gh: { belt: 1.10, roof: 1.72, f0: 1.10, f1: 0.38, r0: -2.08, r1: -1.72, w0: 0.84, w1: 0.68 }, b: -0.06, WB: [1.36, -1.36], WR: 0.39, up: 0.1 },
};
TYPES.taxi = TYPES.sedan;

export function makeCar(d, env = { night: 0 }) {
  const T = TYPES[d.type] || TYPES.sedan, g = new THREE.Group(), col = new THREE.Color(d.color || '#2f9fb8');
  const XF = T.top[T.top.length - 1][0], XR = T.top[0][0], top = curve(T.top), up = T.up || 0, WR = T.WR, AR = WR + 0.075, W = 0.92;
  const mk = (o, P = THREE.MeshStandardMaterial) => new P(o);
  const body = mk({ color: col, roughness: 0.34, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 }, THREE.MeshPhysicalMaterial);
  const glass = mk({ color: '#0d151b', roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.9, transparent: true, opacity: 0.7, envMapIntensity: 1.7 }, THREE.MeshPhysicalMaterial);
  const black = mk({ color: '#101215', roughness: 0.35, clearcoat: 0.6, envMapIntensity: 0.8 }, THREE.MeshPhysicalMaterial), plastic = mk({ color: '#1d2023', roughness: 0.75 }), seam = mk({ color: '#07080a', roughness: 1, envMapIntensity: 0 }), rubber = mk({ color: '#1a1b1d', roughness: 0.94, envMapIntensity: 0.4 });
  const chrome = mk({ color: '#e6eaee', roughness: 0.2, metalness: 0.7, envMapIntensity: 1.2 }), alloy = mk({ color: '#b9bfc6', roughness: 0.3, metalness: 0.85, envMapIntensity: 1.2 }), seatM = mk({ color: '#4a423c', roughness: 0.9 });
  const lens = mk({ color: '#dfe9f2', roughness: 0.02, transparent: true, opacity: 0.28, clearcoat: 1, ior: 1.8, envMapIntensity: 1.6 }, THREE.MeshPhysicalMaterial);
  const led = mk({ color: '#ffffff', emissive: '#fff4d8', emissiveIntensity: d.lights ? 3.4 : 0.55, roughness: 0.2 }), red = mk({ color: '#a3161a', emissive: '#ff1c12', emissiveIntensity: d.braking ? 3.4 : 0.35, roughness: 0.1, clearcoat: 1 }, THREE.MeshPhysicalMaterial), orange = mk({ color: '#f08a1c', emissive: '#ff7a00', emissiveIntensity: 0.2, roughness: 0.2 });
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const buf = { }; const put = (mat, geo) => { const e = (buf[mat.uuid] ||= { mat, p: [], n: [] }); const q = geo.index ? geo.toNonIndexed() : geo; e.p.push(...q.attributes.position.array); e.n.push(...q.attributes.normal.array); };

  // --- surface functions
  const wrap = (x, y, z) => { // rounds the corners in plan and leans the nose and tail
    const a = sstep(0.7, 1, Math.abs(x) / (x > 0 ? XF : -XR)), s = Math.sign(x), zz = Math.abs(z) / W;
    const lean = x > 0 ? 0.07 * Math.pow(cl((y - up - 0.5) / 0.34, -1, 1), 2) : 0.04 * Math.pow(cl((y - up - 0.66) / 0.36, -1, 1), 2);
    return [x - s * a * (0.30 * Math.pow(zz, 3.0) + lean), y, z];
  };
  const halfW = (x, y) => { const k = Math.abs(x) / (x > 0 ? XF : -XR), yy = (y - up - 0.58) / 0.42, near = Math.min(...T.WB.map((c) => Math.abs(Math.hypot(x - c, y - WR) - AR)));
    return W * (1 - 0.09 * Math.pow(sstep(0.55, 1, k), 1.4)) * (1 - 0.075 * yy * yy) + 0.022 * Math.exp(-Math.pow(near / 0.06, 2)) + 0.010 * Math.exp(-Math.pow((y - up - 0.80) / 0.028, 2)) - 0.012 * Math.exp(-Math.pow((y - up - 0.42) / 0.07, 2)) * sstep(1, 0.8, Math.abs(x)); };
  const base = (x) => 0.21 + up + 0.06 * sstep(1.7, 2.2, Math.abs(x));
  const low = (x) => { let b = base(x); for (const c of T.WB) { const q = AR * AR - (x - c) ** 2; if (q > 1e-6) b = Math.max(b, WR + Math.sqrt(q)); } return b; };
  const NS = 14, NT = 14;
  const section = (x, k) => { // k: 0..NS up the side, NS..NS+NT over the shoulder to the centre line
    const b = low(x), h = top(x), ys = Math.max(b + 0.012, h - 0.12);
    if (k <= NS) { const y = b + (ys - b) * (k / NS); return [halfW(x, y), y]; }
    const a = ((k - NS) / NT) * Math.PI / 2, ws = halfW(x, ys), c = Math.pow(Math.cos(a), 0.62), s = Math.pow(Math.sin(a), 0.8), bon = x > 0.9 ? 0.016 * Math.exp(-Math.pow((ws * c - 0.5) / 0.09, 2)) * sstep(0.9, 1.3, x) * sstep(2.15, 1.8, x) : 0;
    return [a >= Math.PI / 2 - 1e-6 ? 0 : ws * c, ys + (h - ys) * s + bon];
  };
  // generic patch from a function (u, v) -> point, with analytic-ish normals pointing away from `inside`
  const patch = (fn, nu, nv, mat, inside = [0, 0.6, 0]) => {
    const P = [], N = [], at = (i, j) => fn(i / nu, j / nv), V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], e = 1e-3;
    const pts = [], nor = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = at(i, j); let du = V(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v)), dv = V(fn(u, Math.min(1, v + e)), fn(u, Math.max(0, v - e)));
      if (Math.hypot(...du) < 1e-7) du = V(fn(Math.min(1, u + e), Math.abs(v - 0.02)), fn(Math.max(0, u - e), Math.abs(v - 0.02))); if (Math.hypot(...dv) < 1e-7) dv = V(fn(Math.abs(u - 0.02), Math.min(1, v + e)), fn(Math.abs(u - 0.02), Math.max(0, v - e)));
      let n = X(du, dv); const l = Math.hypot(...n) || 1; n = n.map((q) => q / l); const o = V(p, typeof inside === 'function' ? inside(p) : inside); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map((q) => -q); pts.push(p); nor.push(n);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e2 = c + 1; for (const t of [[a, b, e2], [a, e2, c]]) { const f = X(V(pts[t[1]], pts[t[0]]), V(pts[t[2]], pts[t[0]])), n = nor[t[0]]; const q = f[0] * n[0] + f[1] * n[1] + f[2] * n[2] < 0 ? [t[0], t[2], t[1]] : t; for (const k of q) { P.push(...pts[k]); N.push(...nor[k]); } } }
    const e3 = (buf[mat.uuid] ||= { mat, p: [], n: [] }); for (const q of P) e3.p.push(q); for (const q of N) e3.n.push(q);
  };
  const axis = (p) => [cl(p[0], XR + 0.5, XF - 0.5), 0.55 + up, 0];

  // --- bodywork: x stations, denser at wheel arches and ends
  const xs = []; { const st = new Set(); for (let i = 0; i <= 150; i++) st.add(+(XR + ((XF - XR) * i) / 150).toFixed(4)); for (const c of T.WB) for (const s of [-1, 1]) { st.add(c + s * (AR + 0.0006)); st.add(c + s * (AR - 0.002)); st.add(c + s * (AR - 0.012)); st.add(c + s * (AR - 0.04)); } xs.push(...[...st].sort((a, b) => a - b)); }
  for (const s of [-1, 1]) {
    const K = NS + NT, pos = [], idx = []; for (const x of xs) for (let k = 0; k <= K; k++) { const [z, y] = section(x, k); pos.push(...wrap(x, y, z * s)); }
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; if (s > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); put(body, geo);
  }
  const face = (x) => patch((u, v) => { const k = v * (NS + NT), i = Math.floor(Math.min(k, NS + NT - 1)), f = k - i, a = section(x, i), b = section(x, i + 1), z = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; return wrap(x, y, z * (u * 2 - 1)); }, 44, NS + NT, body, axis);
  face(XF); face(XR);
  // patches lying on the nose / tail: region in (z, y) with rounded ends, pushed out by `off`
  const nose = (end, z0, z1, y0, y1, off, mat, n = 14, skew = 0) => patch((u, v) => { const z = z0 + (z1 - z0) * u, r = Math.min(0.03, (y1 - y0) / 2), e = Math.min(u, 1 - u) * Math.abs(z1 - z0), in_ = e < r ? r - Math.sqrt(r * r - (r - e) ** 2) : 0, yy = y0 + in_ + (y1 - y0 - 2 * in_) * v + skew * Math.abs(z - z0); const p = wrap(end, yy, z); return [p[0] + Math.sign(end) * off, p[1], p[2]]; }, n, 6, mat, axis);
  const side = (s, x, y, off) => { const p = wrap(x, y, s * (halfW(x, y) + off)); return p; };
  const strip = (s, pts, w, mat, off = 0.002) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / L) * w / 2, ny = ((b[0] - a[0]) / L) * w / 2; patch((u, v) => side(s, a[0] + (b[0] - a[0]) * u + nx * (v * 2 - 1), a[1] + (b[1] - a[1]) * u + ny * (v * 2 - 1), off), Math.max(2, Math.ceil(L / 0.06)), 1, mat, axis); } };
  const U = up, hy = top(XF - 0.02);

  // --- nose: upper grille with mesh and chrome frame, badge, swept headlights, lower intake, fog lamps, plate, splitter
  const hl = 0.655 + U + (T === TYPES.suv ? 0.06 : 0);
  nose(XF, -0.40, 0.40, hl - 0.135, hl + 0.055, 0.006, chrome, 24); nose(XF, -0.385, 0.385, hl - 0.122, hl + 0.043, 0.009, black, 24);
  for (let i = 0; i < 4; i++) nose(XF, -0.37, 0.37, hl - 0.106 + i * 0.038, hl - 0.094 + i * 0.038, 0.016, i === 3 ? chrome : alloy, 20);
  for (let i = -6; i <= 6; i++) nose(XF, i * 0.056 - 0.003, i * 0.056 + 0.003, hl - 0.115, hl + 0.035, 0.012, plastic, 2);
  put(chrome, new THREE.TorusGeometry(0.052, 0.011, 10, 28).rotateY(Math.PI / 2).translate(XF - 0.005 + 0.022, hl - 0.03, 0)); put(alloy, new THREE.CylinderGeometry(0.046, 0.046, 0.012, 24).rotateZ(Math.PI / 2).translate(XF + 0.012, hl - 0.03, 0));
  for (const s of [-1, 1]) {
    nose(XF, s * 0.435, s * 0.80, hl - 0.075, hl + 0.045, 0.005, chrome, 18, 0.12); nose(XF, s * 0.443, s * 0.792, hl - 0.067, hl + 0.037, 0.008, black, 18, 0.12);
    for (const [zz, rr] of [[0.53, 0.037], [0.645, 0.034]]) { const p = wrap(XF, hl - 0.012 + 0.12 * (zz - 0.435), s * zz); put(chrome, new THREE.TorusGeometry(rr, 0.006, 8, 24).rotateY(Math.PI / 2).translate(p[0] + 0.012, p[1], p[2])); put(led, new THREE.SphereGeometry(rr * 0.82, 18, 12).scale(0.45, 1, 1).translate(p[0] + 0.006, p[1], p[2])); }
    nose(XF, s * 0.45, s * 0.785, hl - 0.062, hl - 0.050, 0.013, led, 18, 0.12); nose(XF, s * 0.72, s * 0.785, hl - 0.035, hl + 0.02, 0.011, orange, 6, 0.12);
    nose(XF, s * 0.437, s * 0.798, hl - 0.073, hl + 0.043, 0.026, lens, 18, 0.12);
    nose(XF, s * 0.50, s * 0.78, 0.32 + U, 0.43 + U, 0.006, black, 12, 0.05); const fp = wrap(XF, 0.385 + U, s * 0.64); put(chrome, new THREE.TorusGeometry(0.034, 0.006, 8, 20).rotateY(Math.PI / 2).translate(fp[0] + 0.014, fp[1], fp[2])); put(led, new THREE.SphereGeometry(0.029, 14, 10).scale(0.4, 1, 1).translate(fp[0] + 0.01, fp[1], fp[2]));
  }
  nose(XF, -0.44, 0.44, 0.29 + U, 0.415 + U, 0.006, black, 20); for (let i = 0; i < 3; i++) nose(XF, -0.43, 0.43, 0.312 + U + i * 0.035, 0.319 + U + i * 0.035, 0.012, plastic, 16);
  nose(XF, -0.80, 0.80, 0.262 + U, 0.285 + U, 0.022, plastic, 28);
  // bonnet shut line, vents and bumper seam
  patch((u, v) => { const z = (u * 2 - 1) * 0.80, x = XF - 0.17 + v * 0.008; return (([a, b, c]) => [a, b + 0.0025, c])(wrap(x, top(x) - 0.10 * Math.pow(Math.abs(z) / 0.92, 5), z)); }, 30, 1, seam, axis);
  // plates with a blue band and dark strokes (no readable registration)
  const plateM = mk({ color: '#f3f3ee', roughness: 0.4 }), blue = mk({ color: '#2450a8', roughness: 0.4 });
  for (const [e, y] of [[XF, 0.455 + U], [XR, 0.50 + U]]) { const s = Math.sign(e), x = wrap(e, y, 0.2)[0] + s * 0.022, b = (w, h, dd, z, m) => put(m, new THREE.BoxGeometry(dd, h, w).translate(x, y, z)); b(0.52, 0.112, 0.016, 0, plateM); b(0.042, 0.108, 0.019, -s * 0.234 * -1, blue); for (let i = 0; i < 7; i++) if (i !== 4) b(0.030, 0.062, 0.019, -0.165 + i * 0.056, seam); }
  // --- tail: wrapped lamps joined by a bar, boot seam, handle, diffuser, exhausts
  const tl = top(XR) - 0.12;
  for (const s of [-1, 1]) { nose(XR, s * 0.36, s * 0.83, tl - 0.075, tl + 0.045, 0.004, black, 18); nose(XR, s * 0.37, s * 0.82, tl - 0.066, tl + 0.036, 0.010, red, 18); nose(XR, s * 0.47, s * 0.60, tl - 0.034, tl - 0.012, 0.014, plateM, 8); nose(XR, s * 0.62, s * 0.78, tl - 0.034, tl - 0.012, 0.014, orange, 8); nose(XR, s * 0.62, s * 0.78, 0.36 + U, 0.385 + U, 0.008, red, 8); put(chrome, new THREE.TorusGeometry(0.042, 0.009, 8, 24).scale(1.35, 1, 1).rotateY(Math.PI / 2).translate(XR + 0.06, 0.265 + U, s * 0.5)); put(seam, new THREE.CircleGeometry(0.04, 20).scale(1.35, 1, 1).rotateY(-Math.PI / 2).translate(XR + 0.065, 0.265 + U, s * 0.5)); }
  nose(XR, -0.35, 0.35, tl + 0.005, tl + 0.022, 0.008, chrome, 16); nose(XR, -0.72, 0.72, 0.24 + U, 0.34 + U, 0.006, plastic, 24); nose(XR, -0.84, 0.84, 0.425 + U, 0.431 + U, 0.003, seam, 28);
  // --- sides: door seams, handles, sills, fuel flap, indicator
  const bl = T.gh.belt, DX = d.door ? -0.27 : 0.02, xd = [0.98, DX, -0.92];
  for (const s of [-1, 1]) {
    const yb = 0.30 + U, yt = bl - 0.02;
    strip(s, [[xd[0], yt], [xd[0] + 0.02, 0.62 + U], [xd[0] - 0.05, yb]], 0.009, seam); strip(s, [[xd[1], yt], [xd[1] - 0.01, yb]], 0.009, seam);
    strip(s, [[-1.02, yt], [-0.98, 0.80 + U], [-0.90, 0.62 + U], [-0.86, yb]], 0.009, seam); strip(s, [[xd[0] - 0.05, yb], [-0.86, yb]], 0.009, seam);
    strip(s, [[0.90, 0.245 + U], [-0.86, 0.245 + U]], 0.05, plastic, 0.006);
    for (const hx of [DX + 0.14, -0.76]) { strip(s, [[hx - 0.09, 0.835 + U], [hx + 0.09, 0.835 + U]], 0.045, seam, 0.001); strip(s, [[hx - 0.085, 0.842 + U], [hx + 0.085, 0.842 + U]], 0.024, chrome, 0.022); }
    if (s > 0) { const q = [[-1.52, 0.80], [-1.38, 0.80], [-1.38, 0.90], [-1.52, 0.90], [-1.52, 0.80]].map(([a, b]) => [a, b + U]); strip(s, q, 0.006, seam); }
    strip(s, [[1.63, 0.70 + U], [1.70, 0.70 + U]], 0.018, orange, 0.004);
    // black arch lips
    for (const c of T.WB) { const pts = []; for (let i = 0; i <= 26; i++) { const a = -0.12 + ((Math.PI + 0.24) * i) / 26; pts.push([c + Math.cos(a) * (AR + 0.012), WR + Math.sin(a) * (AR + 0.012)]); } if (T === TYPES.suv) strip(s, pts, 0.06, plastic, 0.005); else strip(s, pts, 0.012, seam, 0.0015); }
  }
  // --- greenhouse: windscreen, side and rear glass, pillars and roof, all on one curved shell
  const G = T.gh, mix = (a, b, t) => a + (b - a) * t;
  const shell = (s, v) => { // s 0..4 around (front, right, rear, left); v belt -> roof edge
    const vv = v, e = Math.pow(vv, 1.12), w = mix(G.w0, G.w1, e * 0.85 + 0.15 * vv * vv), xf = mix(G.f0, G.f1, vv * 0.93 + 0.07 * Math.sqrt(vv)), xr = mix(G.r0, G.r1, vv), y = mix(G.belt, G.roof - 0.045, 1 - Math.pow(1 - vv, 1.12)), q = Math.floor(Math.min(s, 3.9999)), f = s - q, bowF = mix(0.26, 0.15, vv), bowR = mix(0.22, 0.12, vv);
    const sx = (t) => mix(xf - bowF, xr + bowR, t), sz = (t) => w * (1 - 0.10 * Math.pow(Math.abs(t * 2 - 1), 3.2));
    if (q === 0) { const n = f * 2 - 1; return [xf - bowF * Math.pow(Math.abs(n), 2.4), y, n * w * 0.9]; } if (q === 1) return [sx(f), y, sz(f)];
    if (q === 2) { const n = 1 - f * 2; return [xr + bowR * Math.pow(Math.abs(n), 2.4), y, n * w * 0.9]; } return [sx(1 - f), y, -sz(1 - f)];
  };
  const gi = [(G.f1 + G.r1) / 2, G.belt, 0], out = (p, o) => { const dx = p[0] - cl(p[0], G.r1 + 0.2, G.f1 - 0.1), dz = p[2], l = Math.hypot(dx, dz) || 1; return [p[0] + (dx / l) * o, p[1] + o * 0.3, p[2] + (dz / l) * o]; };
  const win = (s0, s1, v0, v1, mat, o, nu = 18) => patch((u, v) => out(shell(mix(s0, s1, u), mix(v0, v1, v)), o), nu, 12, mat, gi);
  const B0 = 1.475, B1 = 1.515, v0 = 0.05, v1 = 0.93, rq = T === TYPES.sedan ? 1.80 : 1.90;
  win(0, 4 - 1e-4, -0.02, v0, black, 0.001, 120); win(0, 4 - 1e-4, v1, 1, body, 0.004, 120); // waist trim and roof edge
  win(0.045, 0.955, v0, v1, glass, 0.001, 26); win(2.07, 2.93, v0, v1, glass, 0.001, 26);
  for (const [a, b] of [[0, 0.045], [0.955, 1.09], [3.91, 4 - 1e-4]]) win(a, b, v0, v1, body, 0.004, 8); // A pillars
  const L = (a) => 4 - (a - 1) ; // mirror of a right-side parameter on the left
  for (const m of [0, 1]) { const S = (a, b, va, vb, mat, o, nu) => m ? win(L(b), L(a), va, vb, mat, o, nu) : win(a, b, va, vb, mat, o, nu); S(1.09, B0, v0, v1, glass, 0.001, 14); S(B0, B1, v0, v1, black, 0.005, 4); S(B1, rq, v0, v1, glass, 0.001, 14); S(rq, 2, v0, v1, body, 0.004, 8); S(1.085, rq + 0.005, v0 - 0.035, v0 + 0.005, chrome, 0.007, 24); S(1.085, rq + 0.005, v1 - 0.012, v1 + 0.012, chrome, 0.006, 24); if (T === TYPES.suv) S(1.16, 1.86, 0.985, 1.02, alloy, -0.04, 20); }
  win(2, 2.07, v0, v1, body, 0.004, 6); win(2.93, 3, v0, v1, body, 0.004, 6);
  patch((u, v) => { const p = shell(u * 3.9999, 1), o = out(p, 0.004), k = 1 - v, cx = (G.f1 + G.r1) / 2 - 0.02, q = 1 - Math.pow(k, 3.2); return [mix(cx, o[0], k), o[1] + 0.05 * q, o[2] * k]; }, 96, 12, body, [gi[0], 0, 0]);
  // wipers, mirrors, aerial fin
  for (const z of [-0.36, 0.14]) patch((u, v) => { const p = shell(0.5 + (z + u * 0.46) / 1.5, 0.05 + 0.10 * u + v * 0.012); return [p[0] + 0.014, p[1] + 0.008, p[2]]; }, 10, 1, seam, gi);
  for (const s of [-1, 1]) { const x = G.f0 - 0.36, y = G.belt + 0.10, z = s * (W + 0.07); { const q = new THREE.SphereGeometry(1, 32, 20), p = q.attributes.position, f = (a) => Math.sign(a) * Math.pow(Math.abs(a), 0.55); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.07, f(p.getY(i)) * 0.068, f(p.getZ(i)) * 0.115); q.computeVertexNormals(); put(body, q.translate(x, y, z)); }; put(chrome, new THREE.CircleGeometry(1, 24).scale(0.092, 0.05, 1).rotateY(-Math.PI / 2).translate(x - 0.071, y, z)); put(black, new THREE.BoxGeometry(0.05, 0.03, 0.18).translate(x + 0.01, y - 0.06, s * (W - 0.04))); }
  put(black, new THREE.ConeGeometry(0.026, 0.05, 12).scale(2.4, 1, 0.5).translate(G.r1 + 0.22, G.roof + 0.035, 0));
  if (d.type === 'taxi') { put(plateM, new THREE.BoxGeometry(0.14, 0.12, 0.46).translate(-0.25, G.roof + 0.08, 0)); put(black, new THREE.BoxGeometry(0.2, 0.025, 0.5).translate(-0.25, G.roof + 0.015, 0)); }
  patch((u, v) => { const p = shell(u * 3.9999, 0), k = 0.94 * (1 - v), cx = gi[0]; return [cx + (p[0] - cx) * k, G.belt + 0.008 + (Math.max(G.belt, top(cx + (p[0] - cx) * k)) + 0.012 - G.belt) * sstep(0, 0.16, v), p[2] * k]; }, 60, 6, plastic, [gi[0], -5, 0]);
  // --- cabin: floor, dashboard, steering wheel, seats with headrests
  if (!d.door) put(plastic, new THREE.BoxGeometry(2.3, 0.05, 1.45).translate(-0.3, G.belt - 0.28, 0));
  else { // real footwell behind the door: floor, tunnel, bulkhead, rear panel, seat cushion
    put(plastic, new THREE.BoxGeometry(2.0, 0.04, 1.5).translate(-0.1, 0.33 + U, 0)); put(plastic, new THREE.BoxGeometry(2.0, 0.5, 0.2).translate(-0.1, 0.56 + U, 0.02)); put(plastic, new THREE.BoxGeometry(0.04, 0.62, 1.6).translate(0.98, 0.62 + U, 0)); put(plastic, new THREE.BoxGeometry(0.04, 0.6, 1.5).translate(-0.62, 0.6 + U, 0)); put(plastic, new THREE.BoxGeometry(2.0, 0.04, 0.8).translate(-0.1, 0.66 + U, 0.4));
    put(plastic, new THREE.BoxGeometry(1.7, 0.6, 0.03).translate(0.15, 0.62 + U, 0.74)); put(plastic, new THREE.BoxGeometry(0.5, 0.03, 1.5).translate(0.8, G.belt - 0.03, 0)); put(plastic, new THREE.BoxGeometry(1.3, 0.03, 1.5).translate(-1.1, G.belt - 0.03, 0));
    for (const z of [-0.36, 0.36]) put(seatM, new THREE.BoxGeometry(0.5, 0.2, 0.48).translate(0.14, 0.46 + U, z)); put(seatM, new THREE.BoxGeometry(0.14, 0.5, 0.48).rotateZ(0.2).translate(-0.12, 0.72 + U, -0.36));
  } put(plastic, new THREE.BoxGeometry(0.40, 0.13, 1.16).translate(G.f0 - 0.56, G.belt + 0.03, 0));
  put(d.door ? seatM : plastic, new THREE.TorusGeometry(0.17, 0.018, 8, 26).rotateY(Math.PI / 2).rotateZ(-0.4).translate(G.f0 - 0.80, G.belt + 0.12, -0.34));
  for (const [sx, n] of [[0.02, 2], [-0.88, 3]]) for (let i = 0; i < n; i++) { const z = n === 2 ? (i ? 0.34 : -0.34) : (i - 1) * 0.40, w = n === 2 ? 0.46 : 0.39, t = new THREE.BoxGeometry(0.13, 0.56, w, 1, 1, 1).rotateZ(0.2).translate(sx - 0.1, G.belt - 0.0, z); put(seatM, t); put(seatM, new THREE.SphereGeometry(1, 14, 10).scale(0.055, 0.085, 0.12).translate(sx - 0.17, G.belt + 0.33, z)); }
  // --- underside and wheel housings
  put(seam, new THREE.BoxGeometry(XF - XR - 0.5, 0.28, 1.1).translate((XF + XR) / 2, 0.38 + U, 0));
  for (const c of T.WB) for (const s of [-1, 1]) put(seam, new THREE.CylinderGeometry(AR + 0.005, AR + 0.005, 0.26, 28, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(c, WR, s * 0.65).scale(1, 1, 1));
  seam.side = THREE.DoubleSide;
  let doorG = null;
  if (d.door) {
    const yb = 0.31 + U, yt = G.belt + 0.004, regions = [[[-0.27, yb], [0.955, yb], [0.955, yt], [-0.27, yt]], [[-0.27, yt], [0.69, yt], [0.075, G.roof - 0.07], [-0.345, G.roof - 0.07]]], HX = 0.955, HZ = -0.86;
    const cut = (poly, a, b) => { // split a polygon of [x,y,z,nx,ny,nz] by the line a->b (left side = inside, counter-clockwise regions)
      const f = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), In = [], Out = [];
      for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q); (fp >= 0 ? In : Out).push(p); if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq), m = p.map((v, k) => v + (q[k] - v) * t); In.push(m); Out.push(m); } }
      return [In, Out];
    };
    doorG = new THREE.Group(); doorG.position.set(HX * M, 0, HZ * M); g.add(doorG);
    const emit = (o, poly) => { for (let i = 1; i < poly.length - 1; i++) for (const q of [poly[0], poly[i], poly[i + 1]]) { o.p.push(q[0], q[1], q[2]); o.n.push(q[3], q[4], q[5]); } };
    for (const k of Object.keys(buf)) {
      const e = buf[k]; if (e.mat === seatM || e.mat === led || e.mat === lens || e.mat === alloy || e.mat === red) continue;
      const keep = { p: [], n: [] }, door = { p: [], n: [] };
      for (let i = 0; i < e.p.length; i += 9) {
        const tri = [0, 3, 6].map((j) => [e.p[i + j], e.p[i + j + 1], e.p[i + j + 2], e.n[i + j], e.n[i + j + 1], e.n[i + j + 2]]), cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, cz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3;
        if (cz < -0.85 && cy > G.belt + 0.025 && cx > 0.6 && cx < 0.86) { emit(door, tri); continue; } // mirror
        const big = Math.max(Math.hypot(...[0, 1, 2].map((q) => tri[0][q] - tri[1][q])), Math.hypot(...[0, 1, 2].map((q) => tri[0][q] - tri[2][q])));
        if ((e.mat === body || e.mat === plastic) && big < 0.2 && Math.abs(tri[0][4]) > 0.45 && cy > G.belt - 0.12 && cy < G.belt + 0.12 && cz > -0.71 && cz < -0.08 && cx > -0.45 && cx < 0.9) continue; // the closed shelf under the windows
        if (cz > (cy < G.belt ? -0.71 : -0.5) || cx < -0.6 || cx > 1.3) { emit(keep, tri); continue; }
        let rest = [tri]; for (const R of regions) { const next = []; for (let poly of rest) { for (let j = 0; j < R.length && poly.length > 2; j++) { const [In, Out] = cut(poly, R[j], R[(j + 1) % R.length]); if (Out.length > 2) next.push(Out); poly = In; } if (poly.length > 2) emit(door, poly); } rest = next; } rest.forEach((q) => emit(keep, q));
      }
      e.p = keep.p; e.n = keep.n;
      if (door.p.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(door.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(door.n, 3)); geo.translate(-HX, 0, -HZ); geo.scale(M, M, M); const mt = e.mat.clone(); mt.side = THREE.DoubleSide; const m = new THREE.Mesh(geo, mt); m.castShadow = !mt.transparent; m.receiveShadow = true; if (mt.transparent) { m.renderOrder = 5; mt.depthWrite = false; } doorG.add(m); }
    }
    // inner trim, edge and armrest
    const trim = mk({ color: '#2b2e33', roughness: 0.8, side: THREE.DoubleSide }), bx = (w, h, dd, x, y, z, mt = trim) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * M, h * M, dd * M), mt); m.position.set((x - HX) * M, y * M, (z - HZ) * M); m.castShadow = true; doorG.add(m); };
    bx(1.19, G.belt - yb - 0.05, 0.05, 0.342, (G.belt + yb) / 2 - 0.02, -0.80); bx(0.5, 0.06, 0.09, 0.4, 0.74 + U, -0.745, black); bx(0.16, 0.03, 0.02, 0.72, 0.84 + U, -0.76, chrome);
    glass.depthWrite = false;
  }
  for (const k of Object.keys(buf)) { const e = buf[k], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3)); geo.scale(M, M, M); const m = add(geo, e.mat, !e.mat.transparent); if (e.mat.transparent) m.renderOrder = 5; }

  if (d.lights && env.night > 0.3) { const L = new THREE.SpotLight('#fff0cf', 150 * env.night, 30 * M, 0.55, 1, 1.25); L.position.set((XF + 0.1) * M, 0.75 * M, 0); L.target.position.set((XF + 16) * M, 0.1 * M, 0); g.add(L, L.target); }

  // --- wheels: moulded tyre with grooves, ten-spoke alloy, brake disc and caliper
  const prof = [[0.205, -0.10], [0.225, -0.112], [0.29, -0.118], [0.322, -0.102], [0.334, -0.075], [0.335, -0.045], [0.325, -0.042], [0.325, -0.034], [0.336, -0.031], [0.336, 0.031], [0.325, 0.034], [0.325, 0.042], [0.335, 0.045], [0.334, 0.075], [0.322, 0.102], [0.29, 0.118], [0.225, 0.112], [0.205, 0.10]].map(([r, y]) => new THREE.Vector2((r * WR) / 0.336, y));
  const tyreG = new THREE.LatheGeometry(prof, 48).rotateX(Math.PI / 2).scale(M, M, M), rr = (0.208 * WR) / 0.336, barrel = new THREE.LatheGeometry([[rr * 0.9, -0.1], [rr * 0.86, 0.02], [rr * 0.93, 0.07], [rr * 1.01, 0.104], [rr * 1.05, 0.108], [rr * 1.05, 0.098]].map(([a, b]) => new THREE.Vector2(a, b)), 44).rotateX(Math.PI / 2).scale(M, M, M);
  const sp = []; for (let i = 0; i < 5; i++) for (const o of [-0.13, 0.13]) { const a = (i / 5) * Math.PI * 2, q = new THREE.BoxGeometry(0.030, rr * 0.93, 0.022, 1, 4, 1), p = q.attributes.position; for (let k = 0; k < p.count; k++) { const t = (p.getY(k) + rr * 0.465) / (rr * 0.93); p.setX(k, p.getX(k) * (1.25 - 0.4 * t) + (o * (t - 0.1)) * rr * 1.5); p.setY(k, t * rr * 0.97); p.setZ(k, p.getZ(k) + 0.062 + 0.026 * t); } q.computeVertexNormals(); q.rotateZ(a); sp.push(q); }
  const wheels = []; const std = (geo) => geo.scale(M, M, M);
  for (const x of T.WB) for (const s of [-1, 1]) {
    const pivot = new THREE.Group(), w = new THREE.Group(); pivot.position.set(x * M, WR * M, s * 0.80 * M); if (s < 0) pivot.rotation.y = Math.PI; const on = (geo, mat, par = w) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; par.add(m); };
    on(tyreG, rubber); on(barrel, alloy); alloy.side = THREE.DoubleSide; for (const q of sp) on(std(q.clone()), alloy);
    on(std(new THREE.CylinderGeometry(0.036, 0.042, 0.03, 20).rotateX(Math.PI / 2).translate(0, 0, 0.080)), chrome); on(std(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 24).rotateX(Math.PI / 2).translate(0, 0, 0.060)), alloy);
    for (let i = 0; i < 5; i++) on(std(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8).rotateX(Math.PI / 2).translate(Math.cos(i * 1.2566 + 0.6) * 0.05, Math.sin(i * 1.2566 + 0.6) * 0.05, 0.072)), seam);
    on(std(new THREE.CylinderGeometry(rr * 0.78, rr * 0.78, 0.014, 36).rotateX(Math.PI / 2).translate(0, 0, 0.012)), mk({ color: '#8d9094', roughness: 0.35, metalness: 0.8 }), pivot); on(std(new THREE.CircleGeometry(rr * 0.92, 30).translate(0, 0, -0.02)), seam, pivot);
    on(std(new THREE.TorusGeometry(rr * 0.66, 0.026, 8, 12, 1.0).rotateZ(x > 0 ? 2.6 : -0.5).translate(0, 0, 0.02)), mk({ color: '#b3282a', roughness: 0.5 }), pivot);
    pivot.add(w); g.add(pivot); wheels.push({ w, s, pivot, front: x > 0 });
  }
  const h0 = ((d.ry || 0) * Math.PI) / 180;
  return { group: g, update(st) { // st: { x, z }; rolling comes from the position itself, so every frame can be rendered on its own
    if (doorG) { const K = d.door, t = st.ts ?? 0; let a = K[0].a; for (let i = 1; i < K.length; i++) { const p = K[i - 1], q = K[i]; if (t >= q.t) a = q.a; else if (t > p.t) { const u = (t - p.t) / (q.t - p.t); a = p.a + (q.a - p.a) * u * u * (3 - 2 * u); break; } } doorG.rotation.y = (a * Math.PI) / 180; }
    const spin = d.spin ?? (st.x * Math.cos(h0) - st.z * Math.sin(h0)) / (WR * M);
    for (const q of wheels) q.w.rotation.z = -spin * q.s;
    for (const q of wheels) if (q.front && d.steer) q.pivot.rotation.y = (q.s < 0 ? Math.PI : 0) + (d.steer * Math.PI) / 180;
  } };
}
