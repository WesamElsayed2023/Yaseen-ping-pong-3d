/** Eight training drills: a ball machine or serving, with targets, scoring and star ratings. */
import { v3 } from '../core/math.js';
import { spinVector } from '../physics/flight.js';
import { solveRally } from '../physics/solver.js';

const D = v3(0, 0, 1), BALLS = 10;
const feed = (r, { x = 0.3, z = 0.95, speed = 5.2, top = 60, side = 0, clear = 0.16 }) => ({ from: v3(r.range(-0.25, 0.25), 1.05, -1.75), target: v3(r.range(-x, x), 0, z + r.range(-0.1, 0.1)), speed, w: spinVector(D, top, side), clear });
const T = (x, z, r = 0.24) => ({ x, z, r });
export const DRILLS = [
  { id: 'serve', name: 'Serving', icon: '🎯', desc: 'Land legal serves on the target.', serve: true, targets: [T(-0.42, -1.05), T(0.42, -1.05), T(0, -0.45)], tip: 'Aim, choose a spin, then press serve twice: toss and strike.' },
  { id: 'topspin', name: 'Topspin', icon: '🔥', desc: 'Loop balls with heavy forward spin.', feed: (r) => feed(r, { top: -70, speed: 4.4 }), targets: [T(-0.35, -1, 0.3), T(0.35, -1, 0.3)], ok: (s) => s.spin.top > 150, need: 'needs topspin', tip: 'Use Loop, or swipe up.' },
  { id: 'backspin', name: 'Backspin', icon: '🧊', desc: 'Push and chop with backspin.', feed: (r) => feed(r, { top: 50, speed: 4.8 }), targets: [T(0, -0.75, 0.34)], ok: (s) => s.spin.top < -90, need: 'needs backspin', tip: 'Use Push or Chop, or swipe down.' },
  { id: 'sidespin', name: 'Sidespin', icon: '🌀', desc: 'Bend the ball with side rotation.', feed: (r) => feed(r, {}), targets: [T(-0.45, -0.9, 0.28), T(0.45, -0.9, 0.28)], ok: (s) => Math.abs(s.spin.side) > 90, need: 'needs sidespin', tip: 'Press E for a side spin, or swipe left / right.' },
  { id: 'smash', name: 'Smashes', icon: '💥', desc: 'Punish high balls at full power.', feed: (r) => feed(r, { top: 20, speed: 3.6, clear: 0.75, z: 0.85 }), targets: [T(-0.4, -1.05, 0.32), T(0.4, -1.05, 0.32)], ok: (s) => s.speed > 10.5, need: 'needs more speed', tip: 'Use Smash and hold power.' },
  { id: 'defense', name: 'Defensive returns', icon: '🛡️', desc: 'Survive fast attacking balls.', feed: (r) => feed(r, { speed: 8.6, top: 170, x: 0.5, clear: 0.07 }), targets: [T(0, -0.9, 0.5)], tip: 'Use Block or Defensive.' },
  { id: 'placement', name: 'Ball placement', icon: '📍', desc: 'Hit small targets in the corners.', feed: (r) => feed(r, { x: 0.35 }), targets: [T(-0.56, -1.14, 0.17), T(0.56, -1.14, 0.17), T(-0.5, -0.5, 0.17), T(0.5, -0.5, 0.17)], tip: 'Steer with your aim. Well-timed shots are more accurate.' },
  { id: 'timing', name: 'Shot timing', icon: '⏱️', desc: 'Swing when the ring closes on the ball.', feed: (r) => feed(r, { speed: r.range(4.4, 7), x: 0.4 }), targets: [T(0, -0.95, 0.6)], timing: true, tip: 'Press just as the ring reaches the ball.' },
];
export const starsFor = (s) => (s >= 750 ? 3 : s >= 520 ? 2 : s >= 280 ? 1 : 0);

export class PracticeSession {
  constructor(drill, sim, onUpdate, onEnd) {
    Object.assign(this, { drill, sim, onUpdate, onEnd, n: 0, score: 0, best: 0, target: null, balls: BALLS });
    sim.on('landed', (e) => { if (e.player === 0) this.judge(e); });
    sim.on('practiceNext', () => this.next()); sim.on('point', () => { if (!this.judged) this.report(0, 'Missed'); });
    // A served let is replayed by the simulation without using up a ball.
    sim.on('let', () => { this.replay = true; });
  }
  next() {
    if (this.replay) { this.replay = false; this.launch(); return; }
    if (this.n >= BALLS) { this.sim.phase = 'over'; this.onEnd({ score: this.score, stars: starsFor(this.score), drill: this.drill }); return; }
    this.n++; this.target = this.sim.rng.pick(this.drill.targets); this.launch();
  }
  launch() {
    this.judged = false; this.onUpdate({ n: this.n, score: this.score, target: this.target });
    if (this.drill.serve) this.sim.prepareServe(0); else this.sim.feed(this.drill.feed(this.sim.rng), solveRally);
  }
  judge({ p, shot }) {
    if (this.judged || !shot) return; const t = this.target, d = Math.hypot(p.x - t.x, p.z - t.z), close = Math.max(0, 1 - Math.max(0, d - t.r) / 0.75), good = !this.drill.ok || this.drill.ok(shot);
    const q = shot.q ?? 0.8; let s = this.drill.timing ? 30 + 70 * q * q : 25 + 55 * close + 20 * q; if (!good) s *= 0.35;
    s = Math.round(s); this.report(s, !good ? `Good, but ${this.drill.need}` : d <= t.r ? 'Bullseye!' : close > 0.6 ? 'Close!' : 'On the table');
  }
  report(s, text) { this.judged = true; this.score += s; this.onUpdate({ n: this.n, score: this.score, target: this.target, gained: s, text }); }
}
