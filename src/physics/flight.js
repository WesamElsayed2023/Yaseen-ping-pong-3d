/** Aerodynamics and surface impulses shared by the live world, the predictor and the shot solvers. */
import { AIR, BALL, G, TABLE_SURFACE, MAX_AZIMUTH } from '../core/constants.js';
import { v3, cross, dot, len, mad, mul } from '../core/math.js';

const AREA = Math.PI * BALL.r * BALL.r;
const K = (0.5 * AIR.rho * AREA) / BALL.m;

/** Gravity + quadratic drag + Magnus lift (F_M proportional to w x v, with a saturating lift coefficient). */
export function accel(v, w) {
  const s = Math.hypot(v.x, v.y, v.z);
  const d = K * AIR.cd * s;
  let ax = -d * v.x, ay = -G - d * v.y, az = -d * v.z;
  const wl = Math.hypot(w.x, w.y, w.z);
  if (wl > 1 && s > 0.05) {
    const cl = 1 / (2 + s / (BALL.r * wl));
    const k = (K * cl * s) / wl;
    ax += k * (w.y * v.z - w.z * v.y);
    ay += k * (w.z * v.x - w.x * v.z);
    az += k * (w.x * v.y - w.y * v.x);
  }
  return { x: ax, y: ay, z: az };
}

/** Midpoint (RK2) integration step, mutates b = {p, v, w}. */
export function integrate(b, dt) {
  const { p, v, w } = b;
  const a = accel(v, w);
  const h = dt / 2;
  const vm = { x: v.x + a.x * h, y: v.y + a.y * h, z: v.z + a.z * h };
  const am = accel(vm, w);
  p.x += vm.x * dt; p.y += vm.y * dt; p.z += vm.z * dt;
  v.x += am.x * dt; v.y += am.y * dt; v.z += am.z * dt;
  const k = 1 - AIR.spinDecay * dt;
  w.x *= k; w.y *= k; w.z *= k;
}

/**
 * Rigid hollow-sphere impulse against a surface with normal n moving at velocity V.
 * e: normal restitution, mu: Coulomb friction limit, kt: tangential restitution (rubber "catapult").
 * Returns the approach speed, or 0 when separating.
 */
export function surfaceImpulse(b, n, V, { e, mu, kt = 0 }) {
  const r = BALL.r;
  const spinVel = cross(b.w, mul(n, -r));
  const u = v3(b.v.x + spinVel.x - V.x, b.v.y + spinVel.y - V.y, b.v.z + spinVel.z - V.z);
  const un = dot(u, n);
  if (un >= 0) return 0;
  const jn = -(1 + e) * un;
  const ut = mad(u, n, -un);
  const utl = len(ut);
  let jt = 0.4 * (1 + kt) * utl; // 0.4 m is the effective tangential mass of a hollow sphere
  if (jt > mu * jn) jt = mu * jn;
  const j = mad(mul(n, jn), ut, utl > 1e-9 ? -jt / utl : 0);
  b.v.x += j.x; b.v.y += j.y; b.v.z += j.z;
  const dw = mul(cross(n, j), -1.5 / r);
  b.w.x += dw.x; b.w.y += dw.y; b.w.z += dw.z;
  return -un;
}

/** Bounce-angle protection: keeps horizontal travel within 60 degrees of the table's long axis, preserving speed. */
export function limitAzimuth(v, max = MAX_AZIMUTH) {
  const h = Math.hypot(v.x, v.z);
  if (h < 0.6 || Math.abs(v.z) < 0.05) return false;
  if (Math.atan2(Math.abs(v.x), Math.abs(v.z)) <= max) return false;
  v.x = Math.sign(v.x) * h * Math.sin(max);
  v.z = Math.sign(v.z) * h * Math.cos(max);
  return true;
}

export function tableBounce(b) {
  const impact = surfaceImpulse(b, UP, ZERO, TABLE_SURFACE);
  limitAzimuth(b.v);
  return impact;
}
const UP = v3(0, 1, 0), ZERO = v3();

/** Spin vector for a ball travelling along horizontal unit direction d. side > 0 curves to the striker's left. */
export function spinVector(d, top, side) {
  // Sidespin is tilted toward the travel axis (corkscrew) so it also kicks sideways off the table.
  return v3(d.z * top - d.x * 0.57 * side, 0.82 * side, -d.x * top - d.z * 0.57 * side);
}

/** Decompose a spin vector into {top, side} relative to the current travel direction. */
export function spinComponents(v, w) {
  const h = Math.hypot(v.x, v.z) || 1;
  const d = v3(v.x / h, 0, v.z / h);
  return { top: w.x * d.z - w.z * d.x, side: 0.82 * w.y - 0.57 * dot(w, d), total: len(w) };
}

export function classifySpin(v, w) {
  const { top, side, total } = spinComponents(v, w);
  if (total < 45) return 'flat';
  const t = Math.abs(top), s = Math.abs(side);
  const vert = top > 0 ? 'top' : 'back';
  if (s > 45 && s > 0.35 * t && t > 0.35 * s && t > 45) return `${vert}${side > 0 ? 'Left' : 'Right'}`;
  if (s > t) return side > 0 ? 'left' : 'right';
  return t > 310 ? (top > 0 ? 'heavyTop' : 'heavyBack') : vert;
}
