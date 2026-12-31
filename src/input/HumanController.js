/** Applies player input to the simulation, with optional movement / swing assistance. */
import { clamp } from '../core/math.js';
import { ASSIST, TIMING } from '../data/settings.js';
import { spinComponents } from '../physics/flight.js';

export class HumanController {
  constructor(input, settings) { this.input = input; this.s = settings; this.aim = { x: 0, z: null }; this.shot = 'auto'; this.spin = 'natural'; this.queue = null; this.seenT = 0; this.serveQuality = 0.8; }
  hit(cmd) { this.queue = cmd; }
  update(dt, sim, a) {
    const as = ASSIST[this.s.assist], m = this.input.move, P = sim.path, mine = P && P.side === a.side && sim.phase === 'rally';
    let ax = 0, az = 0;
    if (as.move) {
      let tx = 0, tz = a.side * 2.1;
      if (mine) {
        this.seenT += dt;
        if (this.target?.path !== P) { const s = sim.intercept(0, { freeX: true, minLead: 0.06, baseZ: a.side * 1.75 }); this.target = s ? { path: P, x: this.stand(a, s.p.x), z: s.p.z + a.side * 0.42 } : { path: P, x: a.pos.x, z: a.pos.z }; }
        if (this.seenT > 0.1) { tx = this.target.x; tz = this.target.z; } else { tx = a.pos.x; tz = a.pos.z; }
      } else { this.seenT = 0; this.target = null; }
      const k = as.move * (mine ? 1 : 0.55), manual = Math.min(1, Math.hypot(m.x, m.z)), f = k * (1 - 0.75 * manual);
      ax = clamp((tx - a.pos.x) * 6, -1, 1) * f; az = clamp((tz - a.pos.z) * 6, -1, 1) * f;
    }
    a.move = { x: clamp(m.x + ax, -1, 1), z: clamp(m.z + az, -1, 1) };
    const w = TIMING[this.s.timing] || 1;
    if (this.queue) { const c = this.queue; this.queue = null; this.swing(sim, a, c, w, as); }
    else if (as.auto && mine && !a.swing && a.cooldown <= 0) { const s = sim.intercept(0); if (s && s.t - sim.world.time < 0.15) this.swing(sim, a, { power: 0.45, q: 0.8 }, w, as); }
  }
  stand(a, x) { const fh = x - a.hand * 0.5, bh = x + a.hand * 0.22; return Math.abs(fh - a.pos.x) - 0.1 < Math.abs(bh - a.pos.x) ? fh : bh; }

  swing(sim, a, c, w, as) {
    if (sim.phase !== 'rally' || !sim.path || sim.path.side !== a.side) return;
    const near = sim.intercept(0), any = near || sim.intercept(0, { freeX: true });
    if (!any) return sim.whiff(a, { shot: 'drive' });
    const lead = any.t - sim.world.time;
    if (as.move && lead > (near ? 0.62 * w : 0.3)) { this.onEarly?.(); return; } // friendly: a hopelessly early press does not waste the swing
    let shot = c.shot || this.shot; const s = any, top = spinComponents(s.v, s.w).top;
    if (shot === 'defensive') shot = Math.abs(s.p.z) > 2.5 || top < -60 ? 'defend' : 'block';
    if (shot === 'backspin') shot = top < 40 || s.p.y < 0.88 ? 'push' : 'chop';
    const aimX = c.aimX ?? this.aim.x;
    const r = sim.requestHit(0, { shot, spin: c.spin || this.spin, power: c.power, aimX, aimZ: this.aim.z, q: c.q, wing: c.wing, window: w, assist: this.s.spinAssist, misread: 0.02 });
    if (r.ok) this.onSwing?.(r, c);
  }
}
