/** Live ball world: fixed step, adaptive sub-steps and swept (continuous) collision tests. */
import { BALL, TABLE, FLOOR_SURFACE, RACKET_R } from '../core/constants.js';
import { v3, vlerp, dot, len, mad, sub, set, isFiniteV, clamp, copy } from '../core/math.js';
import { integrate, surfaceImpulse, tableBounce } from './flight.js';
import { racketCollide } from './racket.js';

const R = BALL.r, TOP = TABLE.y, NET_TOP = TABLE.y + TABLE.netH, ZERO = v3(), UP = v3(0, 1, 0);
const SIDE_SURFACE = { e: 0.5, mu: 0.2 };

export class World {
  /** onContact(type, info): 'table' | 'tableSide' | 'net' | 'racket' | 'floor' */
  constructor(onContact) {
    this.ball = { p: v3(0, 1, 0), v: v3(), w: v3() };
    this.rackets = [];
    this.onContact = onContact || (() => {});
    this.time = 0; this.frozen = false; this.netLock = 0;
  }

  place(p, v = ZERO, w = ZERO) {
    set(this.ball.p, p); set(this.ball.v, v); set(this.ball.w, w); this.netLock = 0;
  }

  step(dt) {
    this.time += dt;
    if (this.frozen) return;
    const b = this.ball;
    const speed = len(b.v);
    // Never travel more than half a radius per sub-step.
    const n = clamp(Math.ceil((speed * dt) / (R * 0.5)), 1, 16);
    const h = dt / n;
    this.netLock = Math.max(0, this.netLock - dt);
    for (let i = 0; i < n; i++) {
      const prev = copy(b.p);
      integrate(b, h);
      if (!isFiniteV(b.p) || !isFiniteV(b.v)) { this.place(v3(0, 1, 0)); this.onContact('floor', { impact: 0 }); return; }
      if (this.sweepRackets(prev, i / n, (i + 1) / n)) continue;
      this.collideNet(prev);
      this.collideTable(prev);
      if (b.p.y < R && b.v.y < 0) {
        b.p.y = R;
        const impact = surfaceImpulse(b, UP, ZERO, FLOOR_SURFACE);
        this.onContact('floor', { impact, p: copy(b.p) });
      }
    }
  }

  sweepRackets(prev, t0, t1) {
    const b = this.ball;
    for (const k of this.rackets) {
      if (!k.enabled) continue;
      const a0 = vlerp(k.p0, k.p1, t0), a1 = vlerp(k.p0, k.p1, t1);
      const s0 = dot(sub(prev, a0), k.n) - R, s1 = dot(sub(b.p, a1), k.n) - R;
      if (s0 < -R * 1.5 || s1 > 0 || s1 >= s0) continue;
      const t = s0 <= 0 ? 0 : s0 / (s0 - s1);
      const bp = vlerp(prev, b.p, t), kp = vlerp(a0, a1, t);
      const rel = sub(bp, kp);
      const off = len(mad(rel, k.n, -dot(rel, k.n)));
      if (off > RACKET_R + R * 0.5) continue;
      set(b.p, mad(bp, k.n, Math.max(0, R + 1e-4 - dot(rel, k.n)))); // position correction
      const vin = copy(b.v);
      const impact = racketCollide(b, k.n, k.v, k.props, off);
      if (!impact) continue;
      k.enabled = false; // one contact per swing
      this.onContact('racket', { owner: k.owner, impact, offset: off, p: copy(b.p), vin, v: copy(b.v), w: copy(b.w) });
      return true;
    }
    return false;
  }

  collideTable(prev) {
    const b = this.ball, y = TOP + R;
    if (prev.y >= y - 1e-6 && b.p.y < y && b.v.y < 0) {
      const t = (prev.y - y) / (prev.y - b.p.y || 1e-9);
      const x = prev.x + (b.p.x - prev.x) * t, z = prev.z + (b.p.z - prev.z) * t;
      if (Math.abs(x) <= TABLE.halfW && Math.abs(z) <= TABLE.halfL) {
        b.p.x = x; b.p.z = z; b.p.y = y + 1e-5;
        const impact = tableBounce(b);
        this.onContact('table', { impact, side: z >= 0 ? 1 : -1, p: v3(x, TOP, z), speed: len(b.v) });
        return;
      }
    }
    // Edges and sides: sphere against the slab's closest point.
    if (b.p.y > TOP + R || b.p.y < TOP - TABLE.thick - R) return;
    const c = v3(clamp(b.p.x, -TABLE.halfW, TABLE.halfW), clamp(b.p.y, TOP - TABLE.thick, TOP), clamp(b.p.z, -TABLE.halfL, TABLE.halfL));
    const d = sub(b.p, c), l = len(d);
    if (l >= R) return;
    let n;
    if (l < 1e-6) { b.p.y = TOP + R; n = UP; } // centre ended inside the slab: push out of the top
    else { n = v3(d.x / l, d.y / l, d.z / l); set(b.p, mad(c, n, R + 1e-5)); }
    const impact = surfaceImpulse(b, n, ZERO, SIDE_SURFACE);
    if (impact) this.onContact(n.y > 0.35 ? 'table' : 'tableSide', { impact, side: c.z >= 0 ? 1 : -1, p: copy(c), edge: true, speed: len(b.v) });
  }

  collideNet(prev) {
    const b = this.ball;
    if (Math.abs(b.p.x) > TABLE.netHalfW || b.p.y > NET_TOP + R || b.p.y < TOP) return;
    const s = prev.z >= 0 ? 1 : -1;
    const crossed = b.p.z * s < R;
    if (!crossed) return;
    if (b.p.y <= NET_TOP) {
      if (b.v.z * s >= 0 && Math.abs(b.p.z) >= R) return;
      // Net body: mesh absorbs nearly everything and always pushes the ball back out on the side it came from.
      const impact = Math.abs(b.v.z);
      b.p.z = s * (R + 1e-4);
      b.v.z = s * Math.max(0.15, impact * 0.08);
      b.v.x *= 0.35; b.v.y *= 0.4;
      b.w.x *= 0.25; b.w.y *= 0.25; b.w.z *= 0.25;
      if (!this.netLock) this.onContact('net', { impact, p: copy(b.p), cord: false });
      this.netLock = 0.05;
      return;
    }
    const dy = b.p.y - NET_TOP, dz = b.p.z, l = Math.hypot(dy, dz);
    if (l >= R) return;
    // Top cord: a soft deflection around the tape.
    const n = l > 1e-6 ? v3(0, dy / l, dz / l) : UP;
    b.p.y = NET_TOP + n.y * (R + 1e-4); b.p.z = n.z * (R + 1e-4);
    const impact = surfaceImpulse(b, n, ZERO, { e: 0.3, mu: 0.3 });
    if (Math.abs(b.v.z) < 0.25) b.v.z = (b.v.z >= 0 ? 1 : -1) * 0.25; // can never balance on the tape
    if (impact && !this.netLock) this.onContact('net', { impact, p: copy(b.p), cord: true });
    this.netLock = 0.05;
  }
}
