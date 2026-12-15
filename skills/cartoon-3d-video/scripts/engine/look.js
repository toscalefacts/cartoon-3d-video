// look.js — light presets and the "camera" post pass for the cartoon style.
// The 3D scene is rendered into an offscreen target; this pass adds bloom (glow), a sun glow,
// a gentle highlight roll-off, colour grading (white balance, contrast, saturation, split toning),
// vignette and a whisper of film grain. Captions and screen titles are drawn after it, ungraded.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

// Each preset: how the sky, haze, shadows and the final grade look at that time of day.
// sky/fog only apply to outdoor sets (sets with a sky gradient); interiors keep their own walls.
export const LIGHTS = {
  day: {
    grade: { exposure: 1, temp: [1, 1, 1], contrast: 1.07, saturation: 1.06, shadows: ['#4a5270', 0.10], highlights: ['#fff0d8', 0.15], vignette: 0.22 },
    bloom: { strength: 0.14, threshold: 0.97 },
    shadow: { yaw: -0.75, opacity: 0.22, length: 0.7 },
    sun3d: { az: -62, el: 38, color: '#fff0d8', intensity: 4.6 }, hemi: { sky: '#dfe6ee', ground: '#a89478', intensity: 0.85 }, env: 0.3, skyLight: 0.75,
  },
  morning: {
    sky: { top: '#7fb4e4', horizon: '#fde2c4' }, fog: '#f1dcc4',
    grade: { exposure: 1.02, temp: [1.04, 1, 0.94], contrast: 1.04, saturation: 1.04, shadows: ['#46507a', 0.25], highlights: ['#ffe2b8', 0.3], vignette: 0.24 },
    bloom: { strength: 0.2, threshold: 0.95 },
    sun: { color: '#ffe4b8', at: [0.18, 0.78], strength: 0.28, size: 0.55 },
    shadow: { yaw: -1.05, opacity: 0.2, length: 1.25 },
    sun3d: { az: 70, el: 20, color: '#ffe0b8', intensity: 4 }, hemi: { sky: '#d6e0f5', ground: '#a08a70', intensity: 0.7 }, env: 0.3,
  },
  gold: { // sunset / golden hour
    sky: { top: '#6a78c0', horizon: '#ffb26a' }, fog: '#f2ae7c',
    grade: { exposure: 0.96, temp: [1.08, 0.97, 0.84], contrast: 1.08, saturation: 1.1, shadows: ['#6a4f7a', 0.2], highlights: ['#ffc98a', 0.4], vignette: 0.3 },
    bloom: { strength: 0.28, threshold: 0.93 },
    sun: { color: '#ffb35c', at: [0.82, 0.74], strength: 0.3, size: 0.4 },
    shadow: { yaw: -1.2, opacity: 0.3, length: 1.9 },
    sun3d: { az: -55, el: 9, color: '#ffa65a', intensity: 4.2 }, hemi: { sky: '#f2b08c', ground: '#6a5866', intensity: 0.6 }, env: 0.22,
  },
  blue: { // dusk / blue hour: lamps and windows start to glow
    sky: { top: '#1f2c63', horizon: '#a07fb4' }, fog: '#6c6aa0',
    grade: { exposure: 0.95, temp: [0.95, 0.96, 1.05], contrast: 1.06, saturation: 0.8, shadows: ['#3a4270', 0.22], highlights: ['#ffd9a0', 0.25], vignette: 0.38 },
    bloom: { strength: 0.3, threshold: 0.92 },
    night: 0.75, shadow: { yaw: -0.9, opacity: 0.12, length: 1.1 },
    sun3d: { az: -70, el: 3, color: '#c9a6ff', intensity: 0.7 }, hemi: { sky: '#8a90bc', ground: '#5a5468', intensity: 0.9 }, env: 0.35,
  },
  night: {
    sky: { top: '#0b1233', horizon: '#2b3668' }, fog: '#1e2748',
    grade: { exposure: 0.8, temp: [0.88, 0.94, 1.08], contrast: 1.1, saturation: 0.74, shadows: ['#2c3a66', 0.25], highlights: ['#ffe0a8', 0.15], vignette: 0.46 },
    bloom: { strength: 0.3, threshold: 0.9 },
    night: 1, shadow: { yaw: -0.75, opacity: 0.08, length: 0.8 },
    sun3d: { az: 20, el: 45, color: '#9fb2ff', intensity: 0.45 }, hemi: { sky: '#5f6f98', ground: '#3a3a48', intensity: 0.7 }, env: 0.15,
  },
  overcast: {
    sky: { top: '#a9b3be', horizon: '#dcdfe2', clouds: 5, cover: 1 }, fog: '#cfd4d8',
    grade: { exposure: 0.98, temp: [0.97, 1, 1.03], contrast: 0.96, saturation: 0.86, shadows: ['#3a4450', 0.06], highlights: ['#f4f6f8', 0.03], vignette: 0.26 },
    bloom: { strength: 0, threshold: 1 },
    shadow: { yaw: -0.75, opacity: 0.09, length: 0.45 },
    sun3d: { az: 30, el: 60, color: '#eef2f6', intensity: 0.9 }, hemi: { sky: '#dfe5ec', ground: '#8a8580', intensity: 1.8 },
  },
};
LIGHTS.sunset = LIGHTS.gold; LIGHTS.dusk = LIGHTS.blue; LIGHTS.noon = LIGHTS.day; LIGHTS.cloudy = LIGHTS.overcast;

