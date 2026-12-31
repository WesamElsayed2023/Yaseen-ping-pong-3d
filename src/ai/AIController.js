/**
 * AI opponent. It only sees what a human could: the ball's flight after a reaction delay, with noisy
 * prediction and noisy spin reading. It never reads the player's input or planned shot.
 */
import { clamp } from '../core/math.js';
import { TABLE } from '../core/constants.js';
import { spinComponents } from '../physics/flight.js';
import { STYLES, DIFFICULTY } from './profiles.js';

export class AIController {
  constructor({ style = 'allround', difficulty = 'medium', rng }) {
    const d = DIFFICULTY[difficulty];
    this.style = STYLES[style]; this.styleId = style; this.d = d; this.rng = rng;
    this.serveQuality = d.serveQ;
    this.seen = null; this.think = 0; this.plan = null; this.goal = null; this.serveWait = 1;
    this.memory = { x: 0, n: 0, fhErr: 1, bhErr: 1 }; // learned about the opponent
  }
  attach(sim, i) {
    this.i = i;
    const a = sim.athletes[i];
    a.speed = this.d.move * this.style.move;
    sim.on('point', (e) => {
      // Strategic adaptation: remember which wing the opponent loses points on.
      if (e.winner === i && e.last && this.aimedWing) this.memory[this.aimedWing] += 0.35;
    });
    sim.on('serveReady', () => { this.plan = null; this.seen = null; this.serveWait = this.rng.range(0.9, 1.6); });
  }

  update(dt, sim, a) {
    const base = this.style.base * a.side;
    if (sim.phase === 'preServe' && sim.serverIdx === this.i) {
      if (sim.timer > this.serveWait) sim.toss(this.i, this.chooseServe());
      return;
    }
    const P = sim.path;
    if (sim.phase !== 'rally' || !P || P.side !== a.side) {
      this.plan = null; this.seen = null;
      this.goTo(a, this.recoverX(sim, a), base, 0.75);
      return;
    }
    if (this.seen !== P) {
      // A new flight (after a hit or bounce). Full reaction for a new shot, a short one to re-read a bounce.
      const fresh = !this.seen || this.shotId !== sim.ref.hits;
      this.seen = P;
      if (fresh) {
        this.shotId = sim.ref.hits; this.plan = null; this.goal = null;
        this.think = this.d.react * this.rng.range(0.85, 1.25) * (sim.lastShot?.hidden ? 1.3 : 1);
      } else this.think = Math.max(this.think, this.d.react * 0.25);
      this.noise = this.d.predict * (fresh ? 1 : 0.35);
    }
    if ((this.think -= dt) > 0) { this.goTo(a, a.pos.x, a.pos.z, 0); return; }
    if (!this.plan || this.plan.path !== P) this.decide(sim, a, P);
    const pl = this.plan;
    if (!pl) { this.goTo(a, 0, base, 0.6); return; }
    this.goTo(a, pl.x, pl.z, 1);
    if (!a.swing && a.cooldown <= 0 && sim.ref.stage !== 'idle' && !pl.swung) {
      const s = sim.intercept(this.i);
      if (s && s.t - sim.world.time < pl.lead) { pl.swung = true; this.hit(sim, a, s); }
    }
  }

