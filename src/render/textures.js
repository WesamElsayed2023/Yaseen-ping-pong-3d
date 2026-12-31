/** Procedural canvas textures. Keeps the download tiny and works offline with no image assets. */
import * as THREE from 'three';

const cache = new Map();
export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function tex(key, w, h, draw, { repeat, srgb = true } = {}) {
  if (key && cache.has(key)) return cache.get(key);
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  if (key) cache.set(key, t);
  return t;
}
export function noise(g, w, h, amt, n = 9000) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * amt})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}
export const tableTop = () => tex('table', 1024, 2048, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#12539f'); gr.addColorStop(0.5, '#0f4a92'); gr.addColorStop(1, '#12539f');
  g.fillStyle = gr; g.fillRect(0, 0, w, h); noise(g, w, h, 0.05, 26000);
  const m = w / 1.525; g.fillStyle = '#f6f8fb';
  g.fillRect(0, 0, 0.02 * m, h); g.fillRect(w - 0.02 * m, 0, 0.02 * m, h);
  const mv = h / 2.74; g.fillRect(0, 0, w, 0.02 * mv); g.fillRect(0, h - 0.02 * mv, w, 0.02 * mv);
  g.fillRect(w / 2 - 0.002 * m, 0, Math.max(3, 0.004 * m), h);
});
export const netTex = () => tex('net', 64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(225,232,240,.9)'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64); }, { repeat: [120, 9] });
export const wood = (key, a, b, planks = 8, repeat = [6, 6]) => tex(`wood-${key}`, 512, 512, (g, w, h) => {
  for (let i = 0; i < planks; i++) {
    const x = (i * w) / planks; g.fillStyle = i % 2 ? a : b; g.fillRect(x, 0, w / planks, h);
    for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(50,25,5,${Math.random() * 0.12})`; g.beginPath(); const xx = x + (Math.random() * w) / planks; g.moveTo(xx, 0); g.bezierCurveTo(xx + 3, h / 3, xx - 3, h / 1.5, xx, h); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 1.5, h); g.fillRect(x, ((i * 0.37) % 1) * h, w / planks, 1.5);
  }
}, { repeat });
export const mat = (key, color, repeat = [8, 8]) => tex(`mat-${key}`, 256, 256, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); noise(g, w, h, 0.07, 9000); }, { repeat });
export const board = (text, bg, fg) => tex(`board-${text}-${bg}`, 1024, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, bg); gr.addColorStop(1, '#0a1020'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.fillRect(0, h - 14, w, 14);
  g.font = `${/[\u0600-\u06ff]/.test(text) ? '' : 'italic '}900 110px "Segoe UI",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 - 4, w * 0.92);
});
export const glow = () => tex('glow', 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const blob = () => tex('blob', 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.45, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const ring = () => tex('ring', 128, 128, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); });

/** Ball skins carry printed marks and a two-tone half so rotation is readable. */
export const ballTex = (skin) => tex(`ball-${skin.base}-${skin.mark}-${skin.pattern || ''}`, 512, 256, (g, w, h) => {
  g.fillStyle = skin.base; g.fillRect(0, 0, w, h);
  if (skin.pattern === 'half') { g.fillStyle = skin.mark; g.fillRect(0, 0, w / 2, h); }
  else if (skin.pattern === 'galaxy') { for (let i = 0; i < 260; i++) { g.fillStyle = `hsla(${200 + Math.random() * 130},90%,${50 + Math.random() * 40}%,${Math.random()})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 7, 0, 7); g.fill(); } }
  else if (skin.pattern === 'stripes') { g.fillStyle = skin.mark; for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 46, h); }
  g.fillStyle = skin.mark; g.globalAlpha = 0.35; g.fillRect(0, h / 2 - 5, w, 10); g.globalAlpha = 1;
  if (!skin.pattern) for (const x of [w * 0.25, w * 0.75]) {
    g.font = '900 38px Arial'; g.textAlign = 'center'; g.fillText('★ ★ ★', x, h / 2 - 22); g.font = '800 30px Arial'; g.fillText('UPP 40+', x, h / 2 + 42);
  }
});

const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
/** Shirt fabric. u wraps around the torso: back at u=0.25, front at u=0.75. */
export function shirtTex({ color = '#1f6fe0', color2 = '#ffffff', pattern = 'plain' }, label = '') {
  return tex(`shirt-${color}-${color2}-${pattern}-${label}`, 512, 512, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = color2;
    if (pattern === 'stripes') for (let i = 0; i < 16; i += 2) g.fillRect((i * w) / 16, 0, w / 32, h);
    if (pattern === 'hoops') for (let i = 0; i < 5; i++) g.fillRect(0, h * 0.25 + i * 70, w, 24);
    if (pattern === 'sash') for (const o of [0, 256]) { g.beginPath(); g.moveTo(o, h); g.lineTo(o + 70, h); g.lineTo(o + 256, 0); g.lineTo(o + 186, 0); g.fill(); }
    if (pattern === 'split') g.fillRect(0, h * 0.55, w, h);
    if (pattern === 'chevron') { g.lineWidth = 26; g.strokeStyle = color2; for (const o of [0, 256]) for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(o, 190 + k * 60); g.lineTo(o + 128, 290 + k * 60); g.lineTo(o + 256, 190 + k * 60); g.stroke(); } }
    if (pattern === 'flames') for (let i = 0; i < 26; i++) { const x = (i * w) / 26; g.fillStyle = i % 2 ? color2 : shade(color2, 0.7); g.beginPath(); g.moveTo(x - 20, h); g.quadraticCurveTo(x - 10, h - 90, x + 4, h - 150 - (i * 73) % 130); g.quadraticCurveTo(x + 14, h - 80, x + 26, h); g.fill(); }
    if (pattern === 'carbon') for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.fillStyle = ((x + y) / 16) % 2 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.25)'; g.fillRect(x, y, 16, 16); }
    if (pattern === 'galaxy') for (let i = 0; i < 420; i++) { g.fillStyle = `hsla(${220 + Math.random() * 110},90%,${55 + Math.random() * 40}%,${Math.random() * 0.8})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 6, 0, 7); g.fill(); }
    g.fillStyle = shade(color, 0.6); g.fillRect(0, h - 12, w, 12);
    if (label) { // printed name on the back
      g.save(); g.translate(w * 0.25, h * 0.36); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 6; g.textAlign = 'center';
      g.font = '900 34px "Segoe UI",Arial'; g.strokeText(label.toUpperCase(), 0, 0, 150); g.fillText(label.toUpperCase(), 0, 0, 150); g.restore();
    }
  });
}
/** Combed hair strands and fine skin grain, used as bump maps. */
export const strands = () => tex('strands', 1024, 128, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const x = Math.random() * w, v = (Math.random() * 255) | 0; g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = 0.8 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 5, h / 2, x + (Math.random() - 0.5) * 16, h); g.stroke(); } }, { srgb: false });
export const pores = () => tex('pores', 512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.22, 60000); }, { srgb: false });
/** Skin tones, beard and freckles (front centre is u=0.75 for a head looking down -z). The features themselves are modelled in Face.js. */
export function faceTex({ skin, face = 'classic', brow = '#2a1a10' }) {
  return tex(`face-${skin}-${face}-${brow}`, 512, 256, (g, w, h) => {
    g.fillStyle = skin; g.fillRect(0, 0, w, h); const cx = w * 0.75;
    const soft = (x, y, r, c, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); };
    for (const s of [-1, 1]) { g.globalAlpha = 0.2; soft(cx + s * 40, 152, 24, '205,70,50', 0.8); g.globalAlpha = 0.22; soft(cx + s * 31, 120, 24, '60,25,15', 0.75); }
    g.globalAlpha = 0.18; soft(cx, 184, 16, '60,25,15', 0.4); g.globalAlpha = 1;
    if (face === 'beard') { g.fillStyle = brow; g.globalAlpha = 0.88; g.beginPath(); g.moveTo(cx - 84, 134); g.quadraticCurveTo(cx - 66, 172, cx - 34, 166); g.quadraticCurveTo(cx, 156, cx + 34, 166); g.quadraticCurveTo(cx + 66, 172, cx + 84, 134); g.lineTo(cx + 84, 178); g.quadraticCurveTo(cx + 60, 226, cx, 230); g.quadraticCurveTo(cx - 60, 226, cx - 84, 178); g.closePath(); g.fill(); g.globalAlpha = 1; }
    if (face === 'freckles') { g.fillStyle = 'rgba(120,60,30,.55)'; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(cx + (i % 2 ? 1 : -1) * (18 + (i * 7) % 24), 142 + (i * 5) % 14, 1.6, 0, 7); g.fill(); } }
  });
}
