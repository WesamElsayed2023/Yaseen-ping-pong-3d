/** A player on the floor: movement, swing timing and the kinematic racket. No rendering. */
import { v3, copy, set, vlerp, mad, add, len, norm, clamp, smooth } from '../core/math.js';
import { RacketBody } from '../physics/racket.js';
import { TABLE } from '../core/constants.js';

const STRIKE = 0.045; // seconds of straight-line racket motion either side of contact

export class Athlete {
  constructor(index, side, cfg) {
    this.index = index; this.side = side; this.cfg = cfg;
    this.hand = (cfg.leftHanded ? -1 : 1) * side; // world x direction of the racket arm
    this.physics = cfg.physics; // {fh, bh}
    this.speed = cfg.speed ?? 3.4;
    this.pos = v3(0, 0, side * 2.05); this.vel = v3();
    this.move = { x: 0, z: 0 };
    this.racket = { p: v3(), n: v3(0, 0, -side) };
    this.body = new RacketBody(index);
    this.swing = null; this.cooldown = 0; this.face = 'fh'; this.anim = 'idle';
    this.dash = 0; this.dashCd = 0;
    set(this.racket.p, this.readyPos());
  }
  readyPos() { return v3(this.pos.x + this.hand * 0.3, 1.0, this.pos.z - this.side * 0.38); }
  handPos() { return v3(this.pos.x - this.hand * 0.2, 1.02, this.pos.z - this.side * 0.42); }

  get stretch() { return 1.02; }
  /** World point where this player likes to meet the ball. */
  zone(face) { return v3(this.pos.x + this.hand * (face === 'fh' ? 0.5 : -0.22), 1.02, this.pos.z - this.side * 0.42); }
  faceFor(x) { return (x - this.pos.x) * this.hand > 0.08 ? 'fh' : 'bh'; }

  canReach(p) {
    const dx = (p.x - this.pos.x) * this.hand, dz = (this.pos.z - p.z) * this.side;
    return dx < this.stretch && dx > -0.85 && dz > -0.55 && dz < 1.15 && p.y > 0.3 && p.y < 2.35;
  }

  /** plan: {tc, pc (blade centre), V, n, face, shot} in world-clock seconds. */
  startSwing(now, plan) {
    this.swing = { ...plan, t0: now, from: copy(this.racket.p), n0: copy(this.racket.n), armed: !plan.whiff, done: false };
    this.face = plan.face;
    this.body.props = this.physics[plan.face];
    this.anim = plan.anim || plan.shot;
  }
  cancelSwing() { this.swing = null; this.body.enabled = false; this.anim = 'idle'; }

  update(dt, now) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.dashCd = Math.max(0, this.dashCd - dt); this.dash = Math.max(0, this.dash - dt);
    this.updateMovement(dt);
    const r = this.racket, prev = copy(r.p);
    if (this.swing) this.updateSwing(dt, now);
    else {
      const k = 1 - Math.exp(-dt * 11);
      set(r.p, vlerp(r.p, this.readyPos(), k));
      set(r.n, norm(vlerp(r.n, norm(v3(-this.hand * 0.35, 0.05, -this.side)), k)));
    }
    set(this.body.p0, prev); set(this.body.p1, r.p); set(this.body.n, r.n);
  }

  updateMovement(dt) {
    const m = Math.hypot(this.move.x, this.move.z), k = m > 1 ? 1 / m : 1;
    const sp = this.speed * (this.dash > 0 ? 1.9 : 1);
    const tx = this.move.x * k * sp, tz = this.move.z * k * sp;
    const a = 1 - Math.exp(-dt * (m > 0.05 ? 13 : 16));
    this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
    this.pos.x = clamp(this.pos.x + this.vel.x * dt, -2.3, 2.3);
    const d = clamp((this.pos.z + this.vel.z * dt) * this.side, TABLE.halfL + 0.2, 4.2);
    this.pos.z = d * this.side;
  }
  tryDash() { if (this.dashCd > 0) return false; this.dash = 0.16; this.dashCd = 0.9; return true; }

  updateSwing(dt, now) {
    const s = this.swing, r = this.racket, tau = now - s.tc;
    const tPre = Math.min(STRIKE, Math.max(0.004, (s.tc - s.t0) * 0.5));
    if (tau < -tPre) {
      // Wind-up: curve back behind the contact point, then accelerate into the line of the strike.
      const span = s.tc - tPre - s.t0, u = clamp((now - s.t0) / Math.max(span, 1e-3));
      const end = mad(s.pc, s.V, -tPre);
      const back = mad(end, s.V, -Math.min(0.11, span * 0.45));
      const e = u * u * (3 - 2 * u);
      const a = vlerp(s.from, back, e), b = vlerp(back, end, e);
      set(r.p, vlerp(a, b, e)); set(r.n, norm(vlerp(s.n0, s.n, smooth(u * 1.3))));
      this.body.enabled = false;
    } else if (tau <= STRIKE) {
      set(r.p, mad(s.pc, s.V, tau)); set(r.n, s.n);
      set(this.body.v, s.V);
      if (s.armed && !s.done) { this.body.enabled = true; s.done = true; }
    } else {
      this.body.enabled = false;
      const u = clamp((tau - STRIKE) / s.follow);
      const vl = len(s.V) || 1, reach = Math.min(0.34, vl * 0.06);
      const end = mad(s.pc, s.V, STRIKE);
      const ft = add(mad(end, s.V, reach / vl), v3(-this.hand * (s.face === 'fh' ? 0.14 : -0.14), 0.05, 0));
      const out = 1 - (1 - Math.min(1, u * 2)) ** 2;
      set(r.p, vlerp(vlerp(end, ft, out), this.readyPos(), smooth(u * 1.7 - 0.7)));
      if (u >= 1) { this.swing = null; this.anim = 'idle'; }
    }
  }
}
