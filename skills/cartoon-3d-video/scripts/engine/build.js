// Construction kit: any object, building, vehicle or creature described as a list of parts in spec.json.
// Units are METRES, y up, the front looks at +z. `pos` is the BOTTOM CENTRE of a part (balls: their centre; limbs: absolute points).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, rnd, weather, plant } from './nature.js';
import { sampleKeys } from './ink.js';
import { animalParts } from './animals.js';

const PI = Math.PI, RAD = PI / 180, C = (h) => new THREE.Color(h), V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), st = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ textures: light, seamless, tinted by the part's colour
const h2 = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const md = (a, n) => ((a % n) + n) % n;
const tn = (u, v, px, py = px, s = 0) => { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (p, r) => h2(md(i + p, px) + s * 57, md(j + r, py) + s * 31); return mix(mix(q(0, 0), q(1, 0), a), mix(q(0, 1), q(1, 1), a), b); };
const tf = (u, v, p, s = 0) => tn(u, v, p, p, s) * 0.5 + tn(u, v, p * 2, p * 2, s + 1) * 0.28 + tn(u, v, p * 4, p * 4, s + 2) * 0.22;
function cells(u, v, nx, ny, jit = 0.8, s = 0) { // seamless voronoi: distances to the two nearest centres + id
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const I = md(i + p, nx), J = md(j + q, ny), dx = i + p + 0.5 + (h2(I + s, J) - 0.5) * jit - x, dy = j + q + 0.5 + (h2(I + 91, J + s) - 0.5) * jit - y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; id = h2(I + 7, J + 13); } else if (d < b) b = d; }
  return [a, b, id];
}
const warm = (l, w) => [l * (1 + w), l, l * (1 - w * 1.2)];
// each returns [r, g, b, height]; v grows upwards
const TEX = {
  stone(u, v) { const w = (tf(u, v, 6) - 0.5) * 0.05, [a, b, id] = cells(md(u + w, 1), md(v + w, 1), 5, 9, 0.75), e = st(0.03, 0.15, b - a), n = tf(u, v, 24, 3), l = mix(0.66 + n * 0.1, 0.66 + id * 0.36 + (n - 0.5) * 0.26, e); return [...warm(l, e * (h2(Math.floor(id * 999), 3) - 0.45) * 0.16), e * (0.55 + 0.25 * id) + n * 0.28]; },
  ashlar(u, v) { const y = v * 6, j = Math.floor(y), x = u * 4 + (j % 2) * 0.5, i = md(Math.floor(x), 4), fx = x - Math.floor(x), fy = y - j, e = st(0, 0.03, Math.min(fx, 1 - fx)) * st(0, 0.05, Math.min(fy, 1 - fy)), n = tf(u, v, 20, 2), l = mix(0.6, 0.8 + h2(i, j) * 0.16 + (n - 0.5) * 0.16, e); return [...warm(l, (h2(j, i) - 0.5) * 0.06), e * 0.7 + n * 0.2]; },
  cobble(u, v) { const [a, b, id] = cells(u, v, 9, 9, 0.6, 4), e = st(0.04, 0.22, b - a), n = tf(u, v, 24, 5), l = mix(0.45, 0.7 + id * 0.26 + (n - 0.5) * 0.15, e); return [...warm(l, (id - 0.5) * 0.08), e * (1 - a * 0.8) + n * 0.1]; },
  brick(u, v) { const y = v * 14, j = Math.floor(y), x = u * 4 + (j % 2) * 0.5, i = md(Math.floor(x), 4), fx = x - Math.floor(x), fy = y - j, e = st(0.0, 0.05, Math.min(fx, 1 - fx)) * st(0.02, 0.16, Math.min(fy, 1 - fy)), n = tf(u, v, 30, 1), l = mix(0.95, 0.72 + h2(i, j) * 0.24 + (n - 0.5) * 0.16, e); return [l, l, l, e * 0.8 + n * 0.15]; },
  slate(u, v) { const y = (1 - v) * 4, j = Math.floor(y), f = y - j, x = u * 8 + (j % 2) * 0.5, i = md(Math.floor(x), 8), fx = x - Math.floor(x), e = st(0, 0.04, Math.min(fx, 1 - fx)), n = tn(u, v, 40, 12, 6), l = (0.62 + h2(i, j) * 0.36 + (n - 0.5) * 0.2) * (0.45 + 0.55 * e) * (1 - 0.35 * st(0.94, 1, f)); return [...warm(l, (h2(j + 9, i) - 0.6) * 0.1), e * (0.5 + h2(i, j + 4) * 0.3) + n * 0.2]; },
  tile(u, v) { const y = (1 - v) * 4, j = Math.floor(y), f = y - j, x = u * 8, i = md(Math.floor(x), 8), fx = x - Math.floor(x), c = Math.max(0, Math.sin(fx * PI)), n = tf(u, v, 16, 8), l = (0.62 + h2(i, j) * 0.3 + (n - 0.5) * 0.25) * (0.5 + 0.5 * Math.sqrt(c)) * (1 - 0.3 * st(0.9, 1, f)); return [l, l, l, Math.sqrt(c)]; },
  thatch(u, v) { const n = tn(u, v, 110, 9, 1), m = tn(u, v, 50, 5, 2), l = 0.5 + 0.34 * n + 0.22 * m - 0.1 * st(0.85, 1, md((1 - v) * 4, 1)); return [...warm(l, 0.04 * m), n]; },
  planks(u, v) { const x = u * 6, i = Math.floor(x), f = x - i, e = st(0.0, 0.05, Math.min(f, 1 - f)), g = tn(md(u + h2(i, 1), 1), md(v + h2(i, 2), 1), 90, 3, 4), k = tn(u, md(v + h2(i, 8), 1), 26, 2, 7), l = (0.7 + h2(i, 3) * 0.2 + (g - 0.5) * 0.2 + (k - 0.5) * 0.14) * (0.4 + 0.6 * e); return [...warm(l, 0.02), e * 0.8 + g * 0.15]; },
  wood(u, v) { const g = tn(u, v, 70, 2, 4), k = tn(u, v, 18, 1, 7), l = 0.8 + (g - 0.5) * 0.22 + (k - 0.5) * 0.2; return [...warm(l, 0.02), g]; },
  log(u, v) { const y = v * 5, j = Math.floor(y), f = y - j, c = Math.sqrt(Math.max(0, Math.sin(f * PI))), g = tn(u, v, 3, 90, 4), l = (0.66 + h2(j, 2) * 0.16 + (g - 0.5) * 0.24) * (0.32 + 0.68 * c); return [...warm(l, 0.03), c]; },
  plaster(u, v) { const n = tf(u, v, 10, 1), m = tf(u, v, 40, 4), l = 0.9 + (n - 0.5) * 0.14 + (m - 0.5) * 0.05; return [l, l, l, n * 0.5 + m * 0.5]; },
  concrete(u, v) { const n = tf(u, v, 7, 2), m = tf(u, v, 50, 5), l = 0.82 + (n - 0.5) * 0.24 + (m - 0.5) * 0.12; return [l, l, l, m * 0.6]; },
  panels(u, v) { const x = u * 2, y = v * 2, f = Math.min(md(x, 1), 1 - md(x, 1), md(y, 1), 1 - md(y, 1)), e = st(0.004, 0.018, f), r = Math.hypot(Math.abs(md(x, 1) - 0.5) - 0.44, Math.abs(md(y, 1) - 0.5) - 0.44), b = st(0.016, 0.01, r), l = (0.84 + h2(Math.floor(x), Math.floor(y)) * 0.1 + (tn(u, v, 3, 120, 3) - 0.5) * 0.05) * (0.45 + 0.55 * e) - b * 0.18; return [l, l, l, e * 0.6 + b * 0.4]; },
  corrugated(u, v) { const c = 0.5 + 0.5 * Math.sin(u * PI * 24), n = tf(u, v, 6, 3), l = 0.66 + c * 0.22 + (n - 0.5) * 0.16; return [l, l, l, c]; },
  rust(u, v) { const n = st(0.38, 0.66, tf(u, v, 7, 3)), m = tf(u, v, 36, 2); return [mix(0.82, 0.66, n) + m * 0.1, mix(0.82, 0.36, n) + m * 0.08, mix(0.82, 0.2, n) + m * 0.06, n * 0.5 + m * 0.4]; },
  marble(u, v) { const w = tf(u, v, 4, 2), a = Math.abs(Math.sin((u * 2 + v * 2 + w * 2.4) * PI)), l = 0.96 - 0.3 * Math.pow(1 - a, 7) - 0.05 * tf(u, v, 12, 4); return [l, l, l, 0.5]; },
  fabric(u, v) { const a = Math.sin(u * PI * 120), b = Math.sin(v * PI * 120), l = 0.86 + 0.07 * (a * b) + (tf(u, v, 8) - 0.5) * 0.08; return [l, l, l, 0.5 + 0.5 * a * b]; },
  fur(u, v) { const w = tn(u, v, 8, 8, 3) * 0.06, n = tn(md(u + w, 1), v, 64, 26, 1), m = tf(u, v, 6, 5), l = 0.9 + 0.1 * (n - 0.5) + 0.1 * (m - 0.5); return [l, l, l, n]; },
  wool(u, v) { const [a, , id] = cells(u, v, 16, 16, 0.9, 2), l = 1 - a * 0.35 - id * 0.06; return [l, l, l, 1 - a]; },
  scales(u, v) { const y = v * 14, j = Math.floor(y), x = u * 12 + (j % 2) * 0.5, f = x - Math.floor(x) - 0.5, g = y - j, d = Math.hypot(f, g * 0.8), l = 0.72 + 0.28 * st(0.75, 0.3, d) * (0.8 + 0.2 * h2(md(Math.floor(x), 12), j)); return [l, l, l, st(0.8, 0.2, d)]; },
  earth(u, v) { const n = tf(u, v, 8, 1), m = tf(u, v, 40, 2), l = 0.7 + (n - 0.5) * 0.4 + (m - 0.5) * 0.25; return [...warm(l, 0.03), m]; },
  rock(u, v) { const n = tf(u, v, 5, 1), m = tf(u, v, 30, 2), c = st(0.02, 0.09, Math.abs(tf(u, v, 4, 7) - 0.5)), l = (0.74 + (n - 0.5) * 0.4 + (m - 0.5) * 0.2) * (0.78 + 0.22 * c); return [...warm(l, 0.02), m * 0.5 + c * 0.5]; },
  ice(u, v) { const [a, b] = cells(u, v, 4, 4, 1, 3), e = st(0, 0.05, b - a), l = 0.9 + (tf(u, v, 8) - 0.5) * 0.14 + (1 - e) * 0.1; return [l * 0.95, l, l * 1.03, e]; },
  lava(u, v) { const w = (tf(u, v, 6) - 0.5) * 0.12, [a, b] = cells(md(u + w, 1), md(v + w, 1), 5, 5, 0.9, 3), e = st(0.06, 0.24, b - a); return [mix(1, 0.1, e), mix(0.42, 0.06, e), mix(0.06, 0.05, e), e]; },
  checker(u, v) { const l = (Math.floor(u * 4) + Math.floor(v * 4)) % 2 ? 1 : 0.22; return [l, l, l, 0.5]; },
  stripes(u) { const l = Math.floor(u * 8) % 2 ? 1 : 0.3; return [l, l, l, 0.5]; },
};
const texCache = {};
function textures(name, S = 512) {
  if (texCache[name]) return texCache[name];
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, a = mk(), b = mk(), xa = a.getContext('2d'), xb = b.getContext('2d'), A = xa.createImageData(S, S), B = xb.createImageData(S, S), f = TEX[name];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [r, g, l, h] = f((x + 0.5) / S, 1 - (y + 0.5) / S), k = (y * S + x) * 4; A.data[k] = r * 255; A.data[k + 1] = g * 255; A.data[k + 2] = l * 255; A.data[k + 3] = 255; B.data[k] = B.data[k + 1] = B.data[k + 2] = h * 255; B.data[k + 3] = 255; }
  xa.putImageData(A, 0, 0); xb.putImageData(B, 0, 0);
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return (texCache[name] = { map: T(a, true), bump: T(b, false) });
}

