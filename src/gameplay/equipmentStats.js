/** Combines wood + rubber ratings (0-100) into final stats and the physical constants used by the collision model. */
import { clamp } from '../core/math.js';

const NEUTRAL_WOOD = { speed: 50, control: 65, stability: 55, weight: 85 };
const NEUTRAL_RUBBER = { speed: 50, spin: 50, control: 65, grip: 60, hardness: 45, kind: 'inverted' };

export function combine(wood = NEUTRAL_WOOD, rubber = NEUTRAL_RUBBER) {
  // Hard rubber on a slow blade cannot be compressed: a mismatch costs a little control.
  const mismatch = Math.max(0, rubber.hardness - 45 - wood.speed * 0.25) * 0.25;
  const speed = wood.speed * 0.52 + rubber.speed * 0.48;
  const spin = rubber.spin * 0.62 + rubber.grip * 0.26 + (100 - Math.abs(wood.speed - 70)) * 0.12;
  const control = wood.control * 0.45 + rubber.control * 0.55 - mismatch - Math.max(0, wood.weight - 90) * 0.4;
  const stability = wood.stability * 0.75 + clamp((wood.weight - 70) / 30) * 25;
  const r = (x) => Math.round(clamp(x, 1, 100));
  return { speed: r(speed), spin: r(spin), control: r(control), stability: r(stability), weight: wood.weight, kind: rubber.kind, grip: rubber.grip };
}

/** Physical + gameplay multipliers derived from the final stats. */
export function toPhysics(s) {
  const f = (x) => x / 100;
  const passive = s.kind === 'anti' ? 0.05 : s.kind === 'long' ? 0.12 : s.kind === 'short' ? 0.45 : 1;
  return {
    e: 0.6 + 0.26 * f(s.speed),                    // blade + sponge restitution
    mu: (0.12 + 1.05 * f(s.grip)) * (0.25 + 0.75 * passive), // friction limit
    kt: 0.05 + 0.5 * f(s.spin) * passive,          // tangential catapult
    sweet: 0.028 + 0.035 * f(s.stability),         // sweet-spot radius (m)
    speedMul: 0.86 + 0.28 * f(s.speed),
    spinMul: 0.55 + 0.75 * f(s.spin),
    errMul: 1.45 - 0.9 * f(s.control),
    swingMul: 1.08 - (s.weight - 70) * 0.004,      // lighter bats recover quicker
  };
}

export const racketStats = (wood, fh, bh) => {
  const F = combine(wood, fh), B = combine(wood, bh);
  const avg = {};
  for (const k of ['speed', 'spin', 'control', 'stability']) avg[k] = Math.round((F[k] + B[k]) / 2);
  return { fh: F, bh: B, avg, physics: { fh: toPhysics(F), bh: toPhysics(B) } };
};
