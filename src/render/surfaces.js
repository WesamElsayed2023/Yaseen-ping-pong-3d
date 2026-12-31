/**
 * Physically based surfaces generated in code: matching colour, normal and roughness maps from one height field, so
 * light catches the grain of the boards, the joints of the brickwork and the scuffs on the court.
 */
import * as THREE from 'three';

const cache = new Map(); let SIZE = 512;
/** Smaller maps for the Low preset; clears nothing, sizes are part of the key. */
export const setSurfaceSize = (n) => { SIZE = n; };
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** Tileable value noise with period px, py. */
export function vnoise(x, y, px, py, s = 1) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a, n) => ((a % n) + n) % n;
  const a = hash(m(x0, px), m(y0, py), s), b = hash(m(x0 + 1, px), m(y0, py), s), c = hash(m(x0, px), m(y0 + 1, py), s), d = hash(m(x0 + 1, px), m(y0 + 1, py), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(u, v, f, oct = 4, s = 1, fy = f) { let r = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { r += a * vnoise(u * f, v * fy, f, fy, s + i); n += a; a *= 0.5; f *= 2; fy *= 2; } return r / n; }
const srgb = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; }, enc = (x) => 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.max(0, x) ** (1 / 2.4) - 0.055);
/** f(u, v, out) fills out.h (height), out.c ([r, g, b] linear) and out.r (roughness). */
function build(key, repeat, strength, f, extra) {
  const id = `${key}|${SIZE}`; if (cache.has(id)) return cache.get(id).clone();
  const n = SIZE, H = new Float32Array(n * n), C = new Uint8ClampedArray(n * n * 4), R = new Uint8ClampedArray(n * n * 4), N = new Uint8ClampedArray(n * n * 4), o = { h: 0, c: [0, 0, 0], r: 0.8 };
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { f(x / n, y / n, o); H[i] = o.h; C[i * 4] = enc(o.c[0]); C[i * 4 + 1] = enc(o.c[1]); C[i * 4 + 2] = enc(o.c[2]); R[i * 4 + 1] = o.r * 255; C[i * 4 + 3] = R[i * 4 + 3] = 255; }
  const k = strength * (n / 512);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const l = H[y * n + ((x + n - 1) % n)], r = H[y * n + ((x + 1) % n)], d = H[((y + n - 1) % n) * n + x], t = H[((y + 1) % n) * n + x], nx = (l - r) * k, ny = (d - t) * k, q = 1 / Math.hypot(nx, ny, 1); N[i * 4] = (nx * q * 0.5 + 0.5) * 255; N[i * 4 + 1] = (ny * q * 0.5 + 0.5) * 255; N[i * 4 + 2] = (q * 0.5 + 0.5) * 255; N[i * 4 + 3] = 255; }
  const tx = (d, color) => { const t = new THREE.DataTexture(d, n, n); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const m = new THREE.MeshStandardMaterial({ map: tx(C, true), ...(n > 256 ? { normalMap: tx(N), roughnessMap: tx(R), roughness: 1 } : { roughness: 0.7 }), ...extra }); cache.set(id, m); return m.clone();
}
const mixc = (o, a, b, t) => { for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * t; }, mul = (o, k) => { o[0] *= k; o[1] *= k; o[2] *= k; };
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Competition vinyl: fine pebble, faint wear and shoe scuffs that change the gloss more than the colour. */
export const vinyl = (key, color, repeat = [3, 5]) => { const c = srgb(color); return build(`vinyl${key}`, repeat, 0.9, (u, v, o) => { const p = vnoise(u * 170, v * 170, 170, 170, 3), w = fbm(u, v, 5, 5, 9), s = step(0.63, 0.8, fbm(u, v, 9, 3, 21, 46)); o.h = p * 0.42 + w * 0.3; for (let i = 0; i < 3; i++) o.c[i] = c[i] * (0.8 + 0.34 * w + 0.12 * (p - 0.5)); mul(o.c, 1 - 0.16 * s); o.r = 0.5 + 0.22 * w + 0.08 * p - 0.12 * s; }); };
/** Sprung hardwood with bevelled boards, grain and uneven varnish. */
export const boards = (key, a, b, repeat = [5, 5], gloss = 0.32) => { const A = srgb(a), B = srgb(b), P = 6; return build(`boards${key}`, repeat, 3.2, (u, v, o) => {
  const x = u * P, i = Math.floor(x), fx = x - i, off = hash(i, 7, 1), y = v * 2 + off, j = Math.floor(y), fy = y - j, id = hash(i, ((j % 2) + 2) % 2, 5), ring = fbm(u, v, 24, 4, 11 + i, 3), grain = vnoise(u * 256, v * 10, 256, 10, 4), fig = 0.5 + 0.5 * Math.sin((ring * 9 + id * 6) * 3.1);
  const edge = Math.min(fx, 1 - fx) * 0.22, e2 = Math.min(fy, 1 - fy) * 0.7, seam = step(0, 0.0045, Math.min(edge, e2)); mixc(o.c, A, B, Math.min(1, id * 0.75 + fig * 0.3)); mul(o.c, (0.82 + 0.2 * grain + 0.14 * (ring - 0.5)) * (0.86 + 0.28 * id) * (0.22 + 0.78 * seam)); o.h = seam * 0.5 + grain * 0.05 + ring * 0.05; o.r = gloss + 0.16 * grain + 0.14 * fbm(u, v, 4, 3, 33) + (1 - seam) * 0.4; }); };
