/** Trajectory prediction using the same integrator and bounce model as the live world. */
import { BALL, STEP, TABLE } from '../core/constants.js';
import { copy } from '../core/math.js';
import { integrate, tableBounce } from './flight.js';

const Y = TABLE.y + BALL.r;
const over = (p) => Math.abs(p.x) <= TABLE.halfW && Math.abs(p.z) <= TABLE.halfL;

/**
 * Samples the future flight. Each sample: {t, p, v, w, bounces}, bounces = table bounces so far.
 * Stops at the floor or after maxBounces.
 */
export function predictPath(ball, { maxT = 2.5, maxBounces = 2, dt = STEP } = {}) {
  const b = { p: copy(ball.p), v: copy(ball.v), w: copy(ball.w) };
  const samples = [], bounces = [];
  let t = 0;
  while (t < maxT) {
    const py = b.p.y, pz = b.p.z;
    integrate(b, dt); t += dt;
    if (pz * b.p.z < 0 && b.p.y < TABLE.y + TABLE.netH && b.p.y > TABLE.y && Math.abs(b.p.x) < TABLE.netHalfW) return { samples, bounces, net: true };
    if (py >= Y && b.p.y < Y && over(b.p)) {
      b.p.y = Y; tableBounce(b);
      bounces.push({ t, p: copy(b.p), side: b.p.z >= 0 ? 1 : -1 });
      if (bounces.length >= maxBounces) break;
    }
    if (b.p.y < BALL.r) break;
    samples.push({ t, p: copy(b.p), v: copy(b.v), w: copy(b.w), bounces: bounces.length });
  }
  return { samples, bounces, net: false };
}