// name: [texture, metres per repeat, default colour, material options, weathering]
export const MATERIALS = {
  stone: ['stone', 2, '#b3a791', { roughness: 0.95, bumpScale: 5 }, 0.16], ashlar: ['ashlar', 2.2, '#cdbf9f', { roughness: 0.9, bumpScale: 3 }, 0.2], cobble: ['cobble', 1.5, '#a39c90', { roughness: 0.85, bumpScale: 5 }, 0.2],
  brick: ['brick', 1, '#b9634a', { roughness: 0.9, bumpScale: 2.5 }, 0.2], slate: ['slate', 2, '#5d6876', { roughness: 0.62, bumpScale: 2.2 }, 0.16], tile: ['tile', 1.7, '#c46a45', { roughness: 0.8, bumpScale: 6 }, 0.25], shingle: ['slate', 2, '#8a6a4c', { roughness: 0.92, bumpScale: 2.5 }, 0.2], thatch: ['thatch', 1.8, '#c9a65e', { roughness: 1, bumpScale: 5 }, 0.25],
  planks: ['planks', 1, '#9a7350', { roughness: 0.82, bumpScale: 2.2 }, 0.14], wood: ['wood', 1.2, '#8f6844', { roughness: 0.75, bumpScale: 1 }, 0.1], log: ['log', 1.2, '#946b45', { roughness: 0.88, bumpScale: 8 }, 0.14],
  plaster: ['plaster', 2.4, '#efe6d2', { roughness: 0.95, bumpScale: 1.2 }, 0.1], concrete: ['concrete', 3, '#a9a8a4', { roughness: 0.92, bumpScale: 0.8 }, 0.18], marble: ['marble', 2, '#f1ede6', { roughness: 0.22 }], earth: ['earth', 2, '#8a6a4a', { roughness: 1, bumpScale: 4 }, 0.2],
  rock: ['rock', 2.5, '#8f8b84', { roughness: 0.95, bumpScale: 5 }, 0.25], metal: ['concrete', 2, '#c3c8cd', { roughness: 0.32, metalness: 0.85, bumpScale: 0.1 }], panels: ['panels', 2, '#c9ced4', { roughness: 0.42, metalness: 0.15, bumpScale: 1.5 }], corrugated: ['corrugated', 1.2, '#9aa3a8', { roughness: 0.5, metalness: 0.5, bumpScale: 5 }, 0.2], rust: ['rust', 2, '#d9d2c8', { roughness: 0.85, metalness: 0.2, bumpScale: 2 }], gold: ['plaster', 1, '#e3b04b', { roughness: 0.28, metalness: 0.9 }],
  paint: [null, 1, '#d8d2c6', { roughness: 0.5 }], gloss: [null, 1, '#d8d2c6', { roughness: 0.12 }], matte: [null, 1, '#d8d2c6', { roughness: 0.98 }], rubber: [null, 1, '#26272a', { roughness: 0.85 }], skin: ['plaster', 1, '#d9a27c', { roughness: 0.65, bumpScale: 0.3 }], leather: ['plaster', 0.4, '#7a4c30', { roughness: 0.5, bumpScale: 1.5 }],
  fabric: ['fabric', 0.5, '#b9564a', { roughness: 1, bumpScale: 0.6, side: THREE.DoubleSide }], fur: ['fur', 0.45, '#a9794c', { roughness: 1, bumpScale: 0.5 }], wool: ['wool', 0.9, '#efe8da', { roughness: 1, bumpScale: 7 }], scales: ['scales', 0.8, '#5c8f5a', { roughness: 0.6, bumpScale: 1 }], grass: ['earth', 1.2, '#7da24a', { roughness: 1, bumpScale: 5 }, 0.25], sand: ['plaster', 1.5, '#e0c894', { roughness: 1, bumpScale: 3 }, 0.15], snow: ['plaster', 2, '#f2f6fb', { roughness: 0.8, bumpScale: 2 }], ice: ['ice', 3, '#bfe0ef', { roughness: 0.08, bumpScale: 1 }],
  checker: ['checker', 1.6, '#ffffff', { roughness: 0.5 }], stripes: ['stripes', 1.6, '#ffffff', { roughness: 0.8, side: THREE.DoubleSide }], crystal: [null, 1, '#8fd8e8', { roughness: 0.03, opacity: 0.6, transparent: true }], clearglass: [null, 1, '#cfe6ee', { roughness: 0.03, opacity: 0.22, transparent: true, depthWrite: false, side: THREE.DoubleSide }], water: [null, 1, '#3f93a8', { roughness: 0.04, opacity: 0.82, transparent: true }],
  glow: [null, 1, '#fff0c8', { glow: 1.6 }], lava: ['lava', 3, '#ffffff', { roughness: 0.8, glowMap: 1.7 }],
};
const matCache = {};
export function material(name, opacity) {
  const key = name + '|' + (opacity ?? ''); if (matCache[key]) return matCache[key];
  if (!MATERIALS[name]) console.warn('unknown material', name, 'use one of', Object.keys(MATERIALS).join(', '));
  const [tex, , , o0, wz] = MATERIALS[name] || MATERIALS.paint, { glow, glowMap, ...o } = o0, t = tex ? textures(tex) : {};
  let m; if (glow) { m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.color.setScalar(glow); } else { if (!t.bump) delete o.bumpScale; m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.75, ...(t.map ? { map: t.map } : {}), ...(o.bumpScale ? { bumpMap: t.bump } : {}), ...o }); }
  if (glowMap) { m.emissive = C('#ffffff'); m.emissiveMap = t.map; m.emissiveIntensity = glowMap; }
  if (opacity != null && opacity < 1) { m.transparent = true; m.opacity = opacity; }
  if (wz) weather(m, wz, 0.45, 0.08);
  return (matCache[key] = m);
}
const tileOf = (m) => (MATERIALS[m] || MATERIALS.paint)[1], colorOf = (m) => (MATERIALS[m] || MATERIALS.paint)[2];