export const bricks = (key, a, mortar, repeat = [5, 2]) => { const A = srgb(a), M = srgb(mortar); return build(`bricks${key}`, repeat, 5.5, (u, v, o) => {
  const y = v * 10, j = Math.floor(y), fy = y - j, x = u * 4 + (j % 2) * 0.5, i = Math.floor(x), fx = x - i, id = hash(((i % 4) + 4) % 4, j, 2), n = fbm(u, v, 40, 4, 6), wob = (n - 0.5) * 0.02, d = Math.min(Math.min(fx, 1 - fx) * 0.25, Math.min(fy, 1 - fy) * 0.1) + wob * 0.12, k = step(0.0035, 0.009, d); for (let q = 0; q < 3; q++) o.c[q] = M[q] * (0.75 + 0.4 * n) * (1 - k) + A[q] * (0.6 + 0.6 * id) * (0.75 + 0.5 * n) * k; if (id > 0.86) mul(o.c, 0.62); o.h = k * (0.55 + 0.16 * id) + n * 0.24; o.r = 0.93 - 0.12 * n * k; }); };
export const plaster = (key, color, repeat = [3, 1.2]) => { const c = srgb(color); return build(`plaster${key}`, repeat, 3, (u, v, o) => { const n = fbm(u, v, 6, 5, 2), g = fbm(u, v, 70, 3, 8); o.h = n * 0.35 + g * 0.22; for (let i = 0; i < 3; i++) o.c[i] = c[i] * (0.86 + 0.2 * n + 0.07 * g); o.r = 0.86 + 0.1 * g; }); };
export const concrete = (key, color, repeat = [4, 4], gloss = 0.55) => { const c = srgb(color); return build(`concrete${key}`, repeat, 3.4, (u, v, o) => { const n = fbm(u, v, 5, 6, 12), g = vnoise(u * 200, v * 200, 200, 200, 5), pit = step(0.86, 0.95, vnoise(u * 60, v * 60, 60, 60, 15)); o.h = n * 0.4 + g * 0.12 - pit * 0.3; for (let i = 0; i < 3; i++) o.c[i] = c[i] * (0.68 + 0.6 * n + 0.1 * (g - 0.5)) * (1 - 0.3 * pit); o.r = gloss + 0.35 * n; }); };
/** Painted acrylic court: gritty sand finish. */
export const acrylic = (key, color, repeat = [4, 6]) => { const c = srgb(color); return build(`acrylic${key}`, repeat, 2, (u, v, o) => { const g = vnoise(u * 230, v * 230, 230, 230, 5), w = fbm(u, v, 4, 5, 14), s = step(0.6, 0.8, fbm(u, v, 14, 3, 25)); o.h = g * 0.5 + w * 0.2; for (let i = 0; i < 3; i++) o.c[i] = c[i] * (0.78 + 0.36 * w + 0.16 * (g - 0.5)) * (1 - 0.1 * s); o.r = 0.8 + 0.14 * g; }); };
export const grass = (repeat = [34, 34]) => { const A = srgb('#28561d'), B = srgb('#7da548'); return build('grass', repeat, 7, (u, v, o) => { const b = vnoise(u * 200 + 3 * vnoise(u * 20, v * 20, 20, 20, 1), v * 64, 200, 64, 4), b2 = vnoise(u * 90, v * 220, 90, 220, 9), p = fbm(u, v, 4, 4, 17), k = Math.max(b, b2 * 0.9); mixc(o.c, A, B, k * 0.75 + p * 0.25); mul(o.c, 0.35 + 0.85 * k); o.h = k; o.r = 0.95; }); };
export const foliage = () => build('foliage', [5, 3], 8, (u, v, o) => { const a = vnoise(u * 34, v * 34, 34, 34, 3), b = vnoise(u * 60, v * 60, 60, 60, 6), k = Math.max(a, b); o.h = k; o.c[0] = o.c[1] = o.c[2] = 0.25 + 0.95 * k * k; o.r = 0.85; });
export const cloth = () => build('cloth', [3, 3], 3, (u, v, o) => { const w = 0.5 + 0.25 * Math.sin(u * 402.1) + 0.25 * Math.sin(v * 402.1), n = fbm(u, v, 6, 4, 3); o.h = w * 0.3 + n; o.c[0] = o.c[1] = o.c[2] = 0.72 + 0.35 * n; o.r = 0.92; });
/** Micro texture of the table top: roughness and normal only, the painted colour stays as it is. */
export const tableGrain = () => { const m = build('tabletop', [2, 4], 1.1, (u, v, o) => { const g = vnoise(u * 220, v * 220, 220, 220, 5), w = fbm(u, v, 5, 5, 8); o.h = g * 0.3; o.c[0] = o.c[1] = o.c[2] = 1; o.r = 0.3 + 0.16 * w + 0.05 * g; }); return m.normalMap ? { normalMap: m.normalMap, roughnessMap: m.roughnessMap } : {}; };
