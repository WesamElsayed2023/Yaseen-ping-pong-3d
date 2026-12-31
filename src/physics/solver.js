/** Shooting-method solvers: find the launch velocity that lands a spinning ball on a target. */
import { BALL, STEP, TABLE } from '../core/constants.js';
import { copy, v3, len } from '../core/math.js';
import { integrate, tableBounce } from './flight.js';

const Y = TABLE.y + BALL.r, NET = TABLE.y + TABLE.netH + BALL.r;
const DT = STEP * 2;

/** Position after exactly T seconds, plus clearance over the net (ball bottom to tape). */
function flyFor(p0, v0, w0, T) {
  const b = { p: copy(p0), v: copy(v0), w: copy(w0) };
  const n = Math.max(4, Math.ceil(T / DT)), h = T / n;
  let clear = Infinity;
  for (let i = 0; i < n; i++) {
    const { y, z } = b.p;
    integrate(b, h);
    if (z * b.p.z < 0) { const k = z / (z - b.p.z); clear = y + (b.p.y - y) * k - NET; }
  }
  return { p: b.p, v: b.v, clear };
}

/**
 * Rally shot: from p0 with spin w land at target {x, z} near the wanted speed.
 * Slows the shot down (longer flight) until the net clearance is met - so a low ball cannot be smashed flat.
 */
export function solveRally(p0, w, target, speed, minClear = 0.05, fixedT = 0) {
  const dist = Math.hypot(target.x - p0.x, target.z - p0.z);
  let T = fixedT || Math.max(0.09, dist / (speed * 0.94));
  let v = v3((target.x - p0.x) / T, (Y - p0.y) / T + 4.9 * T, (target.z - p0.z) / T), best = null;
  for (let k = 0; k < 34; k++) {
    let r;
    for (let i = 0; i < 6; i++) {
      r = flyFor(p0, v, w, T);
      const ex = target.x - r.p.x, ey = Y - r.p.y, ez = target.z - r.p.z;
      v.x += ex / T; v.y += ey / T; v.z += ez / T;
      if (Math.abs(ex) + Math.abs(ey) + Math.abs(ez) < 0.004) break;
    }
    best = { v: copy(v), T, clear: r.clear, speed: len(v) };
    if (r.clear >= minClear || !Number.isFinite(r.clear)) return best;
    T *= 1.05;
  }
  return best;
}

/** Simulates a serve: own bounce, net crossing, far bounce, optional third contact. */
export function simServe(p0, v0, w0) {
  const b = { p: copy(p0), v: copy(v0), w: copy(w0) };
  const hits = [];
  let clear = null, t = 0;
  while (t < 2 && b.p.y > 0.3 && hits.length < 3) {
    const { x, y, z } = b.p;
    integrate(b, DT); t += DT;
    if (z * b.p.z < 0) { const k = z / (z - b.p.z); clear = y + (b.p.y - y) * k - NET; }
    if (y >= Y && b.p.y < Y) {
      const k = (y - Y) / (y - b.p.y);
      const hx = x + (b.p.x - x) * k, hz = z + (b.p.z - z) * k;
      hits.push({ x: hx, z: hz, on: Math.abs(hx) <= TABLE.halfW && Math.abs(hz) <= TABLE.halfL });
      if (!hits[hits.length - 1].on) break;
      b.p.x = hx; b.p.z = hz; b.p.y = Y;
      tableBounce(b);
    }
  }
  return { hits, clear };
}

/**
 * Serve: launch from p0 so that the SECOND table contact is at `target`, the first being on the server's side.
 * Searches downward launch speeds and Newton-solves the horizontal velocity for each.
 */
export function solveServe(p0, w, target, { speed = 6, minClear = 0.03, side = 1, shortSecond = false } = {}) {
  let best = null;
  for (let vy = -5; vy <= 1.2; vy += 0.4) {
    let vz = -side * speed * 0.8, vx = (target.x - p0.x) / 0.5, r, ok = false;
    for (let i = 0; i < 9; i++) {
      r = simServe(p0, v3(vx, vy, vz), w);
      if (r.hits.length < 2) { vz *= 0.8; continue; }
      const h = r.hits[1], ez = target.z - h.z, ex = target.x - h.x;
      if (Math.abs(ez) < 0.015 && Math.abs(ex) < 0.015) { ok = true; break; }
      const travel = Math.abs(h.z - p0.z) || 0.1;
      vz *= Math.min(1.5, Math.max(0.6, 1 + (0.85 * ez * -side) / travel));
      vx += (ex / travel) * Math.abs(vz) * 0.8;
    }
    if (!ok || r.hits[0].z * side < 0.08 || !r.hits[0].on || r.clear === null) continue;
    const v = v3(vx, vy, vz), s = len(v);
    let cost = Math.abs(s - speed) + 2 * Math.max(0, r.clear - minClear);
    if (r.clear < minClear) cost += 3 + 60 * (minClear - r.clear);
    if (shortSecond && !(r.hits[2] && r.hits[2].on)) cost += 2.5;
    if (!best || cost < best.cost) best = { v, cost, clear: r.clear, first: r.hits[0], second: r.hits[1], third: r.hits[2] || null, speed: s };
  }
  return best;
}