// ------------------------------------------------------------------ builder: matrix stack + one merged mesh per material; moving parts get their own group
class Kit {
  constructor(d, env) { this.env = env; this.r = rnd(d.seed || 7); this.anims = []; this.root = new THREE.Group(); this.open(this.root); }
  open(g) { this.g = g; this.b = {}; this.m = new THREE.Matrix4(); }
  close() {
    for (const k of Object.keys(this.b)) {
      const [name, op] = k.split('|'), q = new THREE.Mesh(mergeGeometries(this.b[k]), name === 'window' ? this.env.windows() : material(name, op ? +op : undefined)), see = ['glow', 'clearglass', 'water', 'window'].includes(name);
      q.castShadow = !see; q.receiveShadow = name !== 'glow'; q.userData.shared = true; q.userData.kit = true; if (name === 'clearglass' || name === 'glow') q.userData.noAO = true; this.g.add(q);
    }
  }
  group(setup, fn) {
    const s = [this.g, this.b, this.m], g = new THREE.Group(); s[0].add(g); g.applyMatrix4(this.m); g.userData.base = { p: g.position.clone(), q: g.quaternion.clone(), s: g.scale.clone() };
    this.open(g); fn(); this.close(); [this.g, this.b, this.m] = s; setup(g); return g;
  }
  at(p, r, fn, s) { const keep = this.m, e = new THREE.Euler((r[0] || 0) * RAD, (r[1] || 0) * RAD, (r[2] || 0) * RAD, 'YXZ'); this.m = keep.clone().multiply(new THREE.Matrix4().compose(V3(p), new THREE.Quaternion().setFromEuler(e), Array.isArray(s) ? V3(s) : new THREE.Vector3().setScalar(s ?? 1))); fn(); this.m = keep; }
  // texture coordinates: in metres by direction, or o.uv = true (keep the geometry's) / [metres, metres] (wrap them)
  add(mat, g, color, o = {}) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, c = C(color || colorOf(mat)), col = new Float32Array(p.count * 3), q = 1 / tileOf(mat), rows = mat === 'slate' || mat === 'tile', o1 = this.r(), o2 = rows ? 0 : this.r(), al = /planks|log|wood|thatch|corrugated/.test(mat);
    const sh = o.shade || (() => 1); for (let i = 0; i < p.count; i++) { const k = sh(p.getX(i), p.getY(i), p.getZ(i)); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
    if (!o.uv) {
      g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), uv = new Float32Array(p.count * 2), L = o.grain ?? (al ? (s.x > s.y * 1.6 && s.x >= s.z ? 0 : s.z > s.y * 1.6 && s.z > s.x ? 2 : 1) : -1), lg = mat === 'log';
      for (let i = 0; i < p.count; i += 3) {
        const ax = [0, 0, 0]; for (let k = i; k < i + 3; k++) { ax[0] += Math.abs(n.getX(k)); ax[1] += Math.abs(n.getY(k)); ax[2] += Math.abs(n.getZ(k)); }
        const A = ax[1] >= ax[0] && ax[1] >= ax[2] ? 1 : ax[0] >= ax[2] ? 0 : 2; let [u, v] = A === 0 ? [2, 1] : A === 1 ? [0, 2] : [0, 1]; if (!lg && L >= 0 && u === L) [u, v] = [v, u];
        for (let k = i; k < i + 3; k++) { const P = [p.getX(k), p.getY(k), p.getZ(k)]; uv[k * 2] = P[u] * q + o1; uv[k * 2 + 1] = P[v] * q + o2; }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    } else if (o.uv !== true) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(o.uv[0] * q)) + o1, uv.getY(i) * o.uv[1] * q + o2); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
    if (this.m.determinant() < 0) for (const a of Object.values(g.attributes)) { const z = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < z; k++) { const x = (i + 1) * z + k, y = (i + 2) * z + k, t = a.array[x]; a.array[x] = a.array[y]; a.array[y] = t; } } // mirrored: keep faces outwards
    g.applyMatrix4(this.m); (this.b[mat + (o.opacity != null && o.opacity < 1 ? '|' + o.opacity : '')] ||= []).push(g); return this;
  }
  box(mat, w, h, d, x, y, z, color, r = 0.012, o) { const m = Math.min(w, h, d), g = r && m > 0.03 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, m / 2.1)) : new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return this.add(mat, g, color, o); }
}

// ------------------------------------------------------------------ helpers
const num3 = (s, f = 1) => (Array.isArray(s) ? [s[0] ?? f, s[1] ?? s[0] ?? f, s[2] ?? s[0] ?? f] : [s ?? f, s ?? f, s ?? f]);
const V2s = (a) => a.map((q) => new THREE.Vector2(q[0], q[1]));
// tube of varying radius through [x, y, z, r] points, round ends: legs, trunks, necks, horns, hoses, cables
function limbGeo(path, r0, seg = 14, squash = 1) {
  const P = path.map(V3), R = path.map((p) => p[3] ?? r0 ?? 0.1), cu = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = Math.max(6, path.length * 7), pos = [], uv = [], idx = [], N = R.length;
  const rad = (t) => { const x = t * (N - 1), i = Math.min(N - 2, Math.floor(x)), f = x - i, a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(N - 1, i + 2)]; return Math.max(0.002, 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)); };
  // frames that never twist: the side vector is carried along the curve
  const T = [], S = []; for (let i = 0; i <= n; i++) T.push(cu.getTangent(i / n)); const ref = Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); S.push(ref.clone().addScaledVector(T[0], -ref.dot(T[0])).normalize()); for (let i = 1; i <= n; i++) S.push(S[i - 1].clone().addScaledVector(T[i], -S[i - 1].dot(T[i])).normalize());
  const rings = []; for (let k = 4; k > 0; k--) { const a = (k / 4) * (PI / 2); rings.push([0, -Math.sin(a) * R[0], Math.max(0.0005, Math.cos(a) * R[0])]); } for (let i = 0; i <= n; i++) rings.push([i, 0, rad(i / n)]); const e = R[N - 1]; for (let k = 1; k <= 4; k++) { const a = (k / 4) * (PI / 2); rings.push([n, Math.sin(a) * e, Math.max(0.0005, Math.cos(a) * e)]); }
  rings.forEach(([i, off, r], j) => { const c = cu.getPoint(i / n).addScaledVector(T[i], off), A = S[i], B = new THREE.Vector3().crossVectors(T[i], A); for (let s = 0; s <= seg; s++) { const a = (s / seg) * 2 * PI, x = Math.cos(a) * r, y = Math.sin(a) * r * squash; pos.push(c.x + A.x * x + B.x * y, c.y + A.y * x + B.y * y, c.z + A.z * x + B.z * y); uv.push(s / seg, j / rings.length); } });
  const w = seg + 1; for (let j = 0; j < rings.length - 1; j++) for (let s = 0; s < seg; s++) { const a = j * w + s; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const Q = g.attributes.normal, v = new THREE.Vector3(); for (let j = 0; j < rings.length; j++) { const a = j * w, b = a + seg; v.set(Q.getX(a) + Q.getX(b), Q.getY(a) + Q.getY(b), Q.getZ(a) + Q.getZ(b)).normalize(); Q.setXYZ(a, v.x, v.y, v.z); Q.setXYZ(b, v.x, v.y, v.z); }
  g.userData = { L: cu.getLength(), R: Math.max(...R) }; return g;
}
function textTex(p, w, h) {
  const S = 1024, c = document.createElement('canvas'); c.width = w >= h ? S : Math.round((S * w) / h); c.height = w >= h ? Math.round((S * h) / w) : S; const x = c.getContext('2d'), lines = String(p.text).split('\n');
  if (p.bg) { x.fillStyle = p.bg; x.fillRect(0, 0, c.width, c.height); } let f = (c.height / lines.length) * 0.74; const ff = (s) => { x.font = `700 ${s}px Fredoka, sans-serif`; }; ff(f); const mw = Math.max(...lines.map((l) => x.measureText(l).width)); if (mw > c.width * 0.9) f *= (c.width * 0.9) / mw; ff(f);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = p.color || '#2b2420'; lines.forEach((l, i) => x.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * f * 1.15 + f * 0.04)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function puffTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = rnd(4); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * 30, R = 16 + r() * 18, X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); }

