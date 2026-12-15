// nature.js — sky, terrain, vegetation and water for the real 3D worlds.
// Everything is procedural geometry (leaves and grass are real triangles, not alpha cards), so it antialiases,
// casts true shadows and works with the ambient-occlusion and depth passes.
// Lengths here are metres; they are scaled by M when they enter the scene.
import * as THREE from 'three';

export const M = 2.6;
export const rnd = (seed) => { let a = seed >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const C = (h) => new THREE.Color(h);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ noise (JS and GLSL)
const hash2 = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 5) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x, y); t += a; a *= 0.5; const nx = x * 1.6 + y * 1.2, ny = -x * 1.2 + y * 1.6; x = nx + 17.3; y = ny - 9.1; } return s / t; }
function ridged(x, y, oct = 6) { let s = 0, a = 0.5, t = 0, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(vnoise(x, y) * 2 - 1); n *= n; s += a * n * w; t += a; w = clamp(n * 1.6); a *= 0.5; const nx = x * 1.6 + y * 1.2, ny = -x * 1.2 + y * 1.6; x = nx + 5.7; y = ny + 3.1; } return s / t; }

export const GLSL_NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vno(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm4(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vno(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=0.5; } return s/0.9375; }
float fbm6(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<6;i++){ s+=a*vno(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=0.5; } return s/0.984; }
`;

export const TIME = { value: 0 }; // seconds of video: wind, water and clouds follow it

// ------------------------------------------------------------------ sky: gradient, sun, illustrated cumulus, stars
export function makeSky(sky, light, sunDir, opts = {}) {
  const night = light.night ?? 0;
  const sunC = C(light.sun3d?.color || '#fff0d8');
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      top: { value: C(sky.top) }, horizon: { value: C(sky.horizon) }, ground: { value: C(opts.ground || '#8f8a80') }, sunC: { value: sunC }, sunD: { value: sunDir.clone() },
      cover: { value: opts.cover ?? sky.cover ?? 0.5 }, time: TIME, night: { value: night }, stars: { value: Math.max(night, opts.stars ?? 0) }, seed: { value: (opts.seed || 7) * 3.17 }, clouds: { value: opts.clouds === false ? 0 : 1 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: GLSL_NOISE + `
      uniform vec3 top, horizon, ground, sunC, sunD; uniform float cover, time, night, stars, seed, clouds; varying vec3 vP;
      void main(){
        vec3 d = normalize(vP); float h = d.y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.62, h), 0.72)) : mix(horizon, ground, smoothstep(0.0, -0.12, h));
        float s = max(dot(d, sunD), 0.0);
        c += sunC * (pow(s, 6.0) * 0.10 + pow(s, 60.0) * 0.28) * (1.0 - night * 0.8);
        c = mix(c, sunC * (night > 0.5 ? 1.0 : 2.2), smoothstep(0.99935, 0.9996, s));
        if (stars > 0.01 && h > 0.0) { vec2 q = d.xz / (h + 0.35) * 90.0; vec2 i = floor(q); float st = h21(i); vec2 f = fract(q) - 0.5 - 0.3 * (vec2(h21(i + 3.0), h21(i + 9.0)) - 0.5); c += stars * step(0.965, st) * smoothstep(0.13, 0.0, length(f)) * (0.5 + 0.5 * h21(i + 5.0)) * smoothstep(0.02, 0.25, h); }
        if (clouds > 0.5 && h > 0.005) {
          vec3 lit = mix(vec3(1.0), sunC, 0.35) * mix(1.04, 0.16, night), shade = mix(horizon, top, 0.45) * 0.88 + 0.05 * (1.0 - night);
          // overhead layer
          vec2 uv = d.xz / (h + 0.16) * 0.95 + seed + vec2(time * 0.004, 0.0);
          float warp = fbm4(uv * 1.7 + 4.0); float n = fbm6(uv * 1.25 + warp * 0.55), th = mix(0.72, 0.38, cover);
          float den = smoothstep(th, th + 0.13, n), thick = smoothstep(th, th + 0.34, n);
          float n2 = fbm6((uv + sunD.xz * 0.10) * 1.25 + warp * 0.55);
          float li = clamp(0.62 + (n - n2) * 3.4 - thick * 0.34, 0.0, 1.0); li = mix(li, floor(li * 4.0 + 0.5) / 4.0, 0.35);
          c = mix(c, mix(shade, lit, li), den * smoothstep(0.05, 0.28, h) * 0.95);
          // cumulus bank standing on the horizon
          float az = atan(d.x, -d.z); vec2 b = vec2(az * 3.4 + seed, h * 8.5);
          float prof = fbm4(vec2(az * 2.3 + seed * 1.7, 2.0)) * mix(0.10, 0.36, cover) ;
          float pn = fbm6(b * 1.9 + vec2(time * 0.006, 0.0)); float body = prof * (0.45 + pn * 0.95) - (h - 0.02);
          float m = smoothstep(0.0, 0.016, body) * smoothstep(0.0, 0.05, h);
          float bl = clamp(0.40 + (pn - fbm6(b * 1.9 + vec2(sunD.x, 0.55) * 0.22 + vec2(time * 0.006, 0.0))) * 3.0 + h * 1.6, 0.0, 1.0); bl = mix(bl, floor(bl * 4.0 + 0.5) / 4.0, 0.4);
          c = mix(c, mix(mix(shade, horizon, 0.35), lit, bl), m * 0.88 * smoothstep(0.0, 0.09, h));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); s.renderOrder = -1e6; s.frustumCulled = false; s.userData.noAO = true;
  return s;
}

// reflections and ambient light taken from this very sky (plus a rough skyline), so glass and paint mirror the world they are in
const envCache = new Map();
export function skyEnvironment(renderer, sky, light, sunDir, kind, ground) {
  const key = JSON.stringify([sky, light.sun3d, light.night, kind, ground]);
  if (envCache.has(key)) return envCache.get(key);
  const sc = new THREE.Scene(); sc.add(makeSky(sky, light, sunDir, { ground }));
  const add = (g, color, x, y, z) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); sc.add(m); };
  const dim = 1 - (light.night ?? 0) * 0.85, tint = (h) => C(h).multiplyScalar(dim * 0.7);
  const r = rnd(4);
  if (kind === 'town') for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.93 || Math.abs(Math.sin(a)) > 0.97) continue; add(new THREE.BoxGeometry(6, 6 + r() * 7, 6), tint(['#9a5a44', '#7d4a3c', '#cbb898', '#8c5b48'][i % 4]), Math.sin(a) * 26, 2, Math.cos(a) * 26); }
  else if (kind !== 'beach' && kind !== 'desert') for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; add(new THREE.SphereGeometry(3 + r() * 2, 10, 8), tint(kind === 'snow' ? '#8fa0ac' : '#4d6b38'), Math.sin(a) * 30, 0, Math.cos(a) * 30); }
  const pm = new THREE.PMREMGenerator(renderer), prev = renderer.getRenderTarget(), ac = renderer.autoClear;
  renderer.autoClear = true;
  const tex = pm.fromScene(sc, 0.012, 0.1, 200).texture; renderer.autoClear = ac; renderer.setRenderTarget(prev); pm.dispose();
  envCache.set(key, tex); return tex;
}

// ------------------------------------------------------------------ material helpers
// large soft stains and tone changes in world space, so no surface is one flat colour (hand-painted feel)
export function weather(mat, amt = 0.18, scale = 0.35, fine = 0.08) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 wq = vec4(transformed, 1.0); vec3 nq = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;
        #endif
          vWp = (modelMatrix * wq).xyz; vWn = mat3(modelMatrix) * nq; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 an = abs(vWn); vec2 q = an.y > max(an.x, an.z) ? vWp.xz : (an.x > an.z ? vWp.zy : vWp.xy);
          float a = fbm4(q * ${(scale / M).toFixed(4)}), b = vno(q * ${(9 / M).toFixed(3)});
          diffuseColor.rgb *= 1.0 + ${amt.toFixed(3)} * (a - 0.5) * 2.0 + ${fine.toFixed(3)} * (b - 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.0, 0.9), smoothstep(0.5, 0.8, a) * ${Math.min(1, amt * 3).toFixed(3)}); }`);
  };
  mat.customProgramCacheKey = () => `weather${amt}|${scale}|${fine}`;
  return mat;
}
// foliage: sways in the wind, keeps its soft volume normals on both faces and lets some light through
function foliage(opts = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.rough ?? 0.78, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = TIME;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wv; uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
          float g = sin(uT * 1.5 + ip.x * 0.21 + ip.z * 0.17) + 0.5 * sin(uT * 3.7 + ip.x * 0.9 + position.x * 1.3 + position.y);
          transformed.x += wv * g * ${(opts.wind ?? 0.04).toFixed(3)}; transformed.z += wv * g * ${((opts.wind ?? 0.04) * 0.5).toFixed(3)}; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { float back = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 2.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.15, 0.5) * directionalLights[0].color * (0.035 + 0.10 * back); }
        #endif`);
  };
  mat.customProgramCacheKey = () => `foliage${opts.wind}`;
  return mat;
}
let FM;
export function floraMaterials() {
  if (!FM) FM = {
    leaf: foliage({ wind: 0.035 }), grass: foliage({ wind: 0.05, rough: 0.9 }),
    bark: weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 0.3, 2.5, 0.5),
    rock: weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), 0.35, 0.9, 0.3),
  };
  return FM;
}

