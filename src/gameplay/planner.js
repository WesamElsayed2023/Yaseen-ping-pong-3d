/** Turns player intent (stroke, spin, power, target) into a physical racket face + velocity. */
import { BALL, TABLE } from '../core/constants.js';
import { v3, mad, len, mul, clamp, norm, cross, dot, add } from '../core/math.js';
import { spinVector, spinComponents } from '../physics/flight.js';
import { faceFor, racketVelocityFor } from '../physics/racket.js';
import { solveRally, solveServe } from '../physics/solver.js';
import { SHOTS, SPINS, TECHNIQUES } from './shots.js';

const capSpeed = (V, max) => { const l = len(V); return l > max ? mul(V, max / l) : V; };

/** Chooses a sensible stroke when the player leaves the selection on "auto". */
export function autoShot(sample) {
  const { top } = spinComponents(sample.v, sample.w);
  const y = sample.p.y;
  if (y > 1.22 && Math.abs(sample.p.z) < 2.6) return 'smash';
  if (top < -70) return y < 0.9 ? 'push' : 'loop';
  if (Math.abs(sample.p.z) > 3) return y < 0.85 ? 'defend' : 'loop';
  return 'drive';
}

/** What the player effectively compensates for, given how forgiving the stroke is against each spin. */
function perceivedSpin(sample, comp, assist, misread, rng) {
  const s = spinComponents(sample.v, sample.w);
  const pick = s.top >= 0 ? comp.top : comp.back;
  const a = (c) => 1 - (1 - c) * (1 - assist);
  const wTop = Math.abs(s.top), wSide = Math.abs(s.side), sum = wTop + wSide || 1;
  const k = (a(pick) * wTop + a(comp.side) * wSide) / sum;
  return mul(sample.w, clamp(k + rng.gauss() * misread, -0.2, 1.4));
}

/**
 * o: {shot, spin, power 0..1, target {x,z} on the far side, q 0..1 timing quality, lead (signed timing error),
 *     sample {t,p,v,w}, rallyMul, assist, misread, errScale, rng}
 */
export function planStroke(ath, o) {
  const { sample, rng } = o;
  const def = SHOTS[o.shot], sp = SPINS[o.spin] || SPINS.natural;
  const dx = (sample.p.x - ath.pos.x) * ath.hand;
  const face = o.wing === 'fh' && dx > -0.25 ? 'fh' : o.wing === 'bh' && dx < 0.45 ? 'bh' : ath.faceFor(sample.p.x), props = ath.physics[face];
  const power = o.power ?? 0.4;
  const spinScale = props.spinMul * (0.8 + 0.4 * power);
  const top = (sp.top ?? def.top) * spinScale, side = (sp.side ?? def.side) * spinScale;
  let speed = def.speed * props.speedMul * (0.86 + 0.36 * power) * (o.rallyMul || 1);
  if (sp.top && Math.sign(sp.top) !== Math.sign(def.top || 1)) speed *= 0.85;

  // Placement error grows with long rallies (strain), poor timing, fast incoming balls, power, a stretched arm and low control.
  const reach = Math.abs(sample.p.x - ath.zone(face).x);
  const sigma = 0.06 * def.diff * props.errMul * (o.errScale ?? 1) * (o.strain ?? 1) * (1 + 2.2 * (1 - o.q) + 4 * (1 - o.q) ** 2)
    * (0.8 + 0.035 * len(sample.v)) * (1 + 0.35 * Math.max(0, power - 0.5)) * (1 + 0.9 * reach);
  const S = -ath.side;
  const tx = o.target.x + (o.lead || 0) * 0.55 * ath.hand * S * ath.side * (face === 'fh' ? 1 : -1) + rng.gauss() * sigma;
  const tz = o.target.z + S * rng.gauss() * sigma * 1.35;
  const target = v3(tx, 0, S * Math.max(0.12, Math.abs(tz)) * Math.sign(tz * S || 1));
  if (target.z * S < 0.1) target.z = S * 0.1;
  const clear = Math.max(0.004, def.clear + (1 - power) * 0.02 + rng.gauss() * sigma * 0.4);

  const h = Math.hypot(target.x - sample.p.x, target.z - sample.p.z) || 1;
  const d = v3((target.x - sample.p.x) / h, 0, (target.z - sample.p.z) / h);
  const want = spinVector(d, top, side);
  const seen = perceivedSpin(sample, def.comp, o.assist ?? 0, o.misread ?? 0, rng);
  let w = want, sol, f;
  for (let i = 0; i < 3; i++) {
    sol = solveRally(sample.p, w, target, speed, clear, def.arc || 0);
    f = faceFor(sample.v, seen, sol.v, want, props);
    w = f.wout;
  }
  const V = capSpeed(racketVelocityFor(sample.v, seen, sol.v, f.n, props), 19);
  let pc = mad(sample.p, f.n, -BALL.r);
  const off = (1 - o.q) * 0.075 * rng.next();
  if (off > 0.004) {
    const a = rng.next() * 6.283, t1 = norm(cross(f.n, v3(0, 1, 0))), t2 = cross(f.n, t1);
    pc = add(pc, add(mul(t1, Math.cos(a) * off), mul(t2, Math.sin(a) * off)));
  }
  return { tc: sample.t, pc, V, n: f.n, face, shot: o.shot, follow: 0.34, expected: sol, target };
}

