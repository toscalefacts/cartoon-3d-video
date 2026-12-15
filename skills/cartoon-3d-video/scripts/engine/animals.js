// Animals as construction-kit parts (metres, facing +x, so `ry` works as in cars). Legs, tail, wings and head move by themselves when the layer moves.
const Q = { // L body length, H height at the shoulder, G girth, neck length and angle (na), head, snout, leg thickness, tail [length, angle]
  dog: { L: 0.8, H: 0.58, G: 0.17, neck: 0.2, na: 52, head: 0.125, snout: 0.15, leg: 0.045, tail: [0.36, 60], ears: 'flop', color: '#c08a52', belly: '#f0e2cc' },
  wolf: { L: 0.95, H: 0.75, G: 0.19, neck: 0.24, na: 42, head: 0.135, snout: 0.2, leg: 0.05, tail: [0.42, -35], ears: 'point', color: '#7d8188', belly: '#d9d8d4', bushy: 1 },
  fox: { L: 0.65, H: 0.42, G: 0.12, neck: 0.15, na: 42, head: 0.1, snout: 0.15, leg: 0.03, tail: [0.45, -12], ears: 'point', color: '#d0702f', belly: '#f6ead8', bushy: 1.5, socks: '#3a2a22' },
  cat: { L: 0.48, H: 0.3, G: 0.095, neck: 0.09, na: 50, head: 0.095, snout: 0.045, leg: 0.026, tail: [0.36, 62], ears: 'point', color: '#8c8f96', belly: '#e9e6e0' },
  lion: { L: 1.6, H: 1.1, G: 0.29, neck: 0.32, na: 42, head: 0.22, snout: 0.2, leg: 0.085, tail: [0.95, -40], ears: 'round', color: '#d3a25c', belly: '#efd9ae', mane: '#8a5426', tuft: 1 },
  bear: { L: 1.6, H: 1.15, G: 0.42, neck: 0.28, na: 24, head: 0.26, snout: 0.22, leg: 0.14, tail: [0.1, 0], ears: 'round', color: '#6e4a32', belly: '#80583c' },
  horse: { L: 1.65, H: 1.55, G: 0.33, neck: 0.8, na: 52, head: 0.17, snout: 0.42, leg: 0.07, tail: [0.8, -68], ears: 'point', color: '#8a5530', belly: '#8a5530', hair: '#2d1f18', hoof: '#2d2723' },
  donkey: { L: 1.25, H: 1.12, G: 0.27, neck: 0.5, na: 48, head: 0.15, snout: 0.32, leg: 0.055, tail: [0.5, -70], ears: 'long', color: '#8b8580', belly: '#d8d2c8', hair: '#3a3430', hoof: '#2d2723' },
  cow: { L: 1.75, H: 1.4, G: 0.42, neck: 0.45, na: 22, head: 0.2, snout: 0.3, leg: 0.085, tail: [0.85, -82], ears: 'side', horns: 'short', color: '#f0ebe2', belly: '#f0ebe2', spots: '#3a2d28', nose: '#dba394', hoof: '#3a322c', tuft: 1, udder: 1 },
  bull: { L: 1.85, H: 1.48, G: 0.48, neck: 0.42, na: 18, head: 0.23, snout: 0.28, leg: 0.09, tail: [0.85, -82], ears: 'side', horns: 'long', color: '#2f2825', belly: '#2f2825', hoof: '#1d1917', tuft: 1 },
  sheep: { L: 0.95, H: 0.78, G: 0.33, neck: 0.22, na: 36, head: 0.12, snout: 0.17, leg: 0.04, tail: [0.12, -40], ears: 'side', color: '#f1ebde', belly: '#f1ebde', mat: 'wool', face: '#4a403a', socks: '#4a403a', hoof: '#2a2422' },
  goat: { L: 0.9, H: 0.75, G: 0.2, neck: 0.34, na: 52, head: 0.11, snout: 0.17, leg: 0.036, tail: [0.12, 45], ears: 'side', horns: 'back', color: '#e2d8c8', belly: '#f3ecdf', beard: 1, hoof: '#3a322c' },
  pig: { L: 1.1, H: 0.72, G: 0.3, neck: 0.14, na: 12, head: 0.19, snout: 0.15, leg: 0.06, tail: [0.16, 50], ears: 'flop', color: '#e9a79c', belly: '#e9a79c', mat: 'skin', disc: '#dd8c82', hoof: '#6b4a44' },
  deer: { L: 1.15, H: 1.05, G: 0.22, neck: 0.5, na: 60, head: 0.12, snout: 0.22, leg: 0.04, tail: [0.14, 30], ears: 'side', horns: 'antlers', color: '#a8703f', belly: '#ecdcc2', hoof: '#2d2723' },
  elephant: { L: 2.9, H: 2.7, G: 0.82, neck: 0.5, na: 18, head: 0.55, snout: 0.1, leg: 0.24, tail: [1.1, -80], ears: 'fan', trunk: 1, tusks: 1, color: '#8f9198', belly: '#8f9198', mat: 'skin', hoof: '#b9b5ac', tuft: 1 },
  rabbit: { L: 0.32, H: 0.2, G: 0.1, neck: 0.06, na: 50, head: 0.075, snout: 0.04, leg: 0.024, tail: [0.04, 30], ears: 'long', color: '#c9b294', belly: '#f3ecdf' },
};
Object.assign(Q, {
  puppy: { ...Q.dog, L: 0.45, H: 0.32, G: 0.12, head: 0.115, snout: 0.09, neck: 0.1, leg: 0.034, tail: [0.2, 60] },
  tiger: { ...Q.lion, mane: null, tuft: 0, color: '#d98a3a', belly: '#f3e6cf', stripes: '#2a211c' },
  leopard: { ...Q.lion, mane: null, tuft: 0, L: 1.3, H: 0.8, G: 0.22, head: 0.17, color: '#d9ac5e', belly: '#f0e0bc' },
  giraffe: { L: 1.7, H: 2.7, G: 0.4, neck: 2.2, na: 70, head: 0.2, snout: 0.36, leg: 0.1, tail: [0.9, -80], ears: 'side', horns: 'short', color: '#dcae62', belly: '#ecd9ac', spots: '#8f5a2c', hoof: '#4a3a2c', tuft: 1 },
  zebra: { ...Q.horse, L: 1.4, H: 1.3, G: 0.3, neck: 0.6, color: '#f0ede6', belly: '#f0ede6', stripes: '#26221f', hair: '#26221f' },
});
const B = { // birds: L body, leg, neck, head, beak
  hen: { L: 0.36, leg: 0.16, neck: 0.13, head: 0.062, beak: 0.05, color: '#b8683a', wing: '#97502a', tail: 0.18, comb: '#d0342c', legc: '#e0a03a' },
  rooster: { L: 0.42, leg: 0.2, neck: 0.18, head: 0.066, beak: 0.055, color: '#b5482a', wing: '#4a5a3a', tail: 0.34, comb: '#d0342c', legc: '#e0a03a', tailc: '#25402f' },
  duck: { L: 0.42, leg: 0.1, neck: 0.16, head: 0.07, beak: 0.1, color: '#f3efe6', wing: '#e6e0d3', tail: 0.1, legc: '#e58f2e' },
  bird: { L: 0.16, leg: 0.05, neck: 0.02, head: 0.042, beak: 0.03, color: '#4f8fc0', wing: '#39709f', belly: '#f0d9b0', tail: 0.09, legc: '#4a3a30' },
  seagull: { L: 0.36, leg: 0.09, neck: 0.05, head: 0.06, beak: 0.07, color: '#f6f5f1', wing: '#a9b1b8', tail: 0.12, legc: '#e0a03a' },
  crow: { L: 0.34, leg: 0.1, neck: 0.04, head: 0.065, beak: 0.08, color: '#26272c', wing: '#1d1e22', tail: 0.18, legc: '#26272c', beakc: '#2a2a2e' },
  penguin: { L: 0.34, leg: 0.05, neck: 0.0, head: 0.085, beak: 0.08, color: '#262b33', wing: '#262b33', belly: '#f6f4ee', tail: 0.05, upright: 1, legc: '#e58f2e' },
};
const F = { fish: { L: 0.4, color: '#e8843a', fin: '#f2b45a' }, shark: { L: 3.2, color: '#7c8a96', fin: '#6c7a86', dorsal: 1.8 }, dolphin: { L: 2.3, color: '#7d97ab', fin: '#6b8498', dorsal: 1.4, flat: 1 }, whale: { L: 9, color: '#4a6478', fin: '#3f5668', flat: 1, dorsal: 0.6 } };
export const ANIMALS = [...Object.keys(Q), ...Object.keys(B), ...Object.keys(F)];
const eye = (x, y, z, r) => [-1, 1].flatMap((s) => [{ shape: 'ball', mat: 'gloss', color: '#1b1614', r, pos: [x, y, s * z] }, { shape: 'ball', mat: 'glow', color: '#ffffff', r: r * 0.28, pos: [x + r * 0.62, y + r * 0.5, s * (z + r * 0.52)] }]);
const limb = (path, color, mat, o = {}) => ({ shape: 'limb', path, color, mat, ...o });