// ------------------------------------------------------------------ triangle builder
class Tris {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; }
  v(p, n, c, w = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.w.push(w); }
  geo(geo, color, f = null, w = 0) { // add a three geometry, tinted; f(x,y,z) -> brightness
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, col = C(color);
    for (let i = 0; i < p.count; i++) { const k = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : 1; this.v([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], [col.r * k, col.g * k, col.b * k], w); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('wv', new THREE.Float32BufferAttribute(this.w, 1));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.p.length / 3) * 2), 2));
    g.scale(M, M, M); return g;
  }
}
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const onSphere = (r) => { const y = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; };
function limb(T, a, b, r0, r1, color, seg = 7) { // tapered cylinder between two points
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a[0], a[1], a[2]);
  T.geo(g, color);
}
function leafTri(T, r, p, n, size, col, k, w) { // a small folded leaf (2 triangles) at p, roughly facing n
  const t = onSphere(r), u = norm([t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]);
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], tilt = (r() - 0.5) * 0.9;
  const at = (a, b, c) => [p[0] + (u[0] * a + v[0] * b + n[0] * c) * size, p[1] + (u[1] * a + v[1] * b + n[1] * c) * size, p[2] + (u[2] * a + v[2] * b + n[2] * c) * size];
  const c = [col.r * k, col.g * k, col.b * k], tip = at(0.9, 0, tilt), base = at(-0.9, 0, -tilt), l = at(0, 0.5, 0.1), q = at(0, -0.5, 0.1);
  T.v(base, n, c, w); T.v(q, n, c, w); T.v(tip, n, c, w); T.v(base, n, c, w); T.v(tip, n, c, w); T.v(l, n, c, w);
}