// ------------------------------------------------------------------ buildings
// a roof plane: rows of slates or tiles laid as real overlapping courses. len(s) = width at distance s (0..S) from the ridge
function slope(k, mat, color, mtx, S, len, o = {}) {
  const keep = k.m; k.m = keep.clone().multiply(mtx); const th = o.th ?? 0.09;
  const slab = (h, y, mt, col) => { const g = new THREE.BoxGeometry(1, h, S), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = p.getZ(i) + S / 2; p.setXYZ(i, p.getX(i) * len(s), p.getY(i) + y, s); } g.computeVertexNormals(); k.add(mt, g, col, { grain: 2 }); };
  if (!/slate|tile|shingle/.test(mat)) { slab(mat === 'thatch' ? 0.34 : th, mat === 'thatch' ? 0.17 : th / 2, mat, color); k.m = keep; return; }
  slab(0.05, 0.025, 'wood', o.under || '#6b4e36');
  const ch = mat === 'tile' ? 0.34 : 0.26, n = Math.max(2, Math.round(S / ch)), c = S / n, T = tileOf(mat), r = k.r;
  for (let i = 0; i < n; i++) {
    const D = c * 1.25, t = mat === 'tile' ? 0.05 : 0.026, g = new THREE.BoxGeometry(1, t, D), p = g.attributes.position, uv = g.attributes.uv, z1 = (i + 1) * c + 0.02, u0 = Math.floor(r() * 8) / 8, tilt = (t * 1.5) / D;
    for (let v = 0; v < p.count; v++) { const z = p.getZ(v), s = Math.max(0, z1 + z - D / 2), X = p.getX(v) * len(Math.min(s, S)), f = clamp((z / D + 0.3) / 0.8, 0.01, 0.99); p.setXYZ(v, X, p.getY(v) + 0.05 + t / 2 + (z + D / 2) * tilt, s); uv.setXY(v, X / T + u0, 1 - ((i % 4) + f) / 4); }
    g.computeVertexNormals(); const l = 0.93 + r() * 0.12; k.add(mat, g, color, { uv: true, shade: () => l });
  }
  k.m = keep;
}
// roof over a w x d plan, eaves at y = 0. type: gable (ridge along x, or axis "z"), hip, pyramid, shed, flat
function roof(k, o) {
  const { w, d } = o, type = o.type || 'gable', mat = o.mat || 'slate', color = o.color || colorOf(mat), ov = o.over ?? 0.35, p = (o.pitch ?? 42) * RAD, cs = Math.cos(p), tan = Math.tan(p), cap = o.ridge || '#' + C(color).multiplyScalar(0.82).getHexString();
  if (type === 'flat') { k.box(/slate|tile|thatch/.test(mat) ? 'concrete' : mat, w + 0.1, 0.2, d + 0.1, 0, 0, 0, o.color); for (const s of [-1, 1]) { k.box(o.edge || 'plaster', w + 0.3, 0.55, 0.2, 0, 0, s * (d / 2 + 0.05), o.edgeColor); k.box(o.edge || 'plaster', 0.2, 0.55, d + 0.1, s * (w / 2 + 0.05), 0, 0, o.edgeColor); } return 0.2; }
  if (o.axis === 'z' && type !== 'pyramid') { let h; k.at([0, 0, 0], [0, 90, 0], () => { h = roof(k, { ...o, axis: 'x', w: d, d: w }); }); return h; }
  const basis = (dx, dz, apex, sl = p) => { const s = Math.sin(sl), c = Math.cos(sl), dn = new THREE.Vector3(dx * c, -s, dz * c), nn = new THREE.Vector3(dx * s, c, dz * s); return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(nn, dn), nn, dn).setPosition(...apex); };
  if (type === 'shed') { const H = d * tan; slope(k, mat, color, basis(0, 1, [0, H + ov * tan, -d / 2 - ov]), (d + 2 * ov) / cs, () => w + 2 * ov, o); return H; }
  if (type === 'pyramid' || type === 'hip') {
    const X = w / 2 + ov, Z = d / 2 + ov, L = type === 'hip' ? Math.max(0, w - d) : 0, H = (d / 2) * tan, p2 = Math.atan2(Z * tan, X - L / 2), S1 = Z / cs, S2 = (X - L / 2) / Math.cos(p2);
    for (const s of [-1, 1]) { slope(k, mat, color, basis(0, s, [0, H, 0]), S1, (q) => mix(L, 2 * X, q / S1), o); slope(k, mat, color, basis(s, 0, [(s * L) / 2, H, 0], p2), S2, (q) => (2 * Z * q) / S2, o); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.add('matte', limbGeo([[(a * L) / 2, H + 0.08, 0], [a * X, H - Z * tan + 0.08, b * Z]], 0.07, 8), cap); if (L) k.add('matte', limbGeo([[-L / 2, H + 0.09, 0], [L / 2, H + 0.09, 0]], 0.09, 8), cap); return H;
  }
  const H = (d / 2) * tan, S = (d / 2 + ov) / cs, L = w + 2 * (o.verge ?? ov * 0.7);
  for (const s of [-1, 1]) { const B = basis(0, s, [0, H, 0]); slope(k, mat, color, B, S, () => L, o); if (mat !== 'thatch') for (const e of [-1, 1]) { const keep = k.m; k.m = keep.clone().multiply(B); k.box('wood', 0.06, 0.2, S, e * (L / 2 + 0.01), -0.14, S / 2, o.barge || '#5d4634'); k.m = keep; } }
  if (mat === 'thatch') k.add('thatch', limbGeo([[-L / 2, H + 0.36, 0], [0, H + 0.4, 0], [L / 2, H + 0.36, 0]], 0.2, 12), cap);
  else { const n = Math.round(L / 0.45); for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(0.115, 0.125, L / n + 0.03, 12); g.rotateZ(PI / 2); g.scale(1, 0.8, 1); g.translate(-L / 2 + (L / n) * (i + 0.5), H + 0.09, 0); const l = 0.9 + k.r() * 0.2; k.add('matte', g, cap, { shade: () => l }); } }
  return H;
}
const opSize = (q) => [q.w ?? (q.type === 'window' ? 1 : 1.05), q.h ?? (q.type === 'window' ? 1.15 : 2.1)], opY = (q) => q.y ?? (q.type === 'window' ? 0.95 : 0);
// a wall facing +z (its face at z = 0, going back `t`), bottom at y = 0, with openings; gable = extra height of the triangle on top
function wall(k, o) {
  const { w, h } = o, t = o.t ?? 0.4, gb = o.gable || 0, mat = o.mat || 'stone', ops = o.openings || [], sh = new THREE.Shape(V2s([[-w / 2, 0], [w / 2, 0], [w / 2, h], ...(gb ? [[0, h + gb]] : []), [-w / 2, h]]));
  for (const q of ops) { const [W, H] = opSize(q), x = q.x || 0, y = Math.max(0.002, opY(q)), P = new THREE.Path(); P.moveTo(x - W / 2, y); if (q.arch) { P.lineTo(x - W / 2, y + H - W / 2); P.absarc(x, y + H - W / 2, W / 2, PI, 0, true); } else { P.lineTo(x - W / 2, y + H); P.lineTo(x + W / 2, y + H); } P.lineTo(x + W / 2, y); P.closePath(); sh.holes.push(P); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, -t); k.add(mat, g, o.color, { shade: (x, y) => 0.8 + 0.2 * st(0, 1.1, y) });
  for (const q of ops) k.at([q.x || 0, opY(q), 0], [0, 0, 0], () => opening(k, q, ...opSize(q), t, o, mat));
}
function opening(k, q, W, H, t, o, wallMat) {
  if (q.type === 'hole') return;
  const stone = (o.trim || (/stone|ashlar|cobble/.test(wallMat) ? 'stone' : 'wood')) === 'stone', fr = q.frame || o.frame || '#f1ebdd', zf = -Math.min(0.2, t * 0.5), arch = !!q.arch, tc = o.trimColor || (stone ? '#d3c8b2' : '#6b4a30'), top = arch ? H - W / 2 : H;
  if (arch) { const n = 9, R = W / 2 + 0.13; for (let i = 0; i < n; i++) { const a = PI * ((i + 0.5) / n); k.at([Math.cos(a) * R, top + Math.sin(a) * R, 0], [0, 0, a / RAD - 90], () => k.box(stone ? 'ashlar' : 'wood', (PI * R) / n - 0.01, 0.27, 0.2, 0, -0.135, -0.05, tc, 0.015)); } }
  else if (stone) k.box('ashlar', W + 0.5, 0.26, t * 0.6, 0, H, 0.045 - t * 0.3, tc, 0.02); else k.box('wood', W + 0.36, 0.2, 0.2, 0, H, -0.06, tc);
  if (stone) { const n = Math.max(2, Math.round(top / 0.34)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const b = i % 2 ? 0.2 : 0.32; k.box('ashlar', b, top / n - 0.012, 0.2, s * (W / 2 + b / 2), (i * top) / n + 0.006, -0.055, tc, 0.015); } } else for (const s of [-1, 1]) k.box('wood', 0.11, top, 0.14, s * (W / 2 + 0.055), 0, -0.045, tc);
  if (q.type === 'window') {
    k.box(stone ? 'ashlar' : 'wood', W + 0.3, 0.1, 0.34, 0, -0.1, 0, tc);
    let pane = new THREE.PlaneGeometry(W, H); pane.translate(0, H / 2, zf - 0.02); pane = pane.toNonIndexed(); k.env.roomUV(pane, k.r, false); k.add('window', pane, '#ffffff', { uv: true });
    for (const s of [-1, 1]) k.box('paint', 0.07, H, 0.07, s * (W / 2 - 0.035), 0, zf, fr); for (const y of [0, H - 0.07]) k.box('paint', W, 0.07, 0.07, 0, y, zf, fr); k.box('paint', 0.06, H, 0.075, 0, 0, zf, fr); const n = q.panes ?? (H > 0.9 ? 2 : 1); for (let i = 1; i <= n; i++) k.box('paint', W, 0.03, 0.05, 0, (H * i) / (n + 1) - 0.015, zf, fr);
    if (q.shutters) for (const s of [-1, 1]) k.at([s * (W / 2 + (stone ? 0.02 : 0.1)), 0, 0.075], [0, s * -(q.ajar ?? 9), 0], () => { const w = W / 2, x = (s * w) / 2; k.box('planks', w, H, 0.045, x, 0, 0, q.shutters, 0.008, { grain: 1 }); for (const y of [0.16, H - 0.26]) { k.box('paint', w - 0.05, 0.09, 0.03, x, y, 0.035, q.shutters); k.box('rubber', w * 0.7, 0.035, 0.015, x * 0.75, y + 0.03, 0.055, '#2a2826', 0); } });
    if (q.flowers) { k.box('planks', W + 0.1, 0.2, 0.22, 0, -0.12, 0.28, '#7a5638', 0.015, { grain: 0 }); flowers(k, W, 0.2, 0.1, 0.29, Array.isArray(q.flowers) ? q.flowers : ['#d8434e', '#f0a13c', '#f3ecdf', '#c9539b'], 26 * W); }
    if (q.bars) for (let i = 1; i < 5; i++) k.box('metal', 0.025, H, 0.025, -W / 2 + (W * i) / 5, 0, -0.04, '#2d2e31', 0);
    return;
  }
  // door: dark room behind, leaf on a hinge (open: degrees, or [{ t, a }])
  k.box('matte', W + 0.3, H + 0.3, 0.02, 0, -0.1, -t - 1.2, '#1d1916', 0); k.box('matte', W + 0.3, 0.02, 1.3, 0, 0, -t - 0.6, '#4a3a2c', 0); const dc = q.color || '#5f3f2a';
  const leaf = () => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0.02); sh.lineTo(W - 0.02, 0.02); if (arch) { sh.lineTo(W - 0.02, top); sh.absarc(W / 2 - 0.01, top, W / 2 - 0.01, 0, PI, false); } else { sh.lineTo(W - 0.02, H - 0.02); sh.lineTo(0, H - 0.02); } sh.closePath();
    k.add('planks', new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false, curveSegments: 14 }), dc, { grain: 1 }); for (const y of [0.35, top - 0.35]) k.box('metal', W * 0.72, 0.06, 0.02, W * 0.38, y, 0.07, '#33312f', 0.004);
    if (q.window) { k.box('paint', W * 0.5, W * 0.5, 0.03, W / 2, top - W * 0.62, 0.065, fr); k.box('gloss', W * 0.4, W * 0.4, 0.034, W / 2, top - W * 0.57, 0.067, '#39505c'); } k.add('metal', limbGeo([[W - 0.16, 0.98, 0.07], [W - 0.16, 1.03, 0.13], [W - 0.16, 1.13, 0.13], [W - 0.16, 1.18, 0.07]], 0.014, 8), '#b08a4a');
  };
  const op = q.open, dir = q.outward ? -1 : 1; k.at([-W / 2 + 0.01, 0, zf - 0.02], [0, 0, 0], () => k.group((g) => { if (Array.isArray(op)) k.anims.push((ts) => { g.rotation.y = sampleKeys(op, ts, { a: 0 }).a * RAD * dir; }); else if (op) g.rotation.y = op * RAD * dir; }, leaf));
  if (q.step !== false) k.box(stone ? 'ashlar' : 'concrete', W + 0.7, 0.16, 0.7, 0, -0.04, 0.25, '#bdb19b', 0.03);
}
function flowers(k, w, d, y, z, cols, n) { const r = k.r; for (let i = 0; i < n; i++) { const x = (r() - 0.5) * w, Z = z + (r() - 0.5) * d, Y = y + r() * 0.14; k.add('matte', new THREE.IcosahedronGeometry(0.05 + r() * 0.035, 0).translate(x, Y, Z), ['#4f7f33', '#659a3c', '#3f6c2c'][i % 3]); if (i % 2) k.add('matte', new THREE.IcosahedronGeometry(0.035 + r() * 0.025, 1).translate(x + 0.02, Y + 0.07, Z + 0.04), cols[Math.floor(r() * cols.length)]); } }
function house(k, o) {
  const w = o.w ?? 8, d = o.d ?? 6, h = o.h ?? 3, mat = o.wall || 'stone', color = o.color || colorOf(mat), t = o.t ?? (/stone|ashlar|cobble|log/.test(mat) ? 0.45 : 0.28), R = { type: 'gable', mat: 'slate', ...(o.roof || {}) }, tan = Math.tan((R.pitch ?? 42) * RAD), gab = R.type === 'gable';
  const gx = gab && R.axis !== 'z' ? (d / 2) * tan : 0, gz = gab && R.axis === 'z' ? (w / 2) * tan : 0, com = { t, mat, color, trim: o.trim, trimColor: o.trimColor, frame: o.frame };
  k.at([0, 0, d / 2], [0, 0, 0], () => wall(k, { ...com, w, h, gable: gz, openings: o.front || [{ type: 'door' }] })); k.at([0, 0, -d / 2], [0, 180, 0], () => wall(k, { ...com, w, h, gable: gz, openings: o.back }));
  for (const s of [-1, 1]) k.at([s * (w / 2 - 0.002), 0, 0], [0, s * 90, 0], () => wall(k, { ...com, w: d - 0.02, h, gable: gx, openings: s < 0 ? o.left : o.right })); if (R.type === 'shed') k.at([0, h, -d / 2], [0, 180, 0], () => wall(k, { ...com, w, h: d * tan }));
  if (o.corners !== false && /stone|cobble|plaster|brick/.test(mat)) { const c = (o.trim !== 'wood' && o.trimColor) || '#d3c8b2', n = Math.round(h / 0.36); for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < n; i++) { const a = i % 2 ? 0.5 : 0.3, b = i % 2 ? 0.3 : 0.5; k.box('ashlar', a, h / n - 0.014, b, sx * (w / 2 - a / 2 + 0.035), (i * h) / n, sz * (d / 2 - b / 2 + 0.035), c, 0.02); } }
  if (o.beams) { const c = typeof o.beams === 'string' ? o.beams : '#5a3d28', B = (x, y, z, W, H, D) => k.box('wood', W, H, D, x, y, z, c, 0.01); for (const s of [-1, 1]) { B(0, h - 0.18, s * (d / 2 + 0.01), w + 0.1, 0.18, 0.08); B(s * (w / 2 + 0.01), h - 0.18, 0, 0.08, 0.18, d + 0.1); for (const x of [-1, 1]) B(x * (w / 2 - 0.08), 0, s * (d / 2 + 0.012), 0.2, h, 0.09); } }
  let H = 0; k.at([0, h, 0], [0, 0, 0], () => { H = roof(k, { ...R, w, d }); });
  for (const c of [].concat(o.chimney === true ? {} : o.chimney || [])) {
    const x = c.x ?? w / 2 - 0.75, z = c.z ?? 0, top = h + H + (c.h ?? 1), cw = c.w ?? 0.8, cm = c.mat || (mat === 'plaster' ? 'brick' : mat), y0 = h - 0.2; k.box(cm, cw, top - y0, cw * 0.85, x, y0, z, c.color || (cm === mat ? color : undefined), 0.02); k.box('ashlar', cw + 0.2, 0.14, cw * 0.85 + 0.2, x, top, z, '#b5aa97', 0.03);
    for (const s of [-1, 1]) k.add('matte', new THREE.CylinderGeometry(0.1, 0.13, 0.34, 16).translate(x + s * cw * 0.2, top + 0.3, z), '#b5603f'); if (c.smoke !== false) smoke(k, { pos: [x, top + 0.45, z], ...(typeof c.smoke === 'object' ? c.smoke : {}) });
  }
  if (o.lamp) { const X = o.lampX ?? ((o.front || []).find((q) => q.type === 'door')?.x ?? 0) + 1.0, Z = d / 2, on = k.env.night > 0.3; k.add('metal', limbGeo([[X, 2.2, Z], [X, 2.4, Z + 0.16], [X, 2.28, Z + 0.3]], 0.02, 8), '#26272a'); k.box('metal', 0.2, 0.05, 0.2, X, 2.24, Z + 0.3, '#26272a'); k.box(on ? 'glow' : 'gloss', 0.15, 0.2, 0.15, X, 2.04, Z + 0.3, on ? '#ffcf80' : '#f3e4b8'); if (on) light(k, { pos: [X, 2.1, Z + 0.6], color: '#ffc67a' }); }
}