const merge = (a, b) => {
  const o = { ...a };
  for (const k of Object.keys(b || {})) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? merge(a[k], b[k]) : b[k];
  return o;
};

// light: 'gold' | { preset: 'gold', grade: {...}, bloom: {...}, sun: {...} | false, shadow: {...} }
export function resolveLight(...defs) {
  let out = LIGHTS.day;
  for (const d of defs) {
    if (!d) continue;
    const obj = typeof d === 'string' ? { preset: d } : d;
    if (obj.preset) { if (!LIGHTS[obj.preset]) console.warn('unknown light preset', obj.preset); out = LIGHTS[obj.preset] || out; }
    const { preset, ...rest } = obj;
    out = merge(out, rest);
  }
  return out;
}

const hex = (c) => new THREE.Color(c);

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const BRIGHT = `uniform sampler2D tex; uniform float threshold; varying vec2 vUv;
void main(){ vec3 c = clamp(texture2D(tex, vUv), 0.0, 60.0).rgb; float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold, threshold + 0.25, l); gl_FragColor = vec4(c * k, 1.0); }`;

const BLUR = `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 s = clamp(texture2D(tex, vUv), 0.0, 60.0).rgb * 0.2270270270;
  s += clamp(texture2D(tex, vUv + dir * 1.3846153846), 0.0, 60.0).rgb * 0.3162162162; s += clamp(texture2D(tex, vUv - dir * 1.3846153846), 0.0, 60.0).rgb * 0.3162162162;
  s += clamp(texture2D(tex, vUv + dir * 3.2307692308), 0.0, 60.0).rgb * 0.0702702703; s += clamp(texture2D(tex, vUv - dir * 3.2307692308), 0.0, 60.0).rgb * 0.0702702703;
  gl_FragColor = vec4(s, 1.0); }`;