// a tree species = { wood: geometry, leaf: geometry }; q = 1 near, 0 far (few big leaves)
export function broadleaf(seed, pal, q = 1, shape = {}) {
  const r = rnd(seed), W = new Tris(), T = new Tris(), H = shape.h ?? 2.5, R = shape.r ?? 2.0, bark = shape.bark || '#6d5644';
  const lean = [(r() - 0.5) * 0.3, H, (r() - 0.5) * 0.3];
  limb(W, [0, -0.2, 0], [lean[0] * 0.5, H * 0.5, lean[2] * 0.5], 0.21, 0.15, bark, q ? 10 : 5); limb(W, [lean[0] * 0.5, H * 0.5, lean[2] * 0.5], lean, 0.15, 0.12, bark, q ? 10 : 5);
  if (q) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + r(); limb(W, [0, 0.16, 0], [Math.cos(a) * 0.36, -0.08, Math.sin(a) * 0.36], 0.12, 0.04, bark, 5); }
  const N = q ? 21 : 11, cl = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2.4 + r() * 0.8, y = (i + 0.5) / N, rad = R * Math.sin(Math.PI * (0.24 + y * 0.66)) * (0.55 + 0.6 * r());
    cl.push([lean[0] + Math.cos(a) * rad, H + 0.1 + y * R * (shape.tall ?? 1.55), lean[2] + Math.sin(a) * rad, R * (0.25 + r() * 0.24)]);
  }
  cl.push([lean[0], H + R * 0.75, lean[2], R * 0.55]);
  const cy = H + R * 0.75, top = H + R * ((shape.tall ?? 1.55) + 0.4), cols = pal.map(C), dark = cols[0].clone().multiplyScalar(0.42);
  cl.forEach((c, ci) => {
    if (q && ci < N && ci % 2 === 0) limb(W, lean, [c[0], c[1], c[2]], 0.08, 0.025, bark, 5);
    T.geo(new THREE.IcosahedronGeometry(c[3] * 0.8, q === 1 ? 2 : 1).translate(c[0], c[1], c[2]), '#' + dark.getHexString());
    const n = Math.round((q === 1 ? 640 : q ? 300 : 46) * (ci === N ? 1.6 : 1)), size = q === 1 ? 0.1 : q ? 0.143 : 0.38, base = cols[Math.floor(r() * cols.length)];
    for (let i = 0; i < n; i++) {
      const d = onSphere(r), rr = c[3] * (0.8 + r() * 0.3), p = [c[0] + d[0] * rr, c[1] + d[1] * rr * 0.86, c[2] + d[2] * rr];
      const nn = norm([d[0] * 0.6 + (p[0] - lean[0]) * 0.28, d[1] * 0.6 + (p[1] - cy) * 0.28 + 0.12, d[2] * 0.6 + (p[2] - lean[2]) * 0.28]);
      const k = (0.5 + 0.6 * clamp((p[1] - H) / (top - H)) + 0.16 * d[1]) * (0.82 + r() * 0.34);
      leafTri(T, r, p, nn, size * (0.7 + r() * 0.6), r() < 0.2 ? cols[Math.floor(r() * cols.length)] : base, k, 0.5 + r() * 0.5);
    }
  });
  return { wood: W.build(), leaf: T.build() };
}
export function conifer(seed, pal, q = 1, shape = {}) {
  const r = rnd(seed), W = new Tris(), T = new Tris(), H = shape.h ?? 7.5, R = shape.r ?? 1.6, cols = pal.map(C), snow = C('#d6e2ee');
  limb(W, [0, -0.2, 0], [0, H * 0.95, 0], 0.18, 0.02, '#5a4536', q ? 9 : 5);
  const y0 = H * 0.13, lay = q ? 19 : 9;
  for (let i = 0; i < lay; i++) {
    const f = i / lay, y = y0 + (H - y0) * f, rad = R * Math.pow(1 - f, 0.85) + 0.1, nb = Math.max(5, Math.round((q ? 15 : 8) * (1 - f * 0.6)));
    const cone = new THREE.ConeGeometry(rad * 0.7, (H / lay) * 1.9, q ? 10 : 6, 1, true); cone.translate(0, y + H / lay * 0.5, 0); T.geo(cone, '#' + cols[0].clone().multiplyScalar(0.36).getHexString());
    for (let b = 0; b < nb; b++) {
      const a = (b / nb) * 6.283 + i * 1.1 + r() * 0.3, L = rad * (0.85 + r() * 0.3), ca = Math.cos(a), sa = Math.sin(a), n = q ? 15 : 4, col = cols[Math.floor(r() * cols.length)];
      for (let j = 0; j < n; j++) {
        const s = (j + 0.6) / n, px = ca * L * s, pz = sa * L * s, py = y - s * s * L * 0.34 + 0.1, wd = (q ? 0.34 : 0.75) * (1.15 - s) * Math.sqrt(L) + 0.06;
        const k = (0.5 + 0.55 * s) * (0.72 + 0.4 * f) * (0.85 + r() * 0.3), nn = norm([ca * 0.6, 0.75, sa * 0.6]);
        for (const sd of [-1, 1]) {
          const sn = shape.snow && r() < shape.snow * (0.5 + 0.5 * s), cc = sn ? snow : col, kk = sn ? 0.82 + 0.18 * k : k, c = [cc.r * kk, cc.g * kk, cc.b * kk];
          const ex = px - sa * wd * sd + ca * wd * 0.75, ez = pz + ca * wd * sd + sa * wd * 0.75, t = L / n * 0.85;
          T.v([px - ca * t, py, pz - sa * t], nn, c, s); T.v([ex, py - wd * 0.35, ez], nn, c, s); T.v([px + ca * t, py + 0.02, pz + sa * t], nn, c, s);
        }
      }
    }
  }
  return { wood: W.build(), leaf: T.build() };
}
export function palm(seed, q = 1) {
  const r = rnd(seed), W = new Tris(), T = new Tris(), H = 5.2 + r() * 1.6, bend = 1 + r() * 0.9, col = ['#5f8f35', '#79a53f', '#4c7c30'].map(C), S = 12;
  let prev = [0, -0.2, 0]; for (let i = 1; i <= S; i++) { const f = i / S, p = [bend * f * f, H * f, 0]; limb(W, prev, p, 0.17 - f * 0.06 + 0.02, 0.14 - f * 0.06, i % 2 ? '#8a7259' : '#7a634c', 9); prev = p; }
  for (let i = 0; i < 4; i++) T.geo(new THREE.SphereGeometry(0.13, 10, 8).translate(prev[0] + Math.cos(i * 1.6) * 0.18, prev[1] - 0.12, Math.sin(i * 1.6) * 0.18), '#6b4a2c');
  for (let b = 0; b < 17; b++) {
    const a = (b / 17) * 6.283 * 2 + r() * 0.3, up = 0.25 + r() * 0.8 - (b > 10 ? 0.4 : 0), L = 2.3 + r() * 0.6, ca = Math.cos(a), sa = Math.sin(a), n = q ? 34 : 14, cc = col[b % 3];
    const at = (s) => [prev[0] + ca * L * s * (1 - 0.15 * s), prev[1] + up * L * s - 1.15 * L * s * s * 0.75, sa * L * s * (1 - 0.15 * s)];
    for (let j = 1; j < n; j++) {
      const s = j / n, p = at(s), p2 = at(Math.min(1, s + 1.1 / n)), w = 0.62 * Math.sin(Math.PI * Math.pow(s, 0.6) * 0.94) + 0.05, k = 0.65 + 0.45 * s * r() + 0.2;
      for (const sd of [-1, 1]) { const c = [cc.r * k, cc.g * k, cc.b * k], nn = norm([-ca * 0.2 - sa * sd * 0.3, 1, -sa * 0.2 + ca * sd * 0.3]);
        T.v(p, nn, c, s); T.v([p[0] - sa * w * sd + ca * w * 0.55, p[1] - w * 0.5, p[2] + ca * w * sd + sa * w * 0.55], nn, c, s * 1.3); T.v(p2, nn, c, s); }
    }
  }
  return { wood: W.build(), leaf: T.build() };
}
export function cactus(seed) {
  const r = rnd(seed), W = new Tris(), T = new Tris(), col = C('#5d8a4c');
  const tube = (pts, rad) => {
    const cu = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cu, 22, rad, 22), p = g.attributes.position, n = g.attributes.normal, cc = [];
    for (let i = 0; i < p.count; i++) { const rib = (i % 23) % 2; p.setXYZ(i, p.getX(i) - n.getX(i) * rib * rad * 0.2, p.getY(i) - n.getY(i) * rib * rad * 0.2, p.getZ(i) - n.getZ(i) * rib * rad * 0.2); cc.push(rib ? 0.62 : 1.05); }
    const ng = g.toNonIndexed(), idx = g.index; for (let i = 0; i < ng.attributes.position.count; i++) { const k = cc[idx.getX(i)]; T.v([ng.attributes.position.getX(i), ng.attributes.position.getY(i), ng.attributes.position.getZ(i)], [ng.attributes.normal.getX(i), ng.attributes.normal.getY(i), ng.attributes.normal.getZ(i)], [col.r * k, col.g * k, col.b * k]); }
    const e = pts[pts.length - 1]; T.geo(new THREE.SphereGeometry(rad * 0.93, 16, 8, 0, 6.3, 0, 1.6).translate(e[0], e[1] - 0.01, e[2]), '#5d8a4c');
  };
  const H = 2.6 + r() * 1.6; tube([[0, -0.2, 0], [0, H * 0.5, 0], [0, H, 0]], 0.26);
  for (const s of [-1, 1]) { const y = H * (0.35 + r() * 0.2), t = H * (0.72 + r() * 0.2), x = s * 0.75; tube([[0, y, 0], [x * 0.7, y + 0.02, 0], [x, y + 0.3, 0], [x, t, 0]], 0.17); }
  W.geo(new THREE.SphereGeometry(0.01, 4, 3), '#333'); return { wood: W.build(), leaf: T.build() };
}
export function bush(seed, pal, q = 1) { return broadleaf(seed, pal, q, { h: 0.15, r: 0.75, tall: 0.9 }); }
export function rockGeo(seed, color, snow = 0) {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, T = new Tris(), o = seed * 13.7, S = C('#d3deea'), B = C(color), v = new THREE.Vector3();
  const planes = []; const r = rnd(seed); for (let i = 0; i < 13; i++) planes.push([...onSphere(r), 0.62 + r() * 0.3]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let d = 1; for (const q of planes) { const k = v.x * q[0] + v.y * q[1] + v.z * q[2]; if (k > 0.05) d = Math.min(d, q[3] / k); } d *= 1 + (fbm(v.x * 3 + o + v.y * 2, v.z * 3 - v.y * 2, 4) - 0.5) * 0.22; p.setXYZ(i, v.x * d, v.y * d * 0.72, v.z * d); }
  g.computeVertexNormals(); const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), c = B.clone().multiplyScalar(0.62 + 0.45 * clamp(y + 0.5)); if (snow && n.getY(i) > 0.55) c.lerp(S, snow); T.v([p.getX(i), y, p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], [c.r, c.g, c.b]); }
  return T.build();
}
function grassGeo(seed, blades, h, cols) { // one tuft
  const r = rnd(seed), T = new Tris(), P = cols.map(C);
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 0.17, x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.283, H = h * (0.55 + r() * 0.65), w = 0.011 + r() * 0.011, cu = H * (0.15 + r() * 0.5), cb = Math.cos(b), sb = Math.sin(b), c = P[Math.floor(r() * P.length)];
    const at = (s, sd) => [x + cb * cu * s * s - sb * w * (1 - s) * sd, H * s * (1 - 0.15 * s), z + sb * cu * s * s + cb * w * (1 - s) * sd], k = (s) => [c.r * (0.45 + 0.75 * s), c.g * (0.45 + 0.75 * s), c.b * (0.45 + 0.75 * s)], n = norm([cb * 0.25, 1, sb * 0.25]);
    for (const [s0, s1] of [[0, 0.5], [0.5, 1]]) { T.v(at(s0, -1), n, k(s0), s0 * s0); T.v(at(s0, 1), n, k(s0), s0 * s0); T.v(at(s1, 1), n, k(s1), s1 * s1); if (s1 < 1) { T.v(at(s0, -1), n, k(s0), s0 * s0); T.v(at(s1, 1), n, k(s1), s1 * s1); T.v(at(s1, -1), n, k(s1), s1 * s1); } }
  }
  return T.build();
}
function flowerGeo(seed, color) {
  const r = rnd(seed), T = new Tris(), n = [0, 1, 0], g = C('#5c8a3a'), c = C(color), H = 0.3 + r() * 0.14;
  for (const s of [-1, 1]) { T.v([0, 0, 0], n, [g.r * 0.5, g.g * 0.5, g.b * 0.5]); T.v([0.008 * s, 0, 0.008], n, [g.r, g.g, g.b]); T.v([0, H, 0], n, [g.r, g.g, g.b], 1); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = a + 0.55, q = a - 0.55, R = 0.052; T.v([0, H, 0], n, [c.r * 0.8, c.g * 0.8, c.b * 0.8], 1); T.v([Math.cos(q) * R * 0.75, H + 0.012, Math.sin(q) * R * 0.75], n, [c.r, c.g, c.b], 1); T.v([Math.cos(a) * R * 1.2, H + 0.005, Math.sin(a) * R * 1.2], n, [c.r, c.g, c.b], 1); T.v([0, H, 0], n, [c.r * 0.8, c.g * 0.8, c.b * 0.8], 1); T.v([Math.cos(a) * R * 1.2, H + 0.005, Math.sin(a) * R * 1.2], n, [c.r, c.g, c.b], 1); T.v([Math.cos(b) * R * 0.75, H + 0.012, Math.sin(b) * R * 0.75], n, [c.r, c.g, c.b], 1); }
  T.geo(new THREE.SphereGeometry(0.016, 6, 4).translate(0, H + 0.012, 0), '#e8b52c', null, 1); return T.build();
}