// ------------------------------------------------------------------ effects
let PUFF;
function smoke(k, p) { // rising puffs: chimneys, steam, dust, campfires
  PUFF ||= puffTex(); const g = new THREE.Group(), n = p.n ?? 13, H = p.h ?? 3.4, life = p.life ?? 6, size = p.r ?? 0.32, w = p.wind ?? 0.5, r = rnd(17), list = []; g.applyMatrix4(k.m.clone().multiply(new THREE.Matrix4().setPosition(...(p.pos || [0, 0, 0]))));
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: p.color || '#dcdad8', transparent: true, depthWrite: false, rotation: r() * 6 })); s.userData.noAO = true; s.userData.q = [r(), r()]; g.add(s); list.push(s); } k.g.add(g);
  k.anims.push((ts) => list.forEach((s, i) => { const a = md(ts / life + i / n, 1), [q, v] = s.userData.q; s.position.set(w * a * a * 3 + Math.sin(a * 7 + q * 6) * 0.16 * a, a * H, (v - 0.5) * a * 0.7); s.scale.setScalar(size * 2 * (0.6 + a * 3)); s.material.opacity = (p.opacity ?? 0.8) * st(0, 0.1, a) * (1 - st(0.35, 1, a)); }));
}
function light(k, p) { const L = new THREE.PointLight(p.color || '#ffd09a', (p.power ?? 1) * 30 * M * M * 0.42, (p.range ?? 12) * M, 1.8), b = L.intensity, h = new THREE.Object3D(); h.add(L); h.applyMatrix4(k.m.clone().multiply(new THREE.Matrix4().setPosition(...(p.pos || [0, 0, 0])))); k.g.add(h); if (p.flicker) k.anims.push((ts) => { L.intensity = b * (0.86 + 0.14 * Math.sin(ts * 17) * Math.sin(ts * 11.3 + 1)); }); }