const COMPOSITE = `uniform sampler2D tex; uniform sampler2D bloomA; uniform sampler2D bloomB; uniform float bloom;
uniform float exposure; uniform vec3 temp; uniform float contrast; uniform float saturation;
uniform vec3 shadowTint; uniform float shadowAmt; uniform vec3 highTint; uniform float highAmt;
uniform float vignette; uniform vec3 sunColor; uniform vec2 sunAt; uniform float sunAmt; uniform float sunSize;
uniform float aspect; uniform float grain; uniform float seed; uniform float srgbIn; varying vec2 vUv;
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float shoulder(float x){ return x < 0.82 ? x : 0.82 + 0.18 * (1.0 - exp(-(x - 0.82) / 0.18)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
void main(){
  vec3 c = clamp(texture2D(tex, vUv), 0.0, 60.0).rgb; if (srgbIn > 0.5) c = toLin(c);
  c *= exposure * temp;
  c += (texture2D(bloomA, vUv).rgb * 0.6 + texture2D(bloomB, vUv).rgb * 0.8) * bloom;
  vec2 d = (vUv - sunAt) * vec2(aspect, 1.0); float r = length(d);
  c += sunColor * sunAmt * (exp(-r * r / (sunSize * sunSize * 0.08)) * 0.9 + exp(-r / sunSize) * 0.35);
  c = vec3(shoulder(c.r), shoulder(c.g), shoulder(c.b));
  vec3 g = toSrgb(c);
  float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
  g = mix(vec3(l), g, saturation);
  g = (g - 0.5) * contrast + 0.5;
  // split toning: tints normalised to unit luminance so they shift hue without changing brightness
  vec3 st = shadowTint / max(dot(shadowTint, vec3(0.2126, 0.7152, 0.0722)), 0.05);
  vec3 ht = highTint / max(dot(highTint, vec3(0.2126, 0.7152, 0.0722)), 0.05);
  g = mix(g, g * st, shadowAmt * (1.0 - smoothstep(0.05, 0.6, l)));
  g = mix(g, g * ht, highAmt * smoothstep(0.4, 1.0, l));
  vec2 v = (vUv - 0.5) * vec2(aspect, 1.0) / max(aspect, 1.0);
  g *= 1.0 - vignette * smoothstep(0.32, 0.95, length(v) * 1.35);
  g += (hash(vUv * 1000.0) - 0.5) * grain;
  gl_FragColor = vec4(clamp(g, 0.0, 1.0), 1.0);
}`;

// "illustration" finish for the 3D world (never applied to the cast): an edge-keeping brush filter that melts
// photographic micro-detail into small strokes, plus a fine ink line where one object ends and another begins
const PAINT = `
uniform sampler2D tex, raw, tDepth, tNormal; uniform vec2 px; uniform float brush, ink, near, far; varying vec2 vUv;
float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
void main(){
  // occlusion is a close-range effect: it fades out with distance (far ridges against the sky would turn black)
  float dc = lin(vUv), af = smoothstep(90.0, 260.0, dc); vec3 src = mix(clamp(texture2D(tex, vUv), 0.0, 60.0).rgb, clamp(texture2D(raw, vUv), 0.0, 60.0).rgb, af), best = src; float ws = 0.0; vec3 acc = vec3(0.0);
  if (brush > 0.0) { for (int q = 0; q < 4; q++) { vec2 s = vec2(q == 0 || q == 2 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0); vec3 m = vec3(0.0), v = vec3(0.0);
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec2 tuv = vUv + vec2(i, j) * s * px * 0.62; vec3 c = min(af > 0.5 ? clamp(texture2D(raw, tuv), 0.0, 60.0).rgb : clamp(texture2D(tex, tuv), 0.0, 60.0).rgb, 4.0); m += c; v += c * c; }
      m /= 16.0; v = abs(v / 16.0 - m * m); float k = v.r + v.g + v.b, w = 1.0 / (1e-5 + k * k * 40.0 + k * 0.002); acc += m * w; ws += w; } best = acc / ws; }
  vec3 c = mix(src, best, brush);
  if (ink > 0.0) { float d = lin(vUv), w = 1.25; vec2 a = vec2(px.x * w, 0.0), b = vec2(0.0, px.y * w);
    float e = max(abs(lin(vUv + a) + lin(vUv - a) - 2.0 * d), abs(lin(vUv + b) + lin(vUv - b) - 2.0 * d)) / d;
    vec3 n1 = texture2D(tNormal, vUv + a).xyz - texture2D(tNormal, vUv - a).xyz, n2 = texture2D(tNormal, vUv + b).xyz - texture2D(tNormal, vUv - b).xyz;
    float l = max(smoothstep(0.03, 0.12, e), smoothstep(0.55, 1.1, length(n1) + length(n2)) * 0.6) * smoothstep(far * 0.14, far * 0.015, d);
    c *= mix(vec3(1.0), vec3(0.20, 0.17, 0.24), l * ink); }
  gl_FragColor = vec4(c, 1.0);
}`;

