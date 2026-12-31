/**
 * Modelled 3D face: shaped skull, eyes that look at the ball and blink, brows, nose, lips and ears, with
 * expressions (neutral, smile, joy, sad, effort) blended by PlayerModel. Head space: front is -z, metres.
 */
import * as THREE from 'three';
import { faceTex, pores } from './textures.js';

const RX = 0.09, RY = 0.117, RZ = 0.1;
const low = (py) => Math.max(0, -py) ** 1.6;
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
/** Sculpted features as depth offsets (negative = towards the viewer): eye sockets, brow ridge, cheekbones, nose, lips and chin. */
function relief(x, y) {
  const a = Math.abs(x), t = Math.min(1, Math.max(0, (0.02 - y) / 0.047)), nose = y > 0.02 ? Math.exp(-(((y - 0.02) / 0.012) ** 2)) : y < -0.0275 ? Math.exp(-(((y + 0.0275) / 0.0052) ** 2)) : 1, w = 0.0075 + 0.0045 * t;
  return 0.0065 * bump(a, y, 0.034, 0.008, 0.019, 0.014) - 0.0035 * bump(a, y, 0.03, 0.034, 0.03, 0.011) - 0.0045 * bump(a, y, 0.05, -0.02, 0.022, 0.018) + 0.0035 * bump(a, y, 0.052, -0.058, 0.02, 0.022)
    - (0.0055 + 0.0145 * t ** 1.5) * nose * Math.exp(-((x / w) ** 2)) - 0.0075 * bump(a, y, 0.0115, -0.0275, 0.0052, 0.0062) - 0.0035 * bump(x, y, 0, -0.058, 0.026, 0.014) - 0.0065 * bump(x, y, 0, -0.094, 0.024, 0.016) + 0.0025 * bump(x, y, 0, -0.075, 0.02, 0.006);
}
/** Unit sphere point -> head surface: narrower jaw, slightly forward chin, flatter face. */
function shape(px, py, pz) {
  const k = low(py), front = Math.max(0, -pz), x = RX * px * (1 - 0.27 * k), y = RY * py;
  return [x, y, RZ * pz * (1 - 0.1 * k) - 0.012 * k * front + 0.004 * front ** 3 + (front > 0 && y < 0.07 ? relief(x, y) * Math.min(1, front * 1.6) : 0)];
}
/** z of the face surface at (x, y). */
export function faceZ(x, y) {
  const py = Math.max(-0.98, Math.min(0.98, y / RY)), px = x / (RX * (1 - 0.27 * low(py)));
  return shape(px, py, -Math.sqrt(Math.max(0, 1 - px * px - py * py)))[2];
}
/** Hair that follows the skull: hairline high on the forehead, above the ears, down to the nape. */
export function hairGeo(thick, back = 2.05, frontLine = 1.06) {
  const A = 44, B = 14, v = [], idx = [], uv = [];
  for (let i = 0; i <= A; i++) {
    const a = (i / A) * Math.PI * 2, c = Math.cos(a), line = (c > 0 ? 1.47 + (frontLine - 1.47) * c ** 0.8 : 1.47 + (back - 1.47) * (-c) ** 0.7) + 0.025 * Math.sin(a * 9);
    for (let j = 0; j <= B; j++) { const u = j / B, t = u * line, k = 1.012 + thick * Math.sqrt(1 - u ** 4), q = shape(Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * c); v.push(q[0] * k, q[1] * k, q[2] * k); uv.push(i / A, u); if (i < A && j < B) { const m = i * (B + 1) + j; idx.push(m, m + 1, m + B + 1, m + B + 1, m + 1, m + B + 2); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const skull = () => {
  const g = new THREE.SphereGeometry(1, 72, 54), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...shape(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals(); return g;
};
/** Tube that hugs the face; curve > 0 lifts the corners. */
const lip = (half, y, curve, r, bow = 0) => {
  const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1, x = u * half, yy = y + curve * (u * u - 0.4) + bow * Math.cos(u * Math.PI * 2) * (1 - Math.abs(u)); pts.push(new THREE.Vector3(x, yy, faceZ(x, yy) - r * 0.25)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 8);
};
/** Open grin: filled half-moon that follows the face. top..bottom are fractions of its height. */
const grin = (half, y, h, top, bottom, lift) => {
  const v = [], idx = [], N = 16; for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, x = u * half, c = 0.007 * u * u, d = h * Math.sqrt(Math.max(0, 1 - u * u)); for (const f of [top, bottom]) { const yy = y + c - d * f; v.push(x, yy, faceZ(x, yy) - lift); } if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const MY = -0.058;
export const FACE_GEO = {
  skull: skull(), ball: new THREE.SphereGeometry(1, 18, 14), lid: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), rim: new THREE.TorusGeometry(1, 0.075, 6, 24),
  neutralUp: lip(0.02, MY + 0.003, 0.001, 0.0032, 0.0009), neutralLow: lip(0.017, MY - 0.0025, 0.002, 0.0041), neutralLine: lip(0.022, MY, 0.0015, 0.0012),
  smileUp: lip(0.026, MY + 0.003, 0.009, 0.003, 0.0008), smileLow: lip(0.022, MY - 0.003, 0.009, 0.0039), smileLine: lip(0.029, MY, 0.0095, 0.0014),
  sadUp: lip(0.02, MY + 0.001, -0.007, 0.003), sadLow: lip(0.016, MY - 0.005, -0.005, 0.0038), sadLine: lip(0.022, MY - 0.002, -0.0075, 0.0014),
  joyHole: grin(0.03, MY + 0.007, 0.024, -0.05, 1, 0.0012), joyTeeth: grin(0.027, MY + 0.007, 0.024, 0, 0.36, 0.002), joyTongue: grin(0.016, MY + 0.004, 0.0205, 0.62, 0.97, 0.0018), joyUp: lip(0.031, MY + 0.0095, 0.007, 0.0028), 
};
const BROWS = { classic: [0, 0], happy: [0.003, -0.06], focused: [-0.003, 0.28], freckles: [0.002, -0.04], beard: [-0.001, 0.12] };

export class Face {
  constructor(look, skin) {
    const G = FACE_GEO, g = (this.group = new THREE.Group()), base = new THREE.Color(look.skin); this.style = look.face || 'classic';
    const std = (c, r = 0.6, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...e }), add = (geo, mat, parent = g) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
    const put = (mat, x, y, dz, sx, sy, sz) => { const m = add(G.ball, mat); m.position.set(x, y, faceZ(x, y) + dz); m.scale.set(sx, sy, sz); return m; };
    const browColor = look.hair === 'bald' ? '#3a2a20' : look.hairColor || '#2a1a10';
    add(G.skull, new THREE.MeshStandardMaterial({ map: faceTex({ skin: look.skin, face: this.style, brow: browColor }), roughness: 0.58, bumpMap: pores(), bumpScale: 0.35 })).castShadow = true;

    const shade = std(base.clone().multiplyScalar(0.72)), lipMat = std(base.clone().lerp(new THREE.Color('#b5423f'), 0.42), 0.45), dark = std('#3a1213', 0.8), white = std('#fbfcff', 0.25), iris = std(look.eyes || '#4b2e19', 0.3), black = std('#07070a', 0.2), brow = std(browColor, 0.9), glint = new THREE.MeshBasicMaterial({ color: '#ffffff' }), lash = std('#1c120e', 0.8);
    // The nose is part of the skull; only the nostrils are separate.
    for (const s of [-1, 1]) { put(dark, s * 0.0062, -0.0335, 0.0006, 0.0027, 0.0013, 0.0022); }
    // Ears with an inner shell.
    for (const s of [-1, 1]) { const e = add(G.ball, skin); e.scale.set(0.011, 0.029, 0.019); e.position.set(s * 0.09, -0.004, 0.006); e.rotation.y = s * 0.3; const i = add(G.ball, shade); i.scale.set(0.006, 0.019, 0.011); i.position.set(s * 0.0965, -0.002, 0.003); i.rotation.y = s * 0.3; }
    // Eyes: contents live in a unit sphere that the group flattens, so lids always fit.
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group(), x = s * 0.0345, y = 0.009, W = 0.0178, H = 0.0128; e.position.set(x, y, faceZ(x, y) + 0.0045); e.scale.set(W, H, 0.0105); e.rotation.y = s * -0.24; g.add(e);
      add(G.ball, white, e); const look3 = new THREE.Group(); e.add(look3);
      const disc = (mat, r, z, dx = 0, dy = 0) => { const m = add(G.ball, mat, look3); m.scale.set(r / W, r / H, 0.16); m.position.set(dx / W, dy / H, z); return m; };
      disc(iris, 0.0086, -0.92); disc(black, 0.0046, -0.99); disc(glint, 0.0018, -1.1, 0.0028, 0.0032);
      const lid = (sign) => { const l = new THREE.Group(), m = add(G.lid, skin, l); m.scale.setScalar(1.17); if (sign < 0) m.rotation.z = Math.PI; else { const r = add(G.rim, lash, l); r.rotation.x = Math.PI / 2; r.scale.setScalar(1.15); } e.add(l); return l; };
      const up = lid(1), down = lid(-1); down.rotation.x = -0.75;
      const b = add(G.ball, brow); b.position.set(s * 0.0355, 0.0335, faceZ(s * 0.0355, 0.0335) - 0.001); b.scale.set(0.0195, 0.0039, 0.0052); return { s, look3, up, down, brow: b, by: 0.0335 };
    });
    // Mouths: one group per expression.
    const mouth = (...parts) => { const m = new THREE.Group(); for (const [geo, mat] of parts) add(geo, mat, m); g.add(m); return m; }, two = (m) => { m.side = THREE.DoubleSide; return m; };
    this.mouths = {
      neutral: mouth([G.neutralUp, lipMat], [G.neutralLow, lipMat], [G.neutralLine, dark]), smile: mouth([G.smileUp, lipMat], [G.smileLow, lipMat], [G.smileLine, dark]), sad: mouth([G.sadUp, lipMat], [G.sadLow, lipMat], [G.sadLine, dark]),
      joy: mouth([G.joyHole, two(std('#3a1013', 0.9))], [G.joyTeeth, two(std('#ffffff', 0.35))], [G.joyTongue, two(std('#d2605f', 0.6))], [G.joyUp, lipMat]), effort: new THREE.Group(),
    };
    const ef = this.mouths.effort; g.add(ef); for (const [m, sx, sy, dz] of [[lipMat, 0.0185, 0.0072, 0.0008], [dark, 0.0145, 0.0032, -0.0022]]) { const o = add(G.ball, m, ef); o.position.set(0, MY, faceZ(0, MY) + dz); o.scale.set(sx, sy, 0.004); }
    if (this.style === 'beard') for (const s of [-1, 1]) { const m = put(brow, s * 0.0125, -0.0435, -0.0005, 0.0145, 0.0044, 0.0055); m.rotation.z = s * -0.22; }
    this.t = 0; this.next = 1 + Math.random() * 3; this.lift = 0; this.tilt = 0; this.open = 1; this.gx = this.gy = 0; this.set('neutral'); this.update(1, 'neutral');
  }
  set(k) { if (this.k === k) return; this.k = k; for (const n in this.mouths) this.mouths[n].visible = n === k; }
  /** mood: neutral | joy | sad | effort; gx, gy: gaze -1..1 (x to the character's +x, y up). */
  update(dt, mood = 'neutral', gx = 0, gy = 0) {
    this.set(mood === 'neutral' && (this.style === 'happy' || this.style === 'freckles') ? 'smile' : mood);
    this.t += dt; if (this.t > this.next + 0.15) { this.t = 0; this.next = 1.8 + Math.random() * 3.2; }
    const blink = this.t > this.next ? Math.sin(((this.t - this.next) / 0.15) * Math.PI) : 0, a = 1 - Math.exp(-14 * dt), [bl, bt] = BROWS[this.style] || BROWS.classic;
    const want = { neutral: [bl, bt, 1.1], joy: [0.008, 0.02, 0.98], sad: [0.003, -0.34, 0.8], effort: [-0.003, 0.24, 1.04] }[mood];
    this.lift += (want[0] - this.lift) * a; this.tilt += (want[1] - this.tilt) * a; this.open += (want[2] * (this.style === 'focused' ? 0.86 : 1) - this.open) * a; this.gx += (gx - this.gx) * a; this.gy += (gy - this.gy) * a;
    this.blink = blink; const open = this.open * (1 - blink);
    for (const e of this.eyes) { e.up.rotation.x = -0.95 + 1.5 * open; e.look3.rotation.set(this.gy * 0.35, -this.gx * 0.42, 0); e.brow.position.y = e.by + this.lift; e.brow.rotation.z = e.s * (this.tilt - 0.08); }
  }
}
