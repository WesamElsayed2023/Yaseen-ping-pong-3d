/** Renders the PNG app icons without any image dependency (4x supersampled shapes + zlib PNG encoder). */
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function pixel(x, y, round, k) { // coordinates in 0..512 design space
  if (round) { const q = 112, dx = Math.max(q - x, x - (512 - q), 0), dy = Math.max(q - y, y - (512 - q), 0); if (Math.hypot(dx, dy) > q) return null; }
  x = 256 + (x - 256) / k; y = 256 + (y - 256) / k;
  if (Math.hypot(x - 372, y - 138) < 52) return hex('#ff8a2b');
  const a = (-40 * Math.PI) / 180, X = 236 + (x - 236) * Math.cos(a) - (y - 236) * Math.sin(a), Y = 236 + (x - 236) * Math.sin(a) + (y - 236) * Math.cos(a);
  if (Y > 344 && Y < 378 && Math.abs(X - 236) < 68 - ((Y - 344) * 26) / 34) return hex('#c99b62');
  if (Math.hypot(X - 236, Y - 222) < 142) return hex('#d01a2a'); if (Math.abs(X - 236) < 26 && Y > 330 && Y < 470) return hex('#c99b62'); return hex('#0f4a92');
}
function png(n, round, k) {
  const raw = Buffer.alloc((n * 4 + 1) * n), S = 4; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let r = 0, g = 0, b = 0, a = 0; for (let s = 0; s < S * S; s++) { const c = pixel(((i + ((s % S) + 0.5) / S) / n) * 512, ((j + (Math.floor(s / S) + 0.5) / S) / n) * 512, round, k); if (c) { r += c[0]; g += c[1]; b += c[2]; a++; } } const o = j * (n * 4 + 1) + 1 + i * 4; if (a) { raw[o] = r / a; raw[o + 1] = g / a; raw[o + 2] = b / a; raw[o + 3] = (a / (S * S)) * 255; } }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); }; const h = Buffer.alloc(13); h.writeUInt32BE(n, 0); h.writeUInt32BE(n, 4); h[8] = 8; h[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const [f, n, r, k] of [['icon-180', 180, false, 0.9], ['icon-192', 192, true, 1], ['icon-512', 512, true, 1], ['icon-maskable-512', 512, false, 0.72]]) writeFileSync(new URL(`../public/icons/${f}.png`, import.meta.url), png(n, r, k));
console.log('icons written');