// ------------------------------------------------------------------ shapes
const hullAt = (p) => { const [L, H, W] = num3(p.size || [5, 1.1, 1.8]); return (u, v, sd, q = 0) => { const bow = Math.pow(st(0.52, 1, u), 1.3), stern = p.double ? Math.pow(st(0.48, 0, u), 1.3) : 0.22 * st(0.3, 0, u), w = (W / 2) * (1 - bow) * (1 - stern), a = (v * PI) / 2, sheer = H * 0.28 * Math.pow(u * 2 - 1, 2); return [(u - 0.5) * L * (0.86 + 0.14 * v), Math.pow(1 - Math.cos(a), 0.9) * H + sheer * v, sd * Math.max(0, w * Math.pow(Math.sin(a), 0.6) - q)]; }; };
const facet = (g) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
const SHAPES = {
  box(k, p, m) { const [w, h, d] = num3(p.size); k.box(m, w, h, d, 0, 0, 0, p.color, p.round ?? 0.012, { opacity: p.opacity, grain: p.grain }); },
  wedge(k, p, m) { const [w, h, d] = num3(p.size), g = new THREE.ExtrudeGeometry(new THREE.Shape(V2s([[-d / 2, 0], [d / 2, 0], [-d / 2, h]])), { depth: w, bevelEnabled: false }); g.rotateY(-PI / 2); g.translate(w / 2, 0, 0); k.add(m, g, p.color, { opacity: p.opacity }); },
  prism(k, p, m) { const [w, h, d] = num3(p.size), g = new THREE.ExtrudeGeometry(new THREE.Shape(V2s([[-w / 2, 0], [w / 2, 0], [0, h]])), { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); k.add(m, g, p.color, { opacity: p.opacity }); },
  cylinder(k, p, m) { const r = p.r ?? 0.5, r2 = p.r2 ?? r, h = p.h ?? 1; let g = new THREE.CylinderGeometry(r2, r, h, p.sides ?? 40, 1); g.translate(0, h / 2, 0); if (p.sides && p.sides < 13) { g.rotateY(PI / p.sides); g = facet(g); } k.add(m, g, p.color, { opacity: p.opacity, uv: [2 * PI * Math.max(r, r2), h] }); },
  cone(k, p, m) { SHAPES.cylinder(k, { ...p, r2: p.r2 ?? 0.001 }, m); },
  ball(k, p, m) { const [a, b, c] = p.size ? num3(p.size).map((v) => v / 2) : [p.r ?? 0.5, p.r ?? 0.5, p.r ?? 0.5], g = new THREE.SphereGeometry(1, 40, 26, 0, 2 * PI, 0, p.half ? PI / 2 : PI); g.scale(a, b, c); k.add(m, g, p.color, { opacity: p.opacity, uv: [2 * PI * Math.max(a, c), PI * b] }); },
  rock(k, p, m) { const g = new THREE.IcosahedronGeometry(0.5, p.detail ?? 3), q = g.attributes.position, s = p.seed || 3, [w, h, d] = num3(p.size), v = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const n = 0.8 + 0.4 * (Math.sin(v.x * 7 + s) * Math.sin(v.y * 6 + s * 2) * Math.sin(v.z * 8 + s * 3) * 0.5 + 0.5) + 0.06 * Math.sin(v.x * 19 + s) * Math.sin(v.z * 17); q.setXYZ(i, v.x * n * w, v.y * n * h + h * 0.42, v.z * n * d); } k.add(m, facet(g), p.color, {}); },
  ring(k, p, m) { const r = p.r ?? 0.5, t = p.tube ?? 0.08, g = new THREE.TorusGeometry(r, t, 16, 48, (p.arc ?? 360) * RAD); g.translate(0, r + t, 0); k.add(m, g, p.color, { opacity: p.opacity, uv: [2 * PI * r, 2 * PI * t] }); },
  lathe(k, p, m) { const pts = p.smooth === false ? V2s(p.profile) : new THREE.SplineCurve(V2s(p.profile)).getPoints(48).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), R = Math.max(...pts.map((q) => q.x)), H = Math.abs(pts[pts.length - 1].y - pts[0].y); let g = new THREE.LatheGeometry(pts, p.sides ?? 48); if (p.smooth === false) g = facet(g); k.add(m, g, p.color, { opacity: p.opacity, uv: [2 * PI * R, Math.max(0.2, H)] }); },
  extrude(k, p, m) { const pts = p.smooth ? new THREE.CatmullRomCurve3(p.points.map((q) => new THREE.Vector3(q[0], q[1], 0)), true).getPoints(p.points.length * 10) : V2s(p.points), sh = new THREE.Shape(pts.map((q) => new THREE.Vector2(q.x, q.y))); for (const h of p.holes || []) sh.holes.push(new THREE.Path(V2s(h))); const D = p.depth ?? 0.1, b = Math.min(p.bevel ?? 0, D / 2.2), g = new THREE.ExtrudeGeometry(sh, { depth: D - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 20 }); g.translate(0, 0, -D / 2 + b); k.add(m, g, p.color, { opacity: p.opacity, grain: p.grain }); },
  limb(k, p, m) { const g = limbGeo(p.path, p.r, p.sides ?? 16, p.squash ?? 1); k.add(m, g, p.color, { opacity: p.opacity, uv: [2 * PI * g.userData.R, g.userData.L] }); },
  hull(k, p, m) { // boat hull, bow towards +x: size [length, height, beam]
    const [L, H] = num3(p.size || [5, 1.1, 1.8]), at = hullAt(p), n = 36, s = 12, pos = [], idx = [], strip = (g, c, mt = m) => k.add(mt, g, c, { grain: 0 });
    for (const sd of [-1, 1]) for (const q of [0, 0.06]) { const o = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= s; j++) { const P = at(i / n, j / s, sd, q); if (q) P[1] = Math.max(P[1], H * 0.2); pos.push(...P); } for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const a = o + i * (s + 1) + j, b = a + s + 1; if ((sd > 0) !== q > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); strip(g, p.color);
    for (const sd of [-1, 1]) { const pts = []; for (let i = 0; i <= 14; i++) pts.push(at(i / 14, 1, sd)); k.add('wood', limbGeo(pts, 0.045, 8), p.rail || '#6b4a30'); }
    if (!p.double) { const e = [1, 0.8, 0.6, 0.4, 0.2, 0].map((v) => at(0, v, 1)), g2 = new THREE.ExtrudeGeometry(new THREE.Shape(V2s([...e.map((a) => [a[2], a[1]]), ...e.slice(0, 5).reverse().map((a) => [-a[2], a[1]])])), { depth: 0.07, bevelEnabled: false }); g2.rotateY(-PI / 2); g2.translate(-L * 0.455, 0, 0); strip(g2, p.color); }
    if (p.deck !== false) { const pts = []; for (let i = 1; i < 18; i++) { const a = at(i / 18, 0.75, 1, 0.04); pts.push([a[0], a[2]]); } const g3 = new THREE.ExtrudeGeometry(new THREE.Shape(V2s([...pts, ...pts.map((a) => [a[0], -a[1]]).reverse()])), { depth: 0.04, bevelEnabled: false }); g3.rotateX(-PI / 2); g3.translate(0, H * (p.deckAt ?? 0.45), 0); strip(g3, p.deckColor || '#a97d52', 'planks'); }
  },
  wheel(k, p, m) { const r = p.r ?? 0.5, t = p.w ?? 0.12, n = p.spokes ?? 8, g = new THREE.TorusGeometry(r - t * 0.4, t * 0.4, 10, 48); g.scale(1, 1, 1.2); k.add(m, g, p.color); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; k.add(m, limbGeo([[0, 0, 0], [Math.cos(a) * (r - t * 0.5), Math.sin(a) * (r - t * 0.5), 0]], t * 0.17, 8), p.spokeColor || p.color); } const h = new THREE.CylinderGeometry(t * 0.6, t * 0.6, t * 1.5, 20); h.rotateX(PI / 2); k.add(m, h, p.hubColor || p.color); },
  text(k, p) { const [w, h] = p.size || [2, 0.5], t = textTex(p, w, h), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), p.glow ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : new THREE.MeshStandardMaterial({ map: t, transparent: !p.bg, roughness: 0.7, alphaTest: p.bg ? 0 : 0.02 })); if (p.glow) q.material.color.setScalar(p.glow === true ? 1.5 : p.glow); if (!p.bg) q.userData.noAO = true; q.applyMatrix4(k.m.clone().multiply(new THREE.Matrix4().setPosition(0, h / 2, 0))); k.g.add(q); },
  stairs(k, p, m) { const [w, h, d] = num3(p.size), n = p.n ?? Math.max(2, Math.round(h / 0.18)); for (let i = 0; i < n; i++) k.box(m, w, (h * (i + 1)) / n, d / n + 0.01, 0, 0, d / 2 - (d * (i + 0.5)) / n, p.color, 0.015); },
  fence(k, p, m) { const L = p.w ?? 4, h = p.h ?? 1, pk = p.style === 'pickets', n = Math.max(1, Math.round(L / (p.gap ?? (pk ? 0.16 : 1.8)))); for (let i = 0; i <= n; i++) { const x = -L / 2 + (L * i) / n; if (pk) k.add(m, new THREE.ExtrudeGeometry(new THREE.Shape(V2s([[-0.045, 0], [0.045, 0], [0.045, h - 0.06], [0, h], [-0.045, h - 0.06]])), { depth: 0.025, bevelEnabled: false }).translate(x, 0, 0.02), p.color); else k.box(m, 0.12, h * 1.1, 0.12, x, 0, 0, p.color); } for (const y of [0.3, 0.75]) k.box(m, L, pk ? 0.07 : 0.11, 0.04, 0, h * y, 0, p.color); },
  roof(k, p) {
    const [w, , d] = p.size ? num3(p.size) : [p.w ?? 4, 0, p.d ?? 4], r = (p.r ?? w / 2) + (p.over ?? 0.25); if (p.type !== 'cone' && p.type !== 'dome') return roof(k, { ...p, w, d });
    const mt = p.mat || 'slate', H = p.h ?? r * 1.6, T = tileOf(mt), g = p.type === 'cone' ? new THREE.CylinderGeometry(0.01, r, H, 48, 24).translate(0, H / 2, 0) : new THREE.SphereGeometry(1, 48, 24, 0, 2 * PI, 0, PI / 2).scale(r, H, r), uv = g.attributes.uv, a = Math.max(1, Math.round((2 * PI * r) / T)), b = Math.hypot(r, H) / T; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b);
    k.add(mt, g, p.color, { uv: true }); if (p.tip !== false) k.add('gold', limbGeo([[0, H - 0.05, 0], [0, H + 0.4, 0]], 0.03, 8), p.tip);
  },
  wall(k, p, m) { wall(k, { ...p, mat: m, w: p.w ?? 4, h: p.h ?? 2.8 }); },
  house(k, p) { house(k, p); }, smoke(k, p) { smoke(k, { ...p, pos: [0, 0, 0] }); }, light(k, p) { light(k, { ...p, pos: [0, 0, 0] }); },
  flowers(k, p) { const [w, , d] = num3(p.size); flowers(k, w, d, 0.02, 0, p.colors || ['#d8434e', '#f0c93a', '#f3ecdf', '#8d7bd0'], p.n ?? Math.round(40 * w * d)); },
  flag(k, p) { const [w, h] = p.size || [1.6, 1], cols = [].concat(p.colors || p.color || '#c8443c'), n = cols.length; k.group((g) => { const list = cols.map((c, i) => { const q = new THREE.PlaneGeometry(w, h / n, 24, 2); q.translate(w / 2, h - (h / n) * (i + 0.5), 0); const s = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })); s.castShadow = true; g.add(s); return s; }); k.anims.push((ts) => list.forEach((s) => { const a = s.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, (Math.sin((x * 4) / Math.max(1, w / 1.6) - ts * 6) * 0.09 * x)); } a.needsUpdate = true; s.geometry.computeVertexNormals(); })); }, () => {}); },
  tree(k, p) { const g = new THREE.Group(); plant(g, p.kind || 'tree', [{ x: 0, y: 0, z: 0, s: 1, v: p.variant ?? 0 }]); g.traverse((o) => { o.userData.shared = true; }); const h = new THREE.Group(); h.add(g); g.scale.setScalar(1 / M); h.applyMatrix4(k.m); k.g.add(h); },
};
export const SHAPE_NAMES = [...Object.keys(SHAPES), 'animal', 'group'];
const DEF_MAT = { hull: 'planks', wall: 'stone', fence: 'wood', wheel: 'wood', rock: 'rock', stairs: 'stone' };