  goTo(a, x, z, k) {
    const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz);
    const s = d < 0.03 ? 0 : Math.min(1, d * 7) * k;
    a.move = { x: (dx / (d || 1)) * s, z: (dz / (d || 1)) * s };
  }
  /** Recover to cover the likely return angle. */
  recoverX(sim, a) { return clamp(-a.hand * 0.12 + sim.athletes[1 - this.i].pos.x * -0.12, -0.5, 0.5); }

  decide(sim, a, P) {
    const s = sim.intercept(this.i, { freeX: true, minLead: 0.1, baseZ: a.side * (this.style.base - 0.42) });
    if (!s) { this.plan = null; return; }
    const g = () => this.rng.gauss() * this.noise;
    const x = s.p.x + g();
    // Forehand if there is time to step around, otherwise whichever wing is nearer.
    const fhX = x - a.hand * 0.5, bhX = x + a.hand * 0.22;
    const fh = Math.abs(fhX - a.pos.x) - this.style.fhBias < Math.abs(bhX - a.pos.x);
    const z = clamp((s.p.z + a.side * 0.42) * a.side + g(), TABLE.halfL + 0.25, 4) * a.side;
    this.plan = { path: P, x: fh ? fhX : bhX, z, lead: this.rng.range(0.16, 0.22) };
  }

  hit(sim, a, s) {
    const { d, style, rng } = this;
    if (rng.next() < d.mistake * style.mistake) { sim.whiff(a, { shot: 'drive' }); return; }
    const top = spinComponents(s.v, s.w).top, y = s.p.y, far = Math.abs(s.p.z);
    const opp = sim.athletes[1 - this.i];
    let options;
    if (y > 1.16 && far < 2.7) options = [['smash', 3 * style.attack], ['drive', 1], ['lob', 0]];
    else if (y < 0.84) options = top < -60 ? [['push', 3], ['loop', 1.3 * style.attack], ['chop', style.defend]] : [['drive', 1.2], ['chop', 2 * style.defend], ['loop', 1.2 * style.attack], ['defend', 1]];
    else if (top < -70) options = [['loop', 2.6 * style.attack], ['push', 2.2], ['chop', style.defend]];
    else options = [['drive', 2.2], ['loop', 1.8 * style.attack], ['counter', 1.1 * style.attack * d.skill], ['block', 1.4 * style.defend], ['chop', 1.5 * style.defend], ['push', 0.2]];
    if (far > 3) options.push(['lob', 1.2 * style.defend]);
    if (sim.energy[this.i] >= 1 && d.skill > 0.5) options.push(['special', 1.4]);
    const shot = rng.weighted(options);
    let spin = 'natural';
    if (rng.next() < style.spin * d.skill) spin = shot === 'push' || shot === 'chop' ? rng.pick(['backLeft', 'backRight', 'back']) : rng.pick(['topLeft', 'topRight', 'left', 'right', 'top']);

    // Placement: weak players hit back to the middle, strong ones to the open court or the learned weak wing.
    let aimX = rng.range(-0.45, 0.45);
    if (rng.next() < d.place) {
      const open = opp.pos.x > 0 ? -1 : 1;
      aimX = open * rng.range(0.55, 0.95);
      if (style.adapt && rng.next() < 0.5) aimX = (this.memory.fhErr > this.memory.bhErr ? 1 : -1) * opp.hand * rng.range(0.6, 0.95);
    }
    this.aimedWing = aimX * opp.hand > 0 ? 'fhErr' : 'bhErr';
    const res = sim.requestHit(this.i, {
      shot, spin, aimX, aimZ: clamp(rng.range(0.45, 0.85) + (d.place - 0.5) * 0.12, 0.3, 0.9),
      power: clamp(style.power * d.power + rng.range(-0.15, 0.15)),
      q: clamp(rng.range(d.qMin, 1)), errScale: d.err * style.err,
      misread: d.misread * (sim.lastShot?.hidden ? 1.8 : 1) * (sim.lastShot?.serve ? 1.2 : 1), assist: d.assist,
    });
    if (!res.ok) this.plan.swung = res.reason === 'miss';
  }

  chooseServe() {
    const { rng, style, d } = this;
    const fancy = rng.next() < d.skill * (0.35 + style.spin);
    const spin = fancy ? rng.weighted(style.serves) : rng.pick(['natural', 'natural', 'top', 'back']);
    const technique = fancy ? rng.weighted(style.techniques) : 'standard';
    return { spin, technique, intensity: clamp(0.35 + d.skill * 0.6 + rng.range(-0.1, 0.1)), power: rng.range(0.2, 0.4 + 0.5 * d.skill), aimX: rng.range(-0.85, 0.85) * (0.4 + 0.6 * d.skill), depth: rng.range(-0.3, 0.4), angle: rng.range(-12, 12), toss: rng.range(0.2, 0.45) };
  }
}