// spots: [{ x, y, z, s, ry, tint }] in metres -> instanced mesh
export function scatter(geo, mat, spots, opt = {}) {
  const im = new THREE.InstancedMesh(geo, mat, spots.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  spots.forEach((s, i) => {
    e.set(s.rx || 0, s.ry || 0, s.rz || 0); q.setFromEuler(e); const k = s.s ?? 1;
    m4.compose(new THREE.Vector3(s.x * M, s.y * M, s.z * M), q, new THREE.Vector3(k, k * (s.sy ?? 1), k)); im.setMatrixAt(i, m4);
    const t = s.tint ?? 1; c.setRGB(t * (s.warm ?? 1), t, t * (2 - (s.warm ?? 1))); im.setColorAt(i, c);
  });
  im.castShadow = opt.cast !== false; im.receiveShadow = true; im.frustumCulled = false; if (opt.noAO) im.userData.noAO = true;
  return im;
}
// Draw only the instances a camera can see, nearest first (hidden pixels behind them are then skipped).
// Same picture: shadows still use every instance.
const CULL_F = new THREE.Frustum(), CULL_M = new THREE.Matrix4(), CULL_S = new THREE.Sphere();
export function cullInstances(root, camera) {
  camera.updateMatrixWorld(); CULL_F.setFromProjectionMatrix(CULL_M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const cp = camera.position;
  root.traverse((im) => {
    if (!im.isInstancedMesh || im.instanceMatrix.count < 12) return; let K = im.userData.cull;
    if (!K) {
      im.geometry.computeBoundingSphere(); const b = im.geometry.boundingSphere, n = im.instanceMatrix.count, all = im.instanceMatrix.array.slice(), m = new THREE.Matrix4(), sph = new Float32Array(n * 4); im.updateMatrixWorld();
      for (let i = 0; i < n; i++) { CULL_S.copy(b).applyMatrix4(m.fromArray(all, i * 16).premultiply(im.matrixWorld)); sph.set([CULL_S.center.x, CULL_S.center.y, CULL_S.center.z, CULL_S.radius * 1.05 + 0.3], i * 4); }
      K = im.userData.cull = { n, all, sph, col: im.instanceColor ? im.instanceColor.array.slice() : null, d: new Float32Array(n), vis: n };
      im.onBeforeShadow = () => { im.count = K.n; }; im.onBeforeRender = () => { im.count = K.vis; };
    }
    const see = [], rest = []; for (let i = 0; i < K.n; i++) { const j = i * 4; CULL_S.center.set(K.sph[j], K.sph[j + 1], K.sph[j + 2]); CULL_S.radius = K.sph[j + 3]; if (CULL_F.intersectsSphere(CULL_S)) { K.d[i] = CULL_S.center.distanceToSquared(cp); see.push(i); } else rest.push(i); }
    see.sort((a, b) => K.d[a] - K.d[b]); K.vis = see.length; im.count = K.n; const A = im.instanceMatrix.array, c = im.instanceColor && im.instanceColor.array, put = (i, o) => { for (let k = 0; k < 16; k++) A[o * 16 + k] = K.all[i * 16 + k]; if (c) for (let k = 0; k < 3; k++) c[o * 3 + k] = K.col[i * 3 + k]; };
    see.forEach(put); if (im.castShadow) rest.forEach((i, o) => put(i, o + see.length));
    im.instanceMatrix.needsUpdate = true; if (c) im.instanceColor.needsUpdate = true;
  });
}
export const QUALITY = { lite: false };
const TREES = {};
const species = (key, make) => (TREES[key] ||= make());
export const GREENS = ['#4f7f33', '#659a3c', '#7aae45'], AUTUMN = [['#b5481f', '#d3702a', '#e29433'], ['#c58a22', '#e0b038', '#eac65a'], ['#8e3524', '#b54a2c', '#cf6a3a'], ['#7f8a34', '#a3a13c', '#c4b048']];
// plants trees of a kind, swapping to light far versions beyond `near` metres from `eye`
export function plant(group, kind, spots, eye = [0, 12], near = 55) {
  const fm = floraMaterials(), V = 3, sets = {};
  spots.forEach((s, i) => { const ds = Math.hypot(s.x - eye[0], s.z - eye[1]), q = ds >= near ? 0 : QUALITY.lite && ds > (/bush/.test(kind) ? 13 : 24) && /tree|bush|autumn/.test(kind) ? 0.5 : 1, v = (s.v ?? i) % (kind === 'autumn' ? 4 : V); (sets[`${kind}|${v}|${q}`] ||= []).push(s); });
  for (const key of Object.keys(sets)) {
    const [k, v0, q0] = key.split('|'), v = +v0, q = +q0;
    const sp = species(key, () => k === 'pine' ? conifer(31 + v, ['#2f5a36', '#3c6b3c', '#4a7a42'], q, { h: 7 + v * 1.3, r: 1.5 + v * 0.15 })
      : k === 'snowpine' ? conifer(41 + v, ['#34564a', '#3f6552'], q, { h: 6.5 + v * 1.3, r: 1.6, snow: 0.62 })
      : k === 'palm' ? palm(51 + v, q) : k === 'cactus' ? cactus(61 + v)
      : k === 'autumn' ? broadleaf(71 + v, AUTUMN[v], q, { r: 1.9 + (v % 2) * 0.3 })
      : k === 'bush' ? bush(81 + v, GREENS, q) : k === 'autumnbush' ? bush(88 + v, AUTUMN[v], q) : k === 'drybush' ? bush(85 + v, ['#8a8a4e', '#a39a5c', '#75783f'], 0)
      : broadleaf(11 + v, [['#4d7c31', '#62953a', '#78aa44'], ['#587f2e', '#759a38', '#92b34a'], ['#3f7236', '#548a40', '#6ba04c']][v], q, { r: 1.85 + v * 0.16, h: 2.4 + v * 0.25 }));
    group.add(scatter(sp.wood, fm.bark, sets[key]), scatter(sp.leaf, fm.leaf, sets[key]));
  }
}

// ------------------------------------------------------------------ terrain
// Ground cover is decided per pixel: grass / soil / rock on slopes / snow / sand, a dirt path or an asphalt road.
function terrainMaterial(o) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, color: '#ffffff', envMapIntensity: 0.6 });
  const u = {
    gA: { value: C(o.ground[0]) }, gB: { value: C(o.ground[1]) }, gC: { value: C(o.ground[2]) }, rk: { value: C(o.rock || '#85807a') }, rk2: { value: C(o.rock2 || '#5f5b58') },
    sn: { value: C('#cfdbe8') }, snowY: { value: (o.snowY ?? 1e6) * M }, slopeRock: { value: o.slopeRock ?? 0.78 }, pathC: { value: C(o.pathColor || '#8f7a60') }, pathW: { value: o.path ?? 0 }, roadW: { value: o.road ?? 0 },
    wetY: { value: (o.wetY ?? -1e6) * M }, sandC: { value: C(o.sand || '#dcc59a') }, sandY: { value: (o.sandY ?? -1e6) * M }, ripple: { value: o.ripple ?? 0 }, strat: { value: o.strata ?? 0.15 }, fy: { value: o.F },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = position; vWn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn; uniform vec3 gA, gB, gC, rk, rk2, sn, pathC, sandC; uniform float strat, snowY, slopeRock, pathW, roadW, wetY, sandY, ripple, fy; ${GLSL_NOISE}
      float gRough = 0.95; float gBump = 0.0; float gAmp = 0.35; float gRock = 0.0; float gRip = 0.0;
      float ripW(vec2 q){ return sin(q.y * 7.0 + fbm4(q * 0.5) * 9.0 + q.x * 1.2); }
      float gH(vec2 q){ return (vno(q * 14.0) * 0.030 + vno(q * 40.0) * 0.009) * gAmp + gRock * fbm4(q * 1.3) * 0.30 + gRip * 0.011 * ripW(q); }
      float curveX(float z){ float t = max(0.0, -z - 45.0); return 10.0 * (1.0 - cos(t * 0.016)) ; }
      float pathX(float z){ return 1.1 * sin(z * 0.13) + 0.0016 * z * z * step(z, 0.0); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vWp.xz / ${M.toFixed(2)}; float y = vWp.y - fy; float dist = length(vViewPosition);
        float n1 = fbm4(q * 0.07), n2 = fbm4(q * 0.9 + 3.0), n3 = vno(q * 14.0), n4 = vno(q * 46.0); float slope = normalize(vWn).y;
        vec3 c = mix(gA, gB, smoothstep(0.3, 0.7, n1)); c = mix(c, gC, smoothstep(0.52, 0.75, n2) * 0.65); c *= 0.80 + 0.22 * n3 + 0.16 * n4; gBump = n3 * 0.5 + n4 * 0.35;
        if (ripple > 0.0) { float w = ripW(q); c *= 1.0 + 0.035 * w * ripple; gRip = ripple; }
        float sd = 1.0 - smoothstep(sandY - 0.5, sandY + 1.2, y + (n2 - 0.5) * 2.2); c = mix(c, sandC * (0.86 + 0.14 * n3 + 0.1 * n4), sd);
        float strata = fbm4(vec2(vWp.y * 0.55 + n2 * 2.0, (q.x + q.y) * 0.12)); vec3 rc = mix(rk2, rk, smoothstep(0.3, 0.7, mix(fbm4(vec2((q.x - q.y) * 0.22, y * 0.05)), strata, strat) * 0.6 + fbm4(q * 0.35) * 0.4)) * (0.82 + 0.3 * n3);
        float rm = 1.0 - smoothstep(slopeRock - 0.09, slopeRock + 0.05, slope + (n2 - 0.5) * 0.22); c = mix(c, rc, rm); gRock = rm; gRip *= 1.0 - rm;
        float sm = smoothstep(snowY - 14.0, snowY + 26.0, y + (fbm4(q * 0.05) - 0.5) * 70.0) * smoothstep(0.42, 0.66, slope + (n2 - 0.5) * 0.25); c = mix(c, sn * (0.94 + 0.06 * n3), sm); gAmp *= 1.0 - sm * 0.7; gRock *= 1.0 - sm * 0.6;
        if (pathW > 0.0) { float d = abs(q.x - pathX(q.y)) + (n2 - 0.5) * 0.9; float pm = 1.0 - smoothstep(pathW * 0.7, pathW * 1.25, d); float peb = smoothstep(0.62, 0.8, vno(q * 22.0 + 5.0)); c = mix(c, mix(pathC * (0.82 + 0.2 * n3 + 0.1 * n4), pathC * 1.25, peb * 0.4), pm); gAmp += pm * 0.35; }
        if (roadW > 0.0) {
          float x = q.x - curveX(q.y), a = abs(x); float sh = 1.0 - smoothstep(roadW + 0.5, roadW + 1.5, a + (n2 - 0.5) * 1.1); c = mix(c, vec3(0.30, 0.265, 0.22) * (0.75 + 0.5 * n4), sh);
          float aa = 0.015 + dist * 0.0006; float rd = 1.0 - smoothstep(roadW, roadW + aa * 2.0, a);
          float crack = smoothstep(0.018, 0.0, abs(fbm4(q * 0.55 + 20.0) - 0.5)) * smoothstep(0.5, 0.7, fbm4(q * 0.2 + 8.0));
          vec3 as = vec3(0.105, 0.108, 0.115) * (0.78 + 0.35 * n4 + 0.3 * (n1 - 0.5)) ; as *= 1.0 - 0.22 * smoothstep(0.5, 0.0, abs(a - roadW * 0.5) - 0.35) * 0.6; as *= 1.0 - crack * 0.55;
          float wear = smoothstep(0.22, 0.5, n2 + n4 * 0.25); float ed = 1.0 - smoothstep(0.06, 0.06 + aa, abs(a - (roadW - 0.28)));
          float ds = (1.0 - smoothstep(0.065, 0.065 + aa, a)) * smoothstep(0.0, 0.02, 0.42 - abs(fract(q.y / 9.0) - 0.5) * 1.68 * 0.75);
          as = mix(as, vec3(0.80, 0.79, 0.74), max(ed, ds) * (0.55 + 0.45 * wear)); c = mix(c, as, rd); gAmp = mix(gAmp, 0.22, rd); gRough = mix(gRough, 0.82, rd); }
        float wet = 1.0 - smoothstep(wetY, wetY + 0.9, y); c *= 1.0 - 0.45 * wet; gRough = mix(gRough, 0.25, wet * 0.8);
        diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 q = vWp.xz / ${M.toFixed(2)}; float D = length(vViewPosition), e = 0.012 + D * 0.0009, fd = 1.0 - smoothstep(25.0, 200.0, D); if (fd > 0.0) { float h0 = gH(q); vec3 gr = vec3(gH(q + vec2(e, 0.0)) - h0, 0.0, gH(q + vec2(0.0, e)) - h0) / e; normal = normalize(normal - (viewMatrix * vec4(gr, 0.0)).xyz * fd); } }`);
  };
  mat.customProgramCacheKey = () => 'terrain';
  return mat;
}
function terrainMesh(height, o) { // one grid, dense in the middle, stretched towards the horizon
  const N = 420, R = o.size ?? 900, p = new Float32Array((N + 1) * (N + 1) * 3), idx = [], warp = (u) => Math.sign(u) * (Math.abs(u) * 0.06 + 0.94 * Math.pow(Math.abs(u), 3.1)) * R;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = warp((i / N) * 2 - 1), z = warp((j / N) * 2 - 1) - 20, k = (j * (N + 1) + i) * 3; p[k] = x * M; p[k + 1] = height(x, z) * M + o.F; p[k + 2] = z * M; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mt = terrainMaterial(o), G = new THREE.Group(), P = g.attributes.position, T = 14, w = Math.ceil(N / T), v = new THREE.Vector3();
  for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
    const ix = [], bb = new THREE.Box3(); for (let j = tj * w; j < Math.min(N, (tj + 1) * w); j++) for (let i = ti * w; i < Math.min(N, (ti + 1) * w); i++) { const k = (j * N + i) * 6; for (let q = 0; q < 6; q++) { ix.push(idx[k + q]); bb.expandByPoint(v.fromBufferAttribute(P, idx[k + q])); } }
    if (!ix.length) continue; const c = new THREE.BufferGeometry(); c.setAttribute('position', P); c.setAttribute('normal', g.attributes.normal); c.setIndex(ix); c.boundingBox = bb; c.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(c, mt); mesh.receiveShadow = true; mesh.castShadow = true; mesh.renderOrder = 5; G.add(mesh);
  }
  return G; // last: its costly shader skips what is already covered
}

// ------------------------------------------------------------------ water: planar reflection, ripples, depth colour, foam
function makeWater(level, o, light, sky, sunDir, height) {
  const N = 240, R = 900, g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, dep = new Float32Array(p.count), warp = (u) => Math.sign(u) * (Math.abs(u) * 0.08 + 0.92 * Math.pow(Math.abs(u), 2.8)) * R;
  for (let i = 0; i < p.count; i++) { const x = warp(p.getX(i)), z = warp(p.getZ(i)) + (o.waterZ ?? -40); p.setXYZ(i, x * M, 0, z * M); dep[i] = level - height(x, z); }
  g.setAttribute('dep', new THREE.BufferAttribute(dep, 1));
  const night = light.night ?? 0, rt = new THREE.WebGLRenderTarget(720, 720, { type: THREE.HalfFloatType });
  const u = { refl: { value: rt.texture }, rm: { value: new THREE.Matrix4() }, time: TIME, deep: { value: C(o.deep || '#1c5a6e').multiplyScalar(1 - night * 0.8) }, shallow: { value: C(o.shallow || '#4fa6a0').multiplyScalar(1 - night * 0.8) }, sunC: { value: C(light.sun3d?.color || '#fff').multiplyScalar(Math.min(1, (light.sun3d?.intensity ?? 4) / 4)) }, sunD: { value: sunDir }, fogC: { value: C(sky.horizon) }, waves: { value: o.waves ?? 0.4 }, foamC: { value: C('#ffffff').multiplyScalar(1 - night * 0.8) }, surf: { value: o.surf ?? 0 }, fogFar: { value: (o.fogFar ?? 700) * M } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: false,
    vertexShader: `attribute float dep; varying float vD; varying vec3 vW; varying vec4 vR; uniform mat4 rm; uniform float time, surf;
      void main(){ vec3 p = position; float w = surf * smoothstep(7.0, 0.0, dep); p.y += surf * 0.16 * sin(p.z * 0.16 + time * 1.1 + sin(p.x * 0.05)) * smoothstep(0.0, 1.5, dep); vec4 q = modelMatrix * vec4(p, 1.0); vW = q.xyz; vD = dep; vR = rm * q; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: GLSL_NOISE + `uniform sampler2D refl; uniform float time, waves, surf, fogFar; uniform vec3 deep, shallow, sunC, sunD, fogC, foamC; varying float vD; varying vec3 vW; varying vec4 vR;
      float hgt(vec2 p){ return fbm4(p * 0.55 + vec2(time * 0.16, time * 0.22)) * 0.65 + fbm4(p * 1.7 - vec2(time * 0.28, -time * 0.1)) * 0.35; }
      void main(){
        vec2 q = vW.xz / ${M.toFixed(2)}; vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; float e = 0.04 + dist * 0.0012, fl = waves / (1.0 + dist * 0.006);
        float h0 = hgt(q); vec3 N = normalize(vec3((h0 - hgt(q + vec2(e, 0.0))) / e * fl, 1.0, (h0 - hgt(q + vec2(0.0, e))) / e * fl));
        float fr = 0.03 + 0.97 * pow(1.0 - max(dot(V, N), 0.0), 5.0); fr = clamp(fr, 0.0, 0.92);
        vec2 uv = vR.xy / vR.w + N.xz * vec2(0.055, 0.09); vec3 rf = texture2D(refl, clamp(uv, 0.002, 0.998)).rgb;
        float k = 1.0 - exp(-max(vD, 0.0) * 0.42); vec3 body = mix(shallow, deep, k) * (0.86 + 0.28 * h0);
        vec3 c = mix(body, rf, fr); vec3 H = normalize(V + sunD); c += sunC * pow(max(dot(N, H), 0.0), 420.0) * 2.6; c += sunC * smoothstep(0.62, 0.8, h0) * 0.05;
        float lap = vD * 1.25 + sin(time * 0.9 + q.x * 0.25) * 0.14; float fo = fbm4(q * 2.6 + vec2(0.0, time * 0.25)); float foam = smoothstep(0.5, 0.0, lap) * smoothstep(0.32, 0.6, fo + 0.18);
        if (surf > 0.0) { float ph = vD * 2.1 + time * 0.55 + fbm4(q * 0.14) * 2.6; float ln = smoothstep(0.80, 0.97, fract(ph) ) * smoothstep(4.2, 0.4, vD); foam = max(foam, ln * smoothstep(0.35, 0.62, fo + 0.16)); }
        c = mix(c, foamC * 0.95, clamp(foam, 0.0, 1.0) * 0.9); c = mix(c, fogC, smoothstep(0.25, 1.0, dist / fogFar) * 0.85); gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.position.y = o.F + level * M; mesh.frustumCulled = false; mesh.userData.noAO = true;
  const cam = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), v4 = new THREE.Vector4(), vq = new THREE.Vector4();
  return { mesh, dispose() { rt.dispose(); mat.dispose(); }, reflect(renderer, scene, camera) {
    const y = mesh.position.y; if (camera.position.y <= y) return;
    camera.updateMatrixWorld(); const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    cam.copy(camera, false); cam.position.copy(camera.position); cam.position.y = 2 * y - camera.position.y; cam.up.set(camera.up.x, -camera.up.y, camera.up.z);
    cam.lookAt(camera.position.x + dir.x, cam.position.y - dir.y, camera.position.z + dir.z); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    u.rm.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y - 0.05, 0)).applyMatrix4(cam.matrixWorldInverse); v4.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = cam.projectionMatrix, e = P.elements; vq.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(vq)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear; mesh.visible = false; if (scene.userData.culled) cullInstances(scene.userData.culled, cam); renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev); renderer.autoClear = ac; mesh.visible = true; return true;
  } };
}

// ------------------------------------------------------------------ the landscapes
// Around the origin (where the cast acts) the ground is flat at FLOOR; the view opens towards -z.
const flat = (x, z, r0, r1) => sstep(r0, r1, Math.hypot(x, (z + 2) * 0.9));
const roadX = (z) => { const t = Math.max(0, -z - 45); return 10 * (1 - Math.cos(t * 0.016)); };
const pathX = (z) => 1.1 * Math.sin(z * 0.13) + (z < 0 ? 0.0016 * z * z : 0);
const hills = (x, z, amp, f, o) => (fbm(x * f + o, z * f - o, 5) - 0.42) * amp;
const alp = (x, z, o) => { const wx = x + 90 * (fbm(x * 0.006 + o, z * 0.006, 3) - 0.5), wz = z + 90 * (fbm(x * 0.006 + 7, z * 0.006 + o, 3) - 0.5); return clamp(0.60 * fbm(wx * 0.0052 + o, wz * 0.0052 + 3, 3) + 0.42 * ridged(wx * 0.0075 + o, wz * 0.0075, 4) + 0.15 * ridged(wx * 0.023, wz * 0.023 + o, 4) + 0.06 * fbm(x * 0.09, z * 0.09, 3) - 0.12, 0, 1.1); };
const LAND = {
  countryside: { ground: ['#6d9440', '#8aa84a', '#a8b45c'], grass: ['#5f8a34', '#7da744', '#a3b956'], path: 1.1, flowers: true, trees: 'tree', n: 70, far: 480, bushes: 40, rocks: 14, fence: true,
    h: (x, z, o) => flat(x, z, 14, 60) * (hills(x, z, 13, 0.011, o) + 3.5 * sstep(40, 160, -z)) + sstep(200, 620, Math.hypot(x, z)) * (20 + 75 * fbm(x * 0.0042 + o, z * 0.0042, 5)) },
  forest: { ground: ['#5a7434', '#6b7a3a', '#75633f'], grass: ['#4c7a30', '#699240', '#86a34c'], path: 1.15, trees: 'tree', mix: 'pine', n: 620, far: 420, bushes: 120, rocks: 40, dense: true, flowers: true,
    h: (x, z, o) => flat(x, z, 9, 40) * hills(x, z, 9, 0.02, o) + sstep(160, 560, Math.hypot(x, z)) * (14 + 60 * fbm(x * 0.005 + o, z * 0.005, 5)) },
  autumn: { ground: ['#9a7a3c', '#a8683a', '#b98f48'], grass: ['#8d8a3c', '#a89a48', '#b98444'], path: 1.15, pathColor: '#8f6b48', trees: 'autumn', n: 430, bush: 'autumnbush', far: 400, bushes: 30, rocks: 26, dense: true, litter: true,
    h: (x, z, o) => flat(x, z, 9, 40) * hills(x, z, 9, 0.02, o) + sstep(160, 560, Math.hypot(x, z)) * (14 + 60 * fbm(x * 0.005 + o, z * 0.005, 5)) },
  mountains: { ground: ['#66883c', '#7d9646', '#8c8f52'], grass: ['#5d8436', '#7c9f46', '#a2ad58'], rock: '#8f8a86', rock2: '#5d5a5c', snowY: 105, slopeRock: 0.8, trees: 'pine', n: 420, far: 560, rocks: 50, flowers: true, water: -0.7, deep: '#174a5e', shallow: '#4c9a94', waves: 0.22, waterZ: -50, sandY: -0.6, sand: '#8f8a7c', wetY: -0.8,
    h: (x, z, o) => { const lk = Math.hypot((x - 4) / 64, (z + 60) / 47) + (fbm(x * 0.03 + o, z * 0.03, 3) - 0.5) * 0.35, basin = 1 - sstep(0.78, 1.08, lk), R = Math.hypot(x * 0.9, z + 40);
      return flat(x, z, 11, 34) * hills(x, z, 7, 0.02, o) * (1 - basin) + 1.2 * flat(x, z, 11, 34) * (1 - basin) * sstep(1, 1.5, lk) - 6 * basin - 0.35 * sstep(1.25, 1.0, lk) * (1 - basin) + sstep(95, 330, R) * (18 + 235 * Math.pow(alp(x, z, o), 1.15)) * (z < 60 ? 1 : 0.35); } },
  beach: { ground: ['#dcc596', '#e6d2a6', '#d2b884'], grass: ['#8a9c4c', '#a9b060'], sand: '#e2cb9b', sandY: 2.4, wetY: -0.55, trees: 'palm', n: 34, rocks: 12, rock: '#8d8378', far: 650, water: -0.5, deep: '#146a8a', shallow: '#5fc4bb', waves: 0.5, surf: 1, waterZ: -60, ripple: 0.35, slopeRock: 0.6, duneGrass: true,
    h: (x, z, o) => { const s = -z - 3 + (fbm(x * 0.03 + o, 2, 3) - 0.5) * 6; return -sstep(4, 80, s) * 14 - 0.075 * clamp(s, 0, 24) + flat(x, z, 12, 40) * sstep(-4, 30, z) * (2 + hills(x, z, 5, 0.04, o)) + sstep(120, 260, Math.abs(x) - 0.25 * (z + 60)) * sstep(-330, -60, z) * 52 * fbm(x * 0.009 + o, z * 0.009, 5) * 1.35; } },
  desert: { ground: ['#d9a866', '#e2b878', '#cf9656'], grass: ['#a89a58', '#bda768'], rock: '#c07a4c', rock2: '#8f4f35', slopeRock: 0.82, ripple: 1, strata: 1, trees: 'cactus', n: 60, far: 620, rocks: 46, dryBush: true,
    h: (x, z, o) => { const d = Math.hypot(x, z), mesa = sstep(0.56, 0.62, fbm(x * 0.0062 + o * 1.3, z * 0.0062, 4)) * sstep(110, 190, d) ; return flat(x, z, 12, 50) * (ridged(x * 0.012 + o, z * 0.017, 3) * 7 - 1.5) + mesa * (46 + 16 * fbm(x * 0.03, z * 0.03, 4) + 22 * sstep(0.62, 0.68, fbm(x * 0.0062 + o * 1.3, z * 0.0062, 4))); } },
  snow: { ground: ['#b9c9da', '#c8d5e3', '#adc0d4'], rock: '#7f858c', rock2: '#565c66', slopeRock: 0.74, snowY: 60, trees: 'snowpine', n: 300, far: 480, rocks: 30, rockSnow: 0.95, path: 0.9, pathColor: '#98acc2',
    h: (x, z, o) => flat(x, z, 10, 40) * hills(x, z, 10, 0.016, o) + sstep(120, 380, Math.hypot(x, z)) * (14 + 215 * Math.pow(alp(x, z, o), 1.15)) },
  road: { ground: ['#73943f', '#8fa64a', '#b0ae5e'], grass: ['#64893a', '#86a648', '#b3b25e'], road: 3.6, trees: 'tree', mix: 'pine', n: 120, far: 560, bushes: 50, rocks: 24, flowers: true, rail: true, rock: '#8f8a86', rock2: '#625e5e', snowY: 120,
    h: (x, z, o) => { const a = Math.abs(x - roadX(z)); return sstep(6, 34, a) * (hills(x, z, 12, 0.014, o) + 1.5) + sstep(180, 460, Math.hypot(x - roadX(z) * 0.6, z)) * sstep(20, 130, a) * (14 + 195 * Math.pow(alp(x, z, o), 1.15)); } },
};
// blank land and other places: every option can be set in `bg` (ground, grassColors, relief, mountains, water, treeKind...)
const craters = (x, z) => { let s = 0; for (const [R, k] of [[34, 1], [15, 0.45]]) { const i = Math.floor(x / R), j = Math.floor(z / R); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = i + a + 311, q = j + b + 127; if (hash2(p, q) < 0.45) continue; const r = R * (0.16 + 0.24 * hash2(p + 5, q)), d = Math.hypot(x - (i + a + 0.2 + 0.6 * hash2(p, q + 3)) * R, z - (j + b + 0.2 + 0.6 * hash2(p + 8, q + 2)) * R) / r; if (d < 1.6) s += k * r * 0.24 * (d < 1 ? 1 - d * d - 0.28 * d * d * d * d : (-0.28 * (1.6 - d)) / 0.6); } } return s; };
const open = (q) => (x, z, o) => flat(x, z, q.flat ?? 14, (q.flat ?? 14) * 3.5) * hills(x, z, 11 * (q.relief ?? 0.6), 0.014, o) + (q.mountains ? sstep(110, 340, Math.hypot(x, z)) * (10 + 215 * Math.pow(alp(x, z, o), 1.15)) * q.mountains : 0) - (q.craters ? flat(x, z, 10, 26) * q.craters * craters(x, z) : 0);
const OPEN = { custom: { ground: ['#6d9440', '#8aa84a', '#a8b45c'], grass: ['#5f8a34', '#7da744', '#a3b956'], trees: 'tree', n: 0, far: 480, relief: 0.6 },
  jungle: { ground: ['#4d6b2c', '#5f7a35', '#6b5a38'], grass: ['#3f7a2a', '#5c9a36', '#86b04a'], path: 1.1, pathColor: '#7a5c3c', trees: 'tree', mix: 'palm', n: 420, far: 360, bushes: 150, rocks: 30, dense: true, flowers: true, relief: 1 },
  savanna: { ground: ['#c2a357', '#cfb268', '#b08d4a'], grass: ['#b99a4a', '#d0b35e', '#a3873e'], trees: 'tree', n: 34, far: 620, bushes: 14, bush: 'drybush', rocks: 24, relief: 0.5, mountains: 0.25 },
  moon: { ground: ['#8b8d92', '#9c9ea3', '#7d7f85'], rock: '#8a8c91', rock2: '#5c5e64', n: 0, trees: 'tree', far: 900, rocks: 70, craters: 1, relief: 0.4, sky: { top: '#02030a', horizon: '#070910' }, fog: '#14161c', clouds: false, stars: 1 },
  mars: { ground: ['#b5623a', '#c67848', '#9c4f30'], rock: '#a35b3a', rock2: '#6f3a28', n: 0, trees: 'tree', far: 620, rocks: 110, craters: 0.6, relief: 0.8, mountains: 0.35, ripple: 0.6, strata: 0.8, sky: { top: '#b98a66', horizon: '#e6bd92' }, fog: '#dba87c', clouds: false },
  underwater: { ground: ['#d8cfa2', '#cfc596', '#bfb488'], rock: '#7d8a80', rock2: '#56665f', n: 0, trees: 'tree', far: 120, rocks: 60, ripple: 1, relief: 0.9, sky: { top: '#2f9fc4', horizon: '#14688f' }, fog: '#14688f', clouds: false } };
for (const k of Object.keys(OPEN)) LAND[k] = { ...OPEN[k], h: open(OPEN[k]) };
LAND.sea = { ground: ['#b9a878', '#c9b98a', '#a8976a'], sand: '#cdbb8a', sandY: 3, n: 0, trees: 'tree', far: 700, water: -0.45, deep: '#12526e', shallow: '#4fb3b0', waves: 0.5, waterZ: -40, h: () => -9 };
LAND.island = { ...LAND.sea, grass: ['#6f9a3c', '#8fb04a', '#a9b060'], ground: ['#7d9a48', '#93a852', '#cdb57c'], sandY: -0.2, n: 22, trees: 'palm', rocks: 14, flowers: true, surf: 1, h: (x, z, o) => { const d = Math.hypot(x, z * 1.1 + 6) + (fbm(x * 0.05 + o, z * 0.05, 3) - 0.5) * 14; return 0.9 * (sstep(34, 22, d) - 1) - 9 * sstep(28, 70, d) + flat(x, z, 10, 24) * 2.2 * sstep(30, 12, d) * fbm(x * 0.08 + o, z * 0.08, 3); } };
const LAND_KEYS = ['ground', 'grassColors', 'rock', 'rock2', 'path', 'pathColor', 'sand', 'sandY', 'snowY', 'water', 'deep', 'shallow', 'waves', 'surf', 'ripple', 'rocks', 'bushes', 'flowers', 'fence', 'relief', 'mountains', 'craters', 'flat', 'strata', 'treeKind', 'treeCount'];
function landOptions(name, bg) {
  const o = { ...LAND[name] }; for (const k of LAND_KEYS) if (bg[k] !== undefined) o[{ grassColors: 'grass', treeKind: 'trees', treeCount: 'n' }[k] || k] = bg[k];
  if (OPEN[name]) o.h = open(o); for (const k of ['ground', 'grass']) if (typeof o[k] === 'string') o[k] = [o[k], o[k], o[k]]; if (o.path === true) o.path = 1.1; if (o.water === true) o.water = -0.7; if (o.water === false) o.water = null; return o;
}
export const landSky = (n) => (LAND[n] && LAND[n].sky ? LAND[n] : null);
LAND.meadow = LAND.countryside; LAND.lake = LAND.mountains; LAND.highway = LAND.road;
export const LANDSCAPES = Object.keys(LAND);

const landCache = new Map();
export function buildLandscape(name, bg, light, sky, sunDir, F) {
  const key = JSON.stringify([name, bg.seed, F, bg.trees, bg.grass, light.night, light.sun3d, sky, bg.keepOut, LAND_KEYS.map((k) => bg[k] ?? null)]);
  if (landCache.has(key)) { const hit = landCache.get(key); landCache.delete(key); landCache.set(key, hit); return hit; }
  const o = { ...landOptions(name, bg), F }, KO = bg.keepOut || [], sd = (bg.seed || 7) * 1.37, r = rnd((bg.seed || 7) * 101 + 5), height = (x, z) => o.h(x, z, sd), G = new THREE.Group(), fm = floraMaterials(), lvl = o.water ?? -1e9;
  G.add(terrainMesh(height, o));
  const offWay = (x, z, m) => (!o.path || Math.abs(x - pathX(z)) > o.path + m) && (!o.road || Math.abs(x - roadX(z)) > o.road + m + 1.2);
  const free = (x, z, m) => { for (const b of KO) if (x > b[0] - m && x < b[1] + m && z > b[2] - m && z < b[3] + m) return false; return true; };
  const ok = (x, z, m) => { if (!free(x, z, m > 1 ? 2.2 : 0.12)) return false; const y = height(x, z); return offWay(x, z, m) && y > lvl + (name === 'beach' ? 0.42 : 0.3); };
  const steep = (x, z) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;
  const at = (x, z, s = 1, e = {}) => ({ x, z, y: height(x, z) + F / M, s, ry: r() * 6.28, tint: 0.86 + r() * 0.26, warm: 0.95 + r() * 0.1, ...e });
  // trees: a few framing the stage, the rest towards the hills
  const spots = [[], []], nT = Math.round(o.n * (bg.trees ?? 1));
  for (let i = 0, g = 0; i < nT && g < nT * 30; g++) {
    const d = (o.dense ? 10 : 15) + Math.pow(r(), o.dense ? 2.0 : 1.6) * (o.trees === 'palm' ? 60 : o.trees === 'cactus' ? 190 : 300), a = (r() - 0.5) * (d < 40 ? 5.2 : 3.4), x = Math.sin(a) * d, z = 4 - Math.cos(a) * d;
    if (Math.abs(x) < (o.dense ? 4.5 : 8) + Math.max(0, -z) * (o.dense ? 0.03 : 0.12) && z > (o.dense ? -60 : -90)) continue;
    if (!ok(x, z, 1.6) || steep(x, z) > 0.75 || height(x, z) > (o.snowY ?? 1e9) * 0.9 || (z > 6 && Math.abs(x) < 14)) continue;
    if (!o.dense && o.trees !== 'palm' && vnoise(x * 0.03 + sd, z * 0.03) < 0.42 && d > 30) continue;
    spots[o.mix && r() < 0.4 ? 1 : 0].push(at(x, z, 0.8 + r() * 0.5)); i++;
  }
  plant(G, o.trees, spots[0]); if (spots[1].length) plant(G, o.mix, spots[1]);
  const ring = (n, rad, m, f) => { const out = []; for (let i = 0, g = 0; i < n && g < n * 20; g++) { const d = 3 + Math.pow(r(), 1.3) * rad, a = r() * 6.28, x = Math.sin(a) * d, z = -8 - Math.cos(a) * d; if (!ok(x, z, m) || Math.hypot(x, z * 0.6) < 5) continue; out.push(f(x, z)); i++; } return out; };
  if (o.bushes) plant(G, o.bush || 'bush', ring(o.bushes, 60, 1, (x, z) => at(x, z, 0.6 + r() * 0.8)));
  if (o.dryBush) plant(G, 'drybush', ring(70, 70, 0.5, (x, z) => at(x, z, 0.35 + r() * 0.5)));
  if (o.rocks) for (let v = 0; v < 3; v++) G.add(scatter(rockGeo(5 + v, o.rock || '#8c8781', o.rockSnow || 0), fm.rock, ring(Math.round(o.rocks / 3), 70, 0.6, (x, z) => { const s = 0.18 + Math.pow(r(), 3) * 1.5; const e = at(x, z, s); e.y -= s * 0.12; return e; })));
  // grass: dense near the stage, thinning with distance
  if (o.grass && !o.duneGrass && !o.dryBush) {
    const n = bg.grass === false ? 0 : Math.round(26000 * (bg.grass ?? 1)), sets = [[], [], []];
    for (let i = 0; i < n; i++) { const d = Math.pow(r(), 0.72) * 46, a = r() * 6.28, x = Math.sin(a) * d, z = -8 - Math.cos(a) * d; if (!ok(x, z, 0.12 + r() * 0.5) || fbm(x * 0.6, z * 0.6, 2) < 0.3) continue; sets[i % 3].push(at(x, z, 0.65 + r() * 0.6 + d * 0.012)); }
    sets.forEach((s, i) => G.add(scatter(grassGeo(90 + i, 13, [0.2, 0.27, 0.36][i], o.grass), fm.grass, s, { cast: false, noAO: true })));
  }
  if (o.duneGrass || o.dryBush) { const s = []; for (let i = 0; i < 900; i++) { const a = r() * 6.28, d = 7 + r() * 45, x = Math.sin(a) * d, z = (o.duneGrass ? 12 : -6) - Math.cos(a) * d * 0.6; if ((o.duneGrass && height(x, z) < 0.35) || vnoise(x * 0.3, z * 0.3) < 0.55) continue; s.push(at(x, z, 1.6 + r())); } if (s.length) G.add(scatter(grassGeo(99, 18, 0.36, o.grass), fm.grass, s, { noAO: true })); }
  if (o.flowers) ['#f4f0e4', '#f0c93a', '#d8586a', '#8d7bd0'].forEach((c, i) => { const s = []; for (let k = 0; k < 420; k++) { const a = r() * 6.28, d = 3 + r() * 26, x = Math.sin(a) * d, z = -5 - Math.cos(a) * d; if (ok(x, z, 0.3) && vnoise(x * 0.35 + i * 9, z * 0.35) > 0.6) s.push(at(x, z, 0.9 + r() * 0.5)); } if (s.length) G.add(scatter(flowerGeo(i + 1, c), fm.grass, s, { cast: false, noAO: true })); });
  if (o.litter) { const T = new Tris(), P = AUTUMN.flat().map(C); for (let i = 0; i < 9000; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 34, x = Math.sin(a) * d, z = -8 - Math.cos(a) * d; leafTri(T, r, [x, height(x, z) + 0.015 + r() * 0.02, z], norm([(r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7]), 0.05 + r() * 0.05, P[Math.floor(r() * P.length)], 0.7 + r() * 0.5, 0); } const m = new THREE.Mesh(T.build(), fm.leaf); m.position.y = F; m.receiveShadow = true; m.userData.noAO = true; G.add(m); }
  if (o.fence || o.rail) { // wooden fence along the path / guard rail along the road
    const T = new Tris(), bx = (w, h, d, x, y, z, ry, c) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z); T.geo(g, c); };
    const cx = o.rail ? roadX : pathX, off = o.rail ? -(o.road + 1.0) : 3.4, st = o.rail ? 2 : 2.4;
    for (let i = -4; i < (o.rail ? 70 : 22); i++) { const z0 = -i * st, z1 = z0 - st, x0 = cx(z0) + off, x1 = cx(z1) + off, y0 = height(x0, z0), y1 = height(x1, z1), xm = (x0 + x1) / 2, ry = Math.atan2(x1 - x0, z1 - z0), L = Math.hypot(x1 - x0, st);
      if (o.rail) { bx(0.1, 0.8, 0.12, x0 - 0.1, y0 + 0.35, z0, 0, '#7f868d'); for (const [dy, dz, c] of [[0.66, 0.02, '#c3c9ce'], [0.56, -0.02, '#8d949b'], [0.46, 0.02, '#b7bdc3']]) bx(0.05, 0.1, L + 0.02, xm + dz, (y0 + y1) / 2 + dy, (z0 + z1) / 2, ry, c); }
      else { bx(0.13, 1.15, 0.13, x0, y0 + 0.5, z0, r() * 0.3, '#8c7459'); for (const dy of [0.42, 0.8]) bx(0.045, 0.13, L, xm + 0.07, (y0 + y1) / 2 + dy, (z0 + z1) / 2, ry, dy > 0.5 ? '#9a8165' : '#877058'); } }
    const m = new THREE.Mesh(T.build(), fm.bark); m.position.y = F; m.castShadow = m.receiveShadow = true; G.add(m);
  }
  let water = null; if (o.water != null) { water = makeWater(o.water, o, light, sky, sunDir, height); G.add(water.mesh); }
  const res = { group: G, water, far: o.far, height, cover: o.cover }; landCache.set(key, res);
  while (landCache.size > 2) { const [k0, old] = landCache.entries().next().value; landCache.delete(k0); old.group.removeFromParent(); old.group.traverse((q) => { if (q.isInstancedMesh) q.dispose(); if (q.geometry) q.geometry.dispose(); }); if (old.water && old.water.dispose) old.water.dispose(); }
  return res;
}