function place(k, p, models, depth = 0) {
  if (depth > 8) return; const ref = p.model ? models[p.model] : null, sh = ref ? null : p.shape || (p.parts ? 'group' : p.model || 'box'), kids = ref ? ref.parts : p.parts, rot = p.rot || [0, p.ry || 0, 0], mv = p.spin || p.swing || p.bob || p.move;
  const draw = () => { if (kids) kids.forEach((q) => place(k, q, models, depth + 1)); else if (sh === 'animal') animal(k, p); else if (SHAPES[sh]) SHAPES[sh](k, p, p.mat || DEF_MAT[sh] || 'paint'); else console.warn('unknown shape', sh, 'use one of', SHAPE_NAMES.join(', ')); };
  const S = p.scale ?? 1, one = (o, r) => k.at(o, r, () => (mv ? k.group((g) => k.anims.push(animate(g, p)), draw) : draw()), S), P = p.pos || [0, 0, 0]; let list = [[P, rot]];
  const J = p.jitter ? (a) => a.map((v, i) => v + (k.r() - 0.5) * 2 * num3(p.jitter)[i]) : (a) => a;
  if (p.repeat) { const { n, step = [1, 0, 0], turn = 0 } = p.repeat; list = Array.from({ length: n }, (_, i) => [J(P.map((v, a) => v + step[a] * i)), [rot[0], rot[1] + turn * i, rot[2]]]); }
  if (p.around) { const { n, r, arc = 360, face = true } = p.around; list = Array.from({ length: n }, (_, i) => { const a = (arc * i) / (arc % 360 ? Math.max(1, n - 1) : n); return [J([P[0] + Math.sin(a * RAD) * r, P[1], P[2] + Math.cos(a * RAD) * r]), [rot[0], rot[1] + (face ? a : 0), rot[2]]]; }); }
  for (const [o, r] of list) { one(o, r); if (p.mirror) { const f = [1, 1, 1]; f[p.mirror === 'z' ? 2 : 0] = -1; const keep = k.m; k.m = keep.clone().multiply(new THREE.Matrix4().makeScale(...f)); one(o, r); k.m = keep; } }
}
function animate(g, p) { // motion of a part around its own `pos`
  const B = g.userData.base, e = new THREE.Euler(), q = new THREE.Quaternion(), ax = { x: 0, y: 1, z: 2 };
  return (ts) => {
    const r = [0, 0, 0], o = [0, 0, 0]; let s = 1; if (p.spin) p.spin.forEach((v, i) => { r[i] += v * ts; });
    for (const w of [].concat(p.swing || [])) r[ax[w.axis || 'x']] += (w.amp ?? 20) * Math.sin((ts / (w.period ?? 1.5) + (w.phase ?? 0)) * 2 * PI) + (w.mid ?? 0); if (p.bob) o[1] += (p.bob.amp ?? 0.05) * Math.sin((ts / (p.bob.period ?? 2) + (p.bob.phase ?? 0)) * 2 * PI);
    if (p.move) { const m = sampleKeys(p.move, ts, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 }); o[0] += m.x; o[1] += m.y; o[2] += m.z; r[0] += m.rx; r[1] += m.ry; r[2] += m.rz; s = m.scale; }
    q.setFromEuler(e.set(r[0] * RAD, r[1] * RAD, r[2] * RAD, 'YXZ')); g.quaternion.copy(B.q).multiply(q); g.position.set(...o).multiply(B.s).applyQuaternion(B.q).add(B.p); g.scale.copy(B.s).multiplyScalar(Math.max(0.0001, s));
  };
}
// animals: parts with `walk` swing while the layer moves (0 still, 1 walk, 2 run) and idle a little when still
function animal(k, p) {
  const want = { stand: 0, walk: 1, run: 2 }[p.gait];
  for (const q of animalParts(p)) {
    if (!q.walk) { place(k, q, {}); continue; } const { walk: w, pos, rot, ...rest } = q, X = new THREE.Vector3(...(w.axis || [1, 0, 0])), t = new THREE.Quaternion();
    k.at(pos || [0, 0, 0], rot || [0, 0, 0], () => k.group((g) => { const B = g.userData.base.q.clone(); k.anims.push((ts, go) => { const m = want ?? go, run = m > 1.5, a = (w.amp ?? 24) * (run ? 1.5 : 1) * Math.min(1, m) * Math.sin((ts * (w.rate ?? 1.5) * (run ? 1.8 : 1) + (w.phase ?? 0)) * 2 * PI) + (w.idle || 0) * Math.sin(ts * (w.idleRate ?? 1.4) * 2 * PI + (w.phase || 0)); g.quaternion.copy(B).multiply(t.setFromAxisAngle(X, a * RAD)); }); }, () => place(k, rest, {})));
  }
}