const rotate = (v, k, a) => { // Rodrigues
  const c = Math.cos(a), s = Math.sin(a);
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
};

export function planServe(ath, cfg, sample, { q = 0.85, errScale = 1, rng }) {
  const tech = TECHNIQUES[cfg.technique], sp = SPINS[cfg.spin], face = 'fh', props = ath.physics.fh;
  const S = -ath.side;
  const risk = tech.risk || 1, sigma = 0.045 * props.errMul * errScale * risk * (1 + 1.6 * (1 - q));
  const depth = clamp(tech.depth + (cfg.depth || 0) * 0.22, 0.14, 0.96);
  const target = v3(clamp(cfg.aimX, -1, 1) * 0.6 + rng.gauss() * sigma, 0, S * Math.max(0.1, TABLE.halfL * depth + rng.gauss() * sigma * 1.2));
  const h = Math.hypot(target.x - sample.p.x, target.z - sample.p.z);
  const d = v3((target.x - sample.p.x) / h, 0, (target.z - sample.p.z) / h);
  const amount = (0.35 + 0.8 * cfg.intensity) * props.spinMul * (0.8 + 0.2 * q);
  const speed = tech.speed * (0.8 + 0.4 * cfg.power) * (0.9 + 0.1 * props.speedMul);
  const clear = Math.max(-0.03, tech.clear + rng.gauss() * 0.011 * risk * errScale * (1.5 - q));
  let sol, f, V;
  for (const k of [1, 0.7, 0.45, 0.2]) {
    const want = rotate(spinVector(d, (sp.top ?? 45) * amount * k, (sp.side ?? 0) * amount * k), d, ((cfg.angle || 0) * Math.PI) / 180);
    const tgt = k < 0.6 ? v3(target.x, 0, S * Math.max(0.6, Math.abs(target.z))) : target;
    let w = want;
    for (let i = 0; i < 2; i++) {
      const r = solveServe(sample.p, w, tgt, { speed: k < 0.6 ? Math.min(speed, 6) : speed, minClear: clear, side: ath.side, shortSecond: tech.second });
      if (!r) { sol = null; break; }
      sol = r;
      f = faceFor(sample.v, sample.w, sol.v, want, props); w = f.wout;
    }
    if (sol) break;
  }
  if (!sol) { // Extremely unusual set-up: play a safe flat serve instead.
    sol = solveServe(sample.p, v3(), v3(target.x * 0.5, 0, S * 0.85), { speed: 5.5, minClear: 0.05, side: ath.side }) || { v: v3(0, -1, S * 5) };
    f = faceFor(sample.v, sample.w, sol.v, v3(), props);
  }
  V = capSpeed(racketVelocityFor(sample.v, sample.w, sol.v, f.n, props), 19);
  return { tc: sample.t, pc: mad(sample.p, f.n, -BALL.r), V, n: f.n, face, shot: 'serve', anim: 'serve', follow: 0.3, expected: sol, target };
}