function quad(o) {
  const p = [], m = o.mat || 'fur', c = o.color, { L, H, G } = o, by = H - G * 0.85, RD = Math.PI / 180, hx = L / 2 - G * 0.5, bx = -L / 2 + G * 0.55, fm = m === 'wool' ? 'fur' : m, two = o.belly !== c;
  p.push(limb([[bx - G * 0.1, by + G * 0.12, 0, G * 0.82], [bx + L * 0.16, by + G * 0.05, 0, G * 0.98], [0, by - G * 0.04, 0, G * 0.96], [hx - L * 0.08, by, 0, G * 1.02], [hx + G * 0.25, by + G * 0.1, 0, G * 0.78]], c, m, { sides: 26 }));
  if (two) p.push({ shape: 'ball', mat: fm, color: o.belly, size: [L * 0.72, G * 1.2, G * 1.5], pos: [0, by - G * 0.46, 0] });
  if (o.udder) p.push({ shape: 'ball', mat: 'skin', color: '#e5a79b', size: [0.36, 0.3, 0.32], pos: [bx + 0.25, by - G * 0.95, 0] });
  if (o.spots) [[-0.3, 0.45, 1], [0.12, 0.2, 1], [0.34, 0.6, 1], [-0.12, 0.5, -1], [0.25, 0.1, -1], [-0.36, 0, -1]].forEach(([u, v, s], i) => p.push({ shape: 'ball', mat: m, color: o.spots, size: [L * (0.2 + (i % 3) * 0.05), G * (0.75 + (i % 2) * 0.3), G * 0.4], pos: [u * L, by + v * G * 0.8, s * G * (0.86 - v * 0.34)], rot: [s * -v * 48, 0, 0] }));
  if (o.stripes) for (let i = 0; i < 8; i++) p.push({ shape: 'ring', mat: m, color: o.stripes, r: G * 0.985, tube: G * (0.04 + (i % 2) * 0.02), arc: 180, pos: [bx + (L - G) * (i / 7.6), by - G * 1.03, 0], rot: [0, 90, 0] });
  // legs swing from the hip in diagonal pairs
  const lg = o.leg; [[hx - G * 0.05, 1, 0], [hx - G * 0.05, -1, 0.5], [bx + G * 0.1, 1, 0.5], [bx + G * 0.1, -1, 0]].forEach(([x, s, ph], i) => {
    const back = i > 1, top = by - G * 0.1, k = back ? 1 : -0.35, parts = [limb([[0, 0, 0, lg * (back ? 2.3 : 1.9)], [k * lg * 0.5, -top * 0.42, 0, lg * 1.25], [-k * lg * 1.2, -top * 0.62, 0, lg * 0.92], [0, -top * 0.9, 0, lg * 0.85]], c, fm)];
    if (o.socks) parts.push(limb([[-k * lg * 0.9, -top * 0.64, 0, lg * 1.02], [0, -top * 0.9, 0, lg * 0.94]], o.socks, 'fur'));
    parts.push(o.hoof ? { shape: 'cylinder', mat: 'paint', color: o.hoof, r: lg * 1.35, r2: lg * 0.95, h: lg * 1.6, pos: [0, -top, 0] } : { shape: 'ball', mat: fm, color: o.socks || o.belly, size: [lg * 3.4, lg * 1.9, lg * 2.5], pos: [lg * 0.6, -top + lg * 0.95, 0] });
    p.push({ parts, pos: [x, top, s * G * 0.56], walk: { axis: [0, 0, 1], amp: 24, phase: ph, rate: 1.1 / Math.sqrt(H) } });
  });
  // neck and head hang from the shoulders and nod
  const a = o.na * RD, nx = Math.cos(a) * o.neck, ny = Math.sin(a) * o.neck, h = o.head, hd = [], fc = o.face || c, nr = o.neck > 1.2 ? h * 0.8 : Math.max(h * 0.78, G * 0.46), long = o.neck > 0.35;
  hd.push(limb([[-G * 0.2, -G * 0.1, 0, G * 0.74], [nx * 0.5, ny * 0.5, 0, (nr + G * 0.6) / 2], [nx, ny, 0, nr * 0.95]], c, m));
  if (o.mane) for (let i = 0; i < 26; i++) { const t = i * 2.4, r = h * (0.95 + (i % 3) * 0.16); hd.push({ shape: 'ball', mat: 'fur', color: i % 2 ? o.mane : '#a0682f', size: [h * 1.1, h * 0.95, h * 0.95], pos: [nx - h * (0.05 + (i % 4) * 0.16), ny + Math.sin(t) * r, Math.cos(t) * r] }); }
  const X = nx + h * 0.35, Y = ny + h * 0.2, sn = o.snout, drop = long ? 0.62 : 0.28, tx = X + h * (o.nose ? 1.2 : o.hoof ? 1.14 : 1) + sn, ty = Y - h * 0.22 - sn * drop;
  hd.push({ shape: 'ball', mat: fm, color: fc, size: [h * 2.25, h * 2, h * 1.9], pos: [X, Y, 0] }, limb([[X + h * 0.2, Y - h * 0.1, 0, h * 0.8], [X + h * 0.6 + sn * 0.6, Y - h * 0.24 - sn * drop * 0.6, 0, h * (o.hoof ? 0.66 : 0.54)], [X + h * 0.6 + sn, Y - h * 0.3 - sn * drop, 0, h * (o.hoof ? 0.58 : 0.46)]], two && !o.face && !o.hoof ? o.belly : fc, fm), ...(o.nose ? [{ shape: 'ball', mat: 'skin', color: o.nose, size: [h * 1.0, h * 1.12, h * 1.3], pos: [X + h * 0.72 + sn, Y - h * 0.3 - sn * drop, 0] }] : []));
  if (o.disc) { hd.push({ shape: 'cylinder', mat: 'skin', color: o.disc, r: h * 0.48, h: h * 0.22, pos: [tx - h * 0.08, ty, 0], rot: [0, 0, -90] }); for (const s of [-1, 1]) hd.push({ shape: 'ball', mat: 'matte', color: '#7a3f3a', r: h * 0.1, pos: [tx + h * 0.14, ty, s * h * 0.18] }); }
  else if (!o.trunk) { if (o.hoof) for (const s of [-1, 1]) hd.push({ shape: 'ball', mat: 'matte', color: '#2a2220', size: [h * 0.14, h * 0.16, h * 0.1], pos: [tx - h * 0.02, ty + h * 0.1, s * h * 0.2] }); else hd.push({ shape: 'ball', mat: 'gloss', color: '#221c1a', size: [h * 0.36, h * 0.3, h * 0.42], pos: [tx - h * 0.02, ty + h * 0.2, 0] }); }
  hd.push(...eye(X + h * 0.62, Y + h * 0.3, h * 0.66, h * 0.17));
  const ear = {
    flop: (s) => limb([[X - h * 0.15, Y + h * 0.72, s * h * 0.6, h * 0.2], [X - h * 0.1, Y + h * 0.5, s * h, h * 0.3], [X, Y - h * 0.25, s * h * 1.08, h * 0.24]], o.earc || fc, fm, { squash: 0.5 }),
    point: (s) => ({ shape: 'cone', mat: fm, color: o.earc || fc, r: h * 0.36, h: h * 0.85, pos: [X - h * 0.2, Y + h * 0.66, s * h * 0.52], rot: [s * 12, 0, 8] }),
    round: (s) => ({ shape: 'ball', mat: fm, color: fc, size: [h * 0.3, h * 0.75, h * 0.75], pos: [X - h * 0.25, Y + h * 0.82, s * h * 0.68] }),
    side: (s) => limb([[X - h * 0.3, Y + h * 0.5, s * h * 0.7, h * 0.16], [X - h * 0.35, Y + h * 0.48, s * h * 1.3, h * 0.28], [X - h * 0.3, Y + h * 0.35, s * h * 1.8, h * 0.08]], fc, fm, { squash: 0.5 }),
    long: (s) => limb([[X - h * 0.2, Y + h * 0.75, s * h * 0.34, h * 0.18], [X - h * 0.42, Y + h * 1.7, s * h * 0.5, h * 0.28], [X - h * 0.6, Y + h * 2.5, s * h * 0.62, h * 0.08]], fc, fm, { squash: 0.5 }),
    fan: (s) => ({ shape: 'ball', mat: m, color: c, size: [h * 1.5, h * 2.3, h * 0.2], pos: [X - h * 0.95, Y - h * 0.15, s * h * 1.25], rot: [0, s * 32, 0], swing: { axis: 'y', amp: 7, period: 3 } }),
  }[o.ears]; if (ear) for (const s of [-1, 1]) hd.push(ear(s));
  if (o.horns === 'antlers') { const w = (q) => limb(q, '#a58c68', 'wood'); for (const s of [-1, 1]) hd.push(w([[X - h * 0.2, Y + h * 0.8, s * h * 0.3, h * 0.14], [X - h * 0.8, Y + h * 2.2, s * h * 1.3, h * 0.12], [X - h * 0.1, Y + h * 3.6, s * h * 1.7, h * 0.04]]), w([[X - h * 0.62, Y + h * 1.7, s * h, h * 0.09], [X + h * 0.3, Y + h * 2.6, s * h, h * 0.03]]), w([[X - h * 0.75, Y + h * 2.4, s * h * 1.4, h * 0.09], [X - h * 1.3, Y + h * 3.3, s * h * 1.7, h * 0.03]])); }
  else if (o.horns) { const q = { short: [[0, 0.7, 0.5], [0, 1, 1], [0.2, 1.4, 1.1]], long: [[0, 0.7, 0.5], [0.2, 0.9, 1.5], [0.9, 1.6, 1.8]], back: [[0, 0.8, 0.3], [-0.6, 1.9, 0.5], [-1.5, 2.2, 0.75]] }[o.horns] || []; if (q.length) for (const s of [-1, 1]) hd.push(limb(q.map((v, i) => [X - h * 0.2 + v[0] * h, Y + v[1] * h, s * v[2] * h, h * [0.17, 0.13, 0.03][i]]), o.hornc || '#d9cdb4', 'paint')); }
  if (o.hair) for (let i = 0; i < 12; i++) { const t = i / 11, off = (nr + G * 0.3 * (1 - t)) * 0.9; hd.push({ shape: 'ball', mat: 'fur', color: o.hair, size: [h * 1.05, h * 1.15, h * 0.42], pos: [nx * t - Math.sin(a) * off + (t > 0.9 ? h * 0.3 : 0), ny * t + Math.cos(a) * off + (t > 0.9 ? h * 0.4 : 0), 0] }); }
  if (o.beard) hd.push({ shape: 'cone', mat: 'fur', color: o.belly, r: h * 0.22, h: h * 0.9, pos: [tx - h * 0.35, ty - h * 0.3, 0], rot: [180, 0, 0] });
  if (o.trunk) { hd.push({ parts: [limb([[0, 0, 0, h * 0.42], [h * 0.55, -h * 0.8, 0, h * 0.3], [h * 0.6, -h * 1.9, 0, h * 0.22], [h * 0.9, -h * 2.7, 0, h * 0.16], [h * 1.35, -h * 2.8, 0, h * 0.13]], c, m)], pos: [X + h * 0.75, Y - h * 0.15, 0], swing: { axis: 'z', amp: 6, period: 3.4 } }); for (const s of [-1, 1]) hd.push(limb([[X + h * 0.6, Y - h * 0.65, s * h * 0.42, h * 0.13], [X + h * 1.3, Y - h * 1.2, s * h * 0.55, h * 0.1], [X + h * 1.9, Y - h * 0.95, s * h * 0.5, h * 0.03]], '#f2ead6', 'gloss')); }
  p.push({ parts: hd, pos: [hx + G * 0.1, by + G * 0.35, 0], walk: { axis: [0, 0, 1], amp: 3, idle: 1.6, idleRate: 0.32, rate: 2.2 / Math.sqrt(H) } });
  const [tl, ta] = o.tail, t1 = ta * RD, b = o.bushy || 0, tr = Math.max(0.012, lg * 0.5), T = [[0, 0, 0, tr * (1 + b)], [-Math.cos(t1) * tl * 0.5, Math.sin(t1) * tl * 0.42, 0, tr * (1 + b * 1.9)], [-Math.cos(t1) * tl, Math.sin(t1) * tl, 0, tr * 0.7]], tp = [limb(T, o.hair || c, fm)], wag = o.ears === 'flop' && !o.disc;
  if (o.hair) tp.push(limb(T.map((v, i) => [v[0], v[1], 0, ([0.03, 0.085, 0.03][i] * H) / 1.4]), o.hair, 'fur')); if (o.tuft) tp.push({ shape: 'ball', mat: 'fur', color: o.mane || o.spots || '#3a2d28', size: [tr * 4, tr * 7, tr * 4], pos: [T[2][0], T[2][1], 0] }); if (two && b > 1) tp.push({ shape: 'ball', mat: 'fur', color: o.belly, size: [tl * 0.3, tr * 3.4, tr * 3.4], pos: [T[2][0], T[2][1], 0], rot: [0, 0, -ta] });
  p.push({ parts: tp, pos: [bx - G * 0.72, by + G * 0.4, 0], walk: { axis: [0, 1, 0], amp: 10, idle: wag ? 16 : 7, idleRate: wag ? 1.8 : 0.45, rate: 1.4 } });
  return p;
}
function bird(d, o) {
  const { L } = o, p = [], G = L * 0.3, up = o.upright, fly = d.flying, y = fly ? 0.2 : o.leg + (up ? L * 0.62 : G * 0.9), m = 'fur';
  p.push(up ? { shape: 'ball', mat: m, color: o.color, size: [L * 0.72, L * 1.35, L * 0.76], pos: [0, y, 0] } : limb([[-L * 0.42, y + G * 0.35, 0, G * 0.4], [-L * 0.08, y, 0, G], [L * 0.24, y + G * 0.12, 0, G * 0.8]], o.color, m, { sides: 20 }));
  if (o.belly) p.push({ shape: 'ball', mat: m, color: o.belly, size: up ? [L * 0.66, L * 1.15, L * 0.6] : [L * 0.6, G * 1.6, G * 1.6], pos: up ? [L * 0.07, y - 0.01, 0] : [L * 0.12, y - G * 0.3, 0] });
  const hx = up ? L * 0.05 : L * 0.32, hy = y + (up ? L * 0.76 : G * 0.7) + o.neck, h = o.head; if (!up) p.push(limb([[L * 0.22, y + G * 0.2, 0, G * 0.62], [hx, hy, 0, h * 0.8]], o.color, m));
  p.push({ shape: 'ball', mat: m, color: o.color, r: h, pos: [hx + h * 0.1, hy, 0] }, { shape: 'cone', mat: 'paint', color: o.beakc || o.legc, r: h * 0.42, h: o.beak, pos: [hx + h * 0.85, hy - h * 0.1, 0], rot: [0, 0, -90] }, ...eye(hx + h * 0.55, hy + h * 0.25, h * 0.72, h * 0.2));
  if (o.comb) { for (let i = 0; i < 3; i++) p.push({ shape: 'ball', mat: 'skin', color: o.comb, size: [h * 0.6, h * 0.9, h * 0.25], pos: [hx - h * 0.4 + i * h * 0.5, hy + h * 1.1, 0] }); p.push({ shape: 'ball', mat: 'skin', color: o.comb, size: [h * 0.4, h * 0.8, h * 0.4], pos: [hx + h * 0.85, hy - h * 0.8, 0] }); }
  for (let i = 0; i < 5; i++) p.push(limb([[-L * 0.36, y + G * 0.4, 0, 0.016], [-L * 0.36 - o.tail * 0.6, y + G * 0.5 + o.tail * (o.comb ? 0.75 : 0.1), (i - 2) * 0.014, L * 0.07], [-L * 0.36 - o.tail * (o.comb ? 0.9 : 1.1), y + G * 0.4 + o.tail * (o.comb ? 0.5 : 0.05), (i - 2) * 0.03, 0.01]], o.tailc || o.wing, m, { squash: 0.35 }));
  for (const s of [-1, 1]) {
    const W = L * 1.15; if (fly) p.push({ parts: [limb([[0.02, 0, 0, L * 0.12], [0, 0, s * W * 0.5, L * 0.2], [-L * 0.16, 0, s * W, L * 0.05]], o.wing, m, { squash: 0.22, sides: 12 })], pos: [L * 0.05, y + G * 0.5, s * G * 0.6], swing: { axis: 'x', amp: s * -34, period: d.flap ?? 0.45 } });
    else p.push(up ? limb([[0, y + L * 0.35, s * L * 0.36, L * 0.09], [-L * 0.06, y - L * 0.25, s * L * 0.46, L * 0.06]], o.wing, m, { squash: 0.6 }) : { shape: 'ball', mat: m, color: o.wing, size: [L * 0.66, G * 1.25, G * 0.5], pos: [-L * 0.1, y + G * 0.1, s * G * 0.86], rot: [0, 0, -8] });
  }
  if (!fly) for (const [s, ph] of [[-1, 0], [1, 0.5]]) p.push({ parts: [limb([[0, 0, 0, L * 0.035], [0.005, -o.leg * 0.95, 0, L * 0.026]], o.legc, 'paint'), ...[-1, 0, 1].map((t) => limb([[0, -o.leg * 0.97, 0, L * 0.026], [L * 0.17, -o.leg * 0.99, t * L * 0.08, L * 0.018]], o.legc, 'paint'))], pos: [0.01, o.leg, s * G * 0.45], walk: { axis: [0, 0, 1], amp: 28, phase: ph, rate: 2.6 } });
  return p;
}
function fish(o) {
  const { L } = o, G = L * 0.17, big = L > 1, m = big ? 'skin' : 'scales', p = [], y = G * 1.4;
  p.push(limb([[-L * 0.4, y, 0, G * 0.2], [-L * 0.15, y, 0, G * 0.72], [L * 0.12, y, 0, G], [L * 0.36, y - G * 0.05, 0, G * 0.62], [L * 0.48, y - G * 0.08, 0, G * 0.22]], o.color, m, { squash: big ? 1 : 0.62, sides: 22 }), ...eye(L * 0.33, y + G * 0.2, G * (big ? 0.6 : 0.36), big ? L * 0.013 : G * 0.17));
  if (big) p.push({ shape: 'ball', mat: m, color: '#eef0ee', size: [L * 0.66, G * 1.3, G * 1.7], pos: [L * 0.08, y - G * 0.4, 0] });
  const fin = (pts, pos, rot) => ({ shape: 'extrude', mat: 'skin', color: o.fin, points: pts.map((q) => [q[0] * L, q[1] * L]), smooth: true, depth: L * 0.018, pos, rot }); p.push(fin([[-0.1, 0], [0.08, 0], [-0.08, 0.13 * (o.dorsal || 0.7)]], [0, y + G * 0.8, 0]));
  for (const s of [-1, 1]) p.push(fin([[0, 0], [0.11, 0], [-0.05, -0.16]], [L * 0.1, y - G * 0.4, s * G * 0.6], [s * -50, 0, 0]));
  p.push({ parts: [fin([[0.04, 0], [-0.14, 0.14], [-0.08, 0], [-0.14, -0.14]], [0, 0, 0], o.flat ? [90, 0, 0] : undefined)], pos: [-L * 0.4, y, 0], swing: { axis: o.flat ? 'z' : 'y', amp: 24, period: big ? 1.4 : 0.6 } });
  return p;
}
// every number and colour of the presets can be overridden in the layer ({ type: 'dog', color: '#222', L: 1 })
const EXTRA = ['mane', 'spots', 'stripes', 'horns', 'hornc', 'socks', 'hair', 'belly', 'face', 'ears', 'earc', 'color', 'comb', 'wing', 'bushy', 'beard', 'hoof', 'nose', 'tuft'];
export function animalParts(d) {
  const t = d.type || 'dog', S = Q[t] || B[t] || F[t]; if (!S) { console.warn('unknown animal', t, 'use one of', ANIMALS.join(', ')); return []; }
  const o = { ...S }; for (const [k, v] of Object.entries(d)) if (k in S || EXTRA.includes(k)) o[k] = v; if (d.color && !d.belly && S.belly === S.color) o.belly = d.color;
  return Q[t] ? quad(o) : B[t] ? bird(d, o) : fish(o);
}