const MIX_AO = `uniform sampler2D raw, ao, tDepth; uniform float near, far, k; varying vec2 vUv;
void main(){ float z = texture2D(tDepth, vUv).x * 2.0 - 1.0, dc = 2.0 * near * far / (far + near - z * (far - near)); vec3 c = texture2D(raw, vUv).rgb; float a = texture2D(ao, vUv).r;
  float pk = max(c.r, max(c.g, c.b));
  if (!(pk < 0.35) && z < 1.0) { vec3 m = vec3(0.0); float n = 0.0; ivec2 at = ivec2(gl_FragCoord.xy), hi = textureSize(raw, 0) - 1; // lone wild pixels on solid edges are taken from their neighbours
    for (int i = 0; i < 8; i++) { ivec2 o = i == 0 ? ivec2(2, 0) : i == 1 ? ivec2(-2, 0) : i == 2 ? ivec2(0, 2) : i == 3 ? ivec2(0, -2) : i == 4 ? ivec2(2, 2) : i == 5 ? ivec2(-2, 2) : i == 6 ? ivec2(2, -2) : ivec2(-2, -2);
      vec3 q = texelFetch(raw, clamp(at + o, ivec2(0), hi), 0).rgb; float l = max(q.r, max(q.g, q.b)); if (l >= 0.0 && !(l > pk * 0.2) && l < 40.0) { m += q; n += 1.0; } }
    if (n > 5.5 || !(pk < 40.0)) c = n > 0.0 ? m / n : vec3(0.0); }
  if (!(a >= 0.0 && a <= 1.0)) a = 1.0; // invalid numbers would show as white dots
  gl_FragColor = vec4(min(c, 60.0) * mix(1.0, a, k * (1.0 - smoothstep(90.0, 260.0, dc))), 1.0); }`;
const cut0 = PAINT.indexOf('for (int q = 0'), cut1 = PAINT.indexOf('best = acc / ws;');
const PAINT_LITE = PAINT.slice(0, cut0).replace(/float dc = lin[^;]*; vec3 src = [^;]*;/, 'vec3 src = texture2D(tex, vUv).rgb, best = src; float ws = 0.0; vec3 acc = vec3(0.0);').replace(/(best = src; float ws = 0.0; vec3 acc = vec3\(0.0\);) float ws = 0.0; vec3 acc = vec3\(0.0\);/, '$1') + `vec3 g[25]; vec2 st = px * 0.93;
      for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++) { vec2 tuv = vUv + vec2(float(i) - 2.0, float(j) - 2.0) * st; g[j * 5 + i] = min(texture2D(tex, tuv).rgb, 4.0); }
      for (int q = 0; q < 4; q++) { int o = (q == 1 || q == 3 ? 2 : 0) + (q >= 2 ? 10 : 0); vec3 m = vec3(0.0), v = vec3(0.0);
        for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) { vec3 c = g[o + j * 5 + i]; m += c; v += c * c; }
        m /= 9.0; v = abs(v / 9.0 - m * m); float k = v.r + v.g + v.b, w = 1.0 / (1e-5 + k * k * 40.0 + k * 0.002); acc += m * w; ws += w; } ` + PAINT.slice(cut1);

