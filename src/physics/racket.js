/** Racket-ball contact: forward collision model and its closed-form inverse used to plan swings. */
import { BALL, RACKET_R } from '../core/constants.js';
import { v3, add, cross, dot, len, mad, mul, norm, sub, clamp } from '../core/math.js';
import { surfaceImpulse, limitAzimuth } from './flight.js';

/** Apply the real collision. `offset` is distance from the blade centre (metres). */
export function racketCollide(b, n, V, props, offset = 0) {
  // Off-centre hits lose energy; stable blades have a larger sweet spot.
  const edge = clamp((offset - props.sweet) / (RACKET_R - props.sweet));
  const impact = surfaceImpulse(b, n, V, { e: props.e * (1 - 0.35 * edge), mu: props.mu, kt: props.kt });
  limitAzimuth(b.v);
  return impact;
}

/**
 * Face normal needed to turn vin into vout while changing spin from win towards wout.
 * Spin change is only possible perpendicular to the impulse and is capped by rubber friction.
 */
export function faceFor(vin, win, vout, wout, props) {
  const j = sub(vout, vin);
  const jl = len(j) || 1e-6;
  const d = mul(j, 1 / jl);
  let a = mul(sub(wout, win), BALL.r / 1.5);
  a = mad(a, d, -dot(a, d));
  const al = len(a);
  if (al < 1e-6) return { n: d, wout: win };
  const maxSin = Math.sin(Math.atan(props.mu * 0.92));
  const s = Math.min(al / jl, maxSin, 0.85);
  const sdir = cross(d, mul(a, -1 / al));
  const n = norm(add(mul(d, Math.sqrt(1 - s * s)), mul(sdir, s)));
  return { n, wout: add(win, mul(cross(n, j), -1.5 / BALL.r)) };
}

/** Racket velocity which, with face n, produces vout from vin/win. */
export function racketVelocityFor(vin, win, vout, n, props) {
  const Vn = (dot(vout, n) + props.e * dot(vin, n)) / (1 + props.e);
  const j = sub(vout, vin);
  const jt = mad(j, n, -dot(j, n));
  const c = add(vin, cross(win, mul(n, -BALL.r)));
  const ct = mad(c, n, -dot(c, n));
  return add(mul(n, Vn), mad(ct, jt, 1 / (0.4 * (1 + props.kt))));
}

/** A kinematic racket swept by the world. p0 -> p1 is its motion across one fixed step. */
export class RacketBody {
  constructor(owner) {
    this.owner = owner; this.enabled = false;
    this.p0 = v3(); this.p1 = v3(); this.v = v3(); this.n = v3(0, 0, -1); this.props = null;
  }
}