// d = the layer; models = spec.models (reusable definitions); env = { night, windows(), roomUV }
export function makeBuild(d, env, models = {}) {
  const k = new Kit(d, env), def = models[d.model], { x, y, z, ry, rx, rz, scale, move, at, until, id, model, ...rest } = d;
  const parts = def ? def.parts : d.model !== 'build' ? [{ ...rest, shape: d.model }] : d.parts || []; parts.forEach((p) => place(k, p, models)); k.close();
  k.root.scale.setScalar(M * (def?.scale ?? 1)); const g = new THREE.Group(); g.add(k.root);
  const pace = (ts) => { if (!d.move) return 0; const a = sampleKeys(d.move, ts - 0.04, { x: 0, z: 0 }), b = sampleKeys(d.move, ts + 0.04, { x: 0, z: 0 }), v = Math.hypot(b.x - a.x, b.z - a.z) / 0.08 / M; return v < 0.08 ? 0 : v > 3.2 ? 2 : 1; };
  const update = ({ ts = 0 } = {}) => { const go = k.anims.length ? pace(ts) : 0; for (const f of k.anims) f(ts, go); }; update();
  return { group: g, update, footprint() { g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse((o) => { if (o.isMesh) b.expandByObject(o); }); return { x0: b.min.x / M, x1: b.max.x / M, z0: b.min.z / M, z1: b.max.z / M, h: b.max.y / M }; } };
}