// ss: the 3D world is drawn ss times larger and averaged down (clean, non-pixelated edges)
export function createLook(renderer, outW, outH, ss = 1, lite = false) {
  const W = Math.round(outW * ss), H = Math.round(outH * ss);
  const gl = renderer.getContext();
  const isGL2 = renderer.capabilities.isWebGL2 !== false;
  const half = isGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const mk = (w, h, samples = 0) => {
    // three.js writes linear colour into non-XR render targets; half-float avoids banding in the darks
    return new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type, samples, depthBuffer: samples > 0, resolveDepthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  };
  const MS = isGL2 ? (ss > 1.4 ? 2 : 4) : 0;
  const main = mk(W, H, MS);
  // aoOut keeps a depth buffer (and MSAA) so the 2D cut-outs can be drawn back on top after the AO pass
  const aoOut = new THREE.WebGLRenderTarget(Math.max(1, Math.round(W)), Math.max(1, Math.round(H)), { type, samples: MS, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const mid = mk(W, H);
  const CUT = 7; // layer used to draw the cut-outs alone
  let gtao = null;
  const a1 = mk(W / 4, H / 4), b1 = mk(W / 4, H / 4), a2 = mk(W / 8, H / 8), b2 = mk(W / 8, H / 8);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene(); scene.add(quad);
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const bright = mat(BRIGHT, { tex: { value: null }, threshold: { value: 0.8 } });
  const blur = mat(BLUR, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
  const paintM = mat(lite ? PAINT_LITE : PAINT, { tex: { value: null }, raw: { value: main.texture }, tDepth: { value: null }, tNormal: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H).multiplyScalar(Math.min(outW, outH) / 1080 * ss) }, brush: { value: 0 }, ink: { value: 0 }, near: { value: 1 }, far: { value: 1 } });
  const mixM = lite ? mat(MIX_AO, { raw: { value: main.texture }, ao: { value: null }, tDepth: { value: null }, near: { value: 1 }, far: { value: 1 }, k: { value: 1 } }) : null;
  const comp = mat(COMPOSITE, {
    tex: { value: main.texture }, bloomA: { value: a1.texture }, bloomB: { value: a2.texture }, bloom: { value: 0 },
    exposure: { value: 1 }, temp: { value: new THREE.Vector3(1, 1, 1) }, contrast: { value: 1 }, saturation: { value: 1 },
    shadowTint: { value: hex('#ffffff') }, shadowAmt: { value: 0 }, highTint: { value: hex('#ffffff') }, highAmt: { value: 0 },
    vignette: { value: 0 }, sunColor: { value: hex('#ffffff') }, sunAt: { value: new THREE.Vector2(0.5, 0.5) }, sunAmt: { value: 0 }, sunSize: { value: 0.6 },
    aspect: { value: W / H }, grain: { value: 0.018 }, seed: { value: 0 }, srgbIn: { value: half ? 0 : 0 },
  });
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const blurInto = (src, tmp, dst, px) => {
    blur.uniforms.tex.value = src.texture; blur.uniforms.dir.value.set(px / src.width, 0); pass(blur, tmp);
    blur.uniforms.tex.value = tmp.texture; blur.uniforms.dir.value.set(0, px / src.height); pass(blur, dst);
  };

  return {
    // render the 3D world into the offscreen target
    begin(clearColor) {
      this.src = null;
      renderer.setRenderTarget(main); renderer.setClearColor(clearColor); renderer.clear();
    },
    // ambient occlusion for real 3D worlds (soft darkening in corners and where things meet the ground).
    // hide: objects left out of the occlusion (2D cut-outs, whose quads would cast square halos)
    ao(scene3, camera3, hide = [], opts = {}) {
      if (!gtao) { gtao = new GTAOPass(scene3, camera3, W, H); gtao.output = lite ? GTAOPass.OUTPUT.Off : GTAOPass.OUTPUT.Default;
        if (lite) { const w = Math.ceil(W / 2), h = Math.ceil(H / 2); gtao.gtaoRenderTarget.setSize(w, h); gtao.pdRenderTarget.setSize(w, h); gtao.gtaoMaterial.uniforms.resolution.value.set(w, h); gtao.pdMaterial.uniforms.resolution.value.set(w, h); } }
      gtao.scene = scene3; gtao.camera = camera3;
      gtao.updateGtaoMaterial({ radius: opts.radius ?? 3.2, distanceExponent: 1.4, thickness: opts.thickness ?? 2.5, scale: 1.15, samples: 16, distanceFallOff: 1 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: lite ? 3 : 6, rings: 2, samples: 16 });
      gtao.blendIntensity = opts.intensity ?? 1;
      const extra = []; scene3.traverse((o) => { if (o.userData.noAO && o.visible) extra.push(o); }); // grass, sky, water
      const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); extra.forEach((o) => { o.visible = false; });
      const bg = scene3.background; scene3.background = null;
      gtao.render(renderer, mid, main);
      if (lite) { const q = mixM.uniforms; q.ao.value = gtao.pdRenderTarget.texture; q.tDepth.value = gtao.normalRenderTarget.depthTexture; q.near.value = camera3.near; q.far.value = camera3.far; q.k.value = gtao.blendIntensity; pass(mixM, mid); }
      extra.forEach((o) => { o.visible = true; });
      const pu = paintM.uniforms; pu.tex.value = mid.texture; pu.tDepth.value = gtao.normalRenderTarget.depthTexture; pu.tNormal.value = gtao.normalRenderTarget.texture; pu.near.value = camera3.near; pu.far.value = camera3.far; pu.brush.value = opts.brush ?? 0.55; pu.ink.value = opts.ink ?? 0.5;
      const autoClear = renderer.autoClear, smUpd = renderer.shadowMap.autoUpdate, mask = camera3.layers.mask;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      const same = MS > 0, out = same ? main : aoOut; if (same) quad.onAfterRender = () => { main.samples = 0; }; pass(paintM, out); if (same) { quad.onAfterRender = () => {}; main.samples = MS; if (!was.some(Boolean)) { renderer.setRenderTarget(null); renderer.setRenderTarget(main); renderer.render(new THREE.Scene(), cam); } } // painted over the multisampled buffer, which keeps the world's depth
      // The cast is drawn last, untouched by occlusion, brush or ink, and depth-tested against the solid world:
      // first the world again writing depth only (with its own materials, so swaying leaves match), then the cut-outs.
      if (was.some(Boolean)) {
        renderer.setRenderTarget(out);
        if (!same) {
        renderer.clearDepth();
        const off = [], cw = new Map();
        scene3.traverse((o) => { if (!o.visible || !o.material) return; const m = o.material; if (m.transparent || !m.depthWrite) { off.push(o); o.visible = false; } else if (!cw.has(m)) { cw.set(m, m.colorWrite); m.colorWrite = false; } });
        renderer.render(scene3, camera3);
        off.forEach((o) => { o.visible = true; }); cw.forEach((v, m) => { m.colorWrite = v; });
        }
        hide.forEach((o, i) => { o.visible = was[i]; o.layers.enable(CUT); });
        camera3.layers.set(CUT); renderer.render(scene3, camera3); camera3.layers.mask = mask;
      }
      scene3.background = bg; renderer.autoClear = autoClear; renderer.shadowMap.autoUpdate = smUpd;
      this.src = out;
    },
    src: null,
    // L: resolved light; sunScreen: [u, v] of a visible sun prop, if any
    // outdoor = false for interiors and space: no sun, colour temperature at 40%
    end(L, frame, sunScreen, outdoor = true) {
      const G = L.grade || {}, B = L.bloom || {}, S = outdoor ? L.sun || null : null;
      const u = comp.uniforms, src = this.src || main;
      u.tex.value = src.texture;
      u.bloom.value = B.strength ?? 0;
      if (u.bloom.value > 0.001) {
        bright.uniforms.tex.value = src.texture; bright.uniforms.threshold.value = B.threshold ?? 0.8; pass(bright, a1);
        blurInto(a1, b1, a1, 1.0); blurInto(a1, b1, a1, 2.0);
        bright.uniforms.tex.value = a1.texture; bright.uniforms.threshold.value = 0; pass(bright, a2);
        blurInto(a2, b2, a2, 2.0); blurInto(a2, b2, a2, 3.0);
      }
      u.exposure.value = G.exposure ?? 1; const tp = G.temp || [1, 1, 1], k = outdoor ? 1 : 0.4; u.temp.value.set(...tp.map((x) => 1 + (x - 1) * k));
      u.contrast.value = G.contrast ?? 1; u.saturation.value = G.saturation ?? 1;
      u.shadowTint.value.set((G.shadows || ['#808080'])[0]); u.shadowAmt.value = (G.shadows || [0, 0])[1] || 0;
      u.highTint.value.set((G.highlights || ['#ffffff'])[0]); u.highAmt.value = (G.highlights || [0, 0])[1] || 0;
      u.vignette.value = G.vignette ?? 0.22; u.grain.value = G.grain ?? 0.018; u.seed.value = (frame % 97) * 0.731;
      if (S) {
        u.sunColor.value.set(S.color || '#ffffff'); u.sunAmt.value = S.strength ?? 0.4; u.sunSize.value = S.size ?? 0.6;
        const at = sunScreen || S.at || [0.8, 0.7]; u.sunAt.value.set(at[0], at[1]);
      } else u.sunAmt.value = 0;
      pass(comp, null);
    },
  };
}
