/**
 * Complete deterministic match simulation with no rendering, DOM or audio dependencies.
 * Player 0 = human end (+z), player 1 = opponent end (-z).
 */
import { STEP, TABLE, RALLY, G } from '../core/constants.js';
import { v3, copy, clamp, len, RNG } from '../core/math.js';
import { Emitter } from '../core/Emitter.js';
import { World } from '../physics/World.js';
import { predictPath } from '../physics/predict.js';
import { classifySpin, spinComponents } from '../physics/flight.js';
import { Athlete } from './Athlete.js';
import { Referee } from './Referee.js';
import { Score } from './Score.js';
import { SHOTS, TECHNIQUES, defaultServe } from './shots.js';
import { planStroke, planServe, autoShot } from './planner.js';

const newStats = () => ({ points: 0, serves: 0, serviceErrors: 0, aces: 0, returns: 0, returnErrors: 0, smashPoints: 0, winners: 0, spinShots: 0, topspin: 0, backspin: 0, sidespin: 0, longestRally: 0, topSpeed: 0, perfect: 0, hits: 0 });
const SERVE_HEIGHT = TABLE.y + 0.2;

export class MatchSim extends Emitter {
  constructor({ players, bestOf = 3, firstServer = 0, seed, score = null, practice = null, rallyMax = RALLY.max }) {
    super();
    this.rng = new RNG(seed);
    this.players = players; this.practice = practice; this.rallyMax = rallyMax;
    this.athletes = [new Athlete(0, 1, players[0]), new Athlete(1, -1, players[1])];
    this.world = new World((t, i) => this.onContact(t, i));
    this.world.rackets = this.athletes.map((a) => a.body);
    this.score = new Score({ bestOf, firstServer, state: score });
    this.ref = new Referee();
    this.stats = [newStats(), newStats()];
    this.controllers = [null, null];
    this.energy = [0.5, 0.5]; // special-shot meter
    this.serveCfg = [defaultServe(), defaultServe()];
    this.time = 0; this.timer = 0; this.lastContact = 0; this.lastShot = null;
    this.path = null; this.phase = 'idle'; this.serverIdx = 0;
  }
  get ball() { return this.world.ball; }
  get rallyMul() { return Math.min(this.rallyMax, 1 + RALLY.perHit * Math.max(0, this.ref.hits - 1)); }

  start() { this.prepareServe(this.score.server); }

  prepareServe(i) {
    this.serverIdx = i; this.phase = 'preServe'; this.timer = 0;
    this.ref.idle(); this.path = null; this.lastShot = null; this.struck = false;
    const s = this.athletes[i], r = this.athletes[1 - i];
    for (const a of this.athletes) a.cancelSwing();
    s.home = v3(-s.hand * 0.3, 0, s.side * 1.98); r.home = v3(0, 0, r.side * 2.1);
    this.world.frozen = true;
    this.world.place(s.handPos());
    this.emit('serveReady', { server: i });
  }

  /** Steps exactly one fixed tick. */
  step(dt = STEP) {
    this.time += dt; this.timer += dt;
    const next = this.world.time + dt;
    for (let i = 0; i < 2; i++) this.controllers[i]?.update(dt, this, this.athletes[i]);
    if (this.phase === 'preServe') {
      const s = this.athletes[this.serverIdx], h = s.home;
      // The server is guided to a legal serving position behind the end line.
      s.move = { x: clamp((h.x - s.pos.x) * 5, -1, 1), z: clamp((h.z - s.pos.z) * 5, -1, 1) };
      this.world.place(s.handPos());
    } else if (this.phase === 'toss') {
      this.athletes[this.serverIdx].move = { x: 0, z: 0 };
      this.updateToss();
    }
    for (const a of this.athletes) a.update(dt, next);
    this.world.step(dt);
    if (this.phase === 'rally' && this.time - this.lastContact > 3.5) this.verdict(this.ref.out() || { winner: -this.ref.hitter, reason: 'Out' });
    if (this.phase === 'pointPause' && this.timer > this.pause) this.afterPause();
    if (len(this.ball.p) > 14) this.world.frozen = true;
  }

  // ---- serving -------------------------------------------------------------
  canServe(i) { return this.phase === 'preServe' && this.serverIdx === i && this.timer > 0.35; }
  toss(i, cfg) {
    if (!this.canServe(i)) return false;
    const c = (this.serveCfg[i] = { ...defaultServe(), ...cfg });
    const h = Math.max(0.17, c.toss); // the rules require a toss of at least 16 cm
    this.phase = 'toss'; this.timer = 0; this.struck = false;
    this.world.frozen = false;
    this.world.place(this.athletes[i].handPos(), v3(0, Math.sqrt(2 * G * h) * 1.01, 0));
    const path = predictPath(this.ball, { maxT: 1.5, maxBounces: 1 });
    const s = path.samples.find((q) => q.v.y < 0 && q.p.y <= SERVE_HEIGHT);
    this.tossPath = path.samples; this.tossStart = this.world.time; this.tossIdeal = s.t;
    this.emit('toss', { server: i, ideal: s.t });
    return true;
  }
  /** 0..1 progress of the toss toward the ideal strike moment (for the timing UI). */
  get tossProgress() { return this.phase === 'toss' ? (this.world.time - this.tossStart) / this.tossIdeal : 0; }

  strikeServe(i) {
    if (this.phase !== 'toss' || this.serverIdx !== i || this.struck) return false;
    const t = this.world.time - this.tossStart + 0.085;
    const s = this.tossPath.find((q) => q.t >= t);
    if (!s || s.v.y > -0.2 || s.p.y < TABLE.y + 0.05) return false; // must be struck while falling
    this.launchServe(s, clamp(1 - Math.max(0, Math.abs(t - this.tossIdeal) - 0.015) / 0.13));
    return true;
  }
  updateToss() {
    if (this.struck) return;
    const t = this.world.time - this.tossStart;
    const auto = this.controllers[this.serverIdx]?.serveQuality ?? 0.8;
    if (t >= this.tossIdeal - 0.08) this.launchServe(this.tossPath.find((q) => q.t >= this.tossIdeal), auto);
  }
  launchServe(sample, q) {
    const i = this.serverIdx, a = this.athletes[i];
    this.struck = true; this.serveQ = q;
    const s = { ...sample, t: sample.t + this.tossStart };
    a.startSwing(this.world.time, planServe(a, this.serveCfg[i], s, { q, errScale: this.players[i].serveErr ?? 1, rng: this.rng }));
    this.pending = { q, shot: 'serve', spin: this.serveCfg[i].spin };
    this.emit('swing', { player: i, shot: 'serve', q });
  }

  // ---- rally ---------------------------------------------------------------
  refreshPath() {
    const need = { serveOwn: 2, serveFar: 1, toFar: 1, live: 0 }[this.ref.stage];
    if (need === undefined) { this.path = null; return; }
    const p = predictPath(this.ball, { maxBounces: need + 1 });
    p.need = need; p.t0 = this.world.time;
    for (const s of p.samples) s.t += p.t0;
    for (const b of p.bounces) b.t += p.t0;
    p.side = -this.ref.hitter; // who has to play it
    p.legal = need === 0 || (p.bounces.length >= need && p.bounces[need - 1].side === p.side);
    this.path = p;
  }

  /** Best future contact sample for player i. freeX: choose by height/depth only (used for positioning). */
  intercept(i, { minLead = 0.05, freeX = false, baseZ = null } = {}) {
    const a = this.athletes[i], P = this.path;
    if (!P || !P.legal || P.side !== a.side) return null;
    const now = this.world.time, z0 = baseZ ?? (a.pos.z - a.side * 0.42);
    let best = null, bc = Infinity;
    for (const s of P.samples) {
      if (s.bounces !== P.need || s.t < now + minLead) continue;
      if (!freeX && !a.canReach(s.p)) continue;
      const y = s.p.y;
      let c = Math.abs(s.p.z - z0) * 0.9 + (y < 0.92 ? (0.92 - y) * 2.2 : y > 1.25 ? (y - 1.25) * 1.6 : 0);
      if (!freeX) c += Math.abs(s.p.x - a.zone(a.faceFor(s.p.x)).x) * 0.25;
      if (c < bc) { bc = c; best = s; }
    }
    return best;
  }

  /**
   * intent: {shot, spin, power, aimX -1..1, aimZ 0..1|null, q?, misread?, errScale?, assist?}
   * Returns {ok, q, reason}. Timing quality is derived from how close the press was to the ideal lead.
   */
  requestHit(i, intent) {
    const a = this.athletes[i], now = this.world.time;
    if (this.phase !== 'rally' || a.swing || a.cooldown > 0) return { ok: false, reason: 'busy' };
    let s = this.intercept(i), q = intent.q, lead = 0;
    if (s && q === undefined) {
      const w = intent.window ?? 1, L = s.t - now, early = L - 0.24 * w;
      if (L > 0.62 * w) s = null;
      else if (early > 0) { q = clamp(1 - early / (0.42 * w), 0.1, 1); lead = Math.min(0.5, early * 1.3); }
      else {
        const lateBy = this.lateness(a, s);
        q = clamp(1 - lateBy * 1.5, 0.1, 1); lead = -Math.min(0.5, lateBy * 0.6);
      }
    }
    if (!s) { this.whiff(a, intent); return { ok: false, reason: 'miss' }; }
    let shot = intent.shot || 'auto';
    if (shot === 'auto') shot = autoShot(s);
    if (shot === 'special') { if (this.energy[i] < 1) shot = 'loop'; else this.energy[i] = 0; }
    const def = SHOTS[shot];
    const depth = intent.aimZ == null ? def.depth : clamp(intent.aimZ);
    const target = { x: clamp(intent.aimX, -1, 1) * 0.6, z: -a.side * TABLE.halfL * (0.22 + 0.68 * depth) };
    if (intent.targetZ) target.z = intent.targetZ;
    const plan = planStroke(a, { ...intent, shot, target, q, lead, sample: s, rallyMul: this.rallyMul, strain: 1 + Math.min(1.6, 0.05 * Math.max(0, this.ref.hits - 8)), rng: this.rng });
    a.startSwing(now, plan);
    this.pending = { q, shot, spin: intent.spin || 'natural', power: intent.power, lead };
    this.emit('swing', { player: i, shot, q, lead });
    return { ok: true, q, shot, plan };
  }
  /** Metres the ball has already travelled past the comfortable strike zone. */
  lateness(a, s) { return Math.max(0, (s.p.z - (a.pos.z - a.side * 0.42)) * a.side - 0.12); }

  whiff(a, intent) {
    const z = a.zone('fh'), S = -a.side;
    a.startSwing(this.world.time, { tc: this.world.time + 0.14, pc: z, V: v3(0, 2, S * 5), n: v3(0, 0, S), face: 'fh', shot: intent.shot === 'auto' ? 'drive' : intent.shot, follow: 0.22, whiff: true });
    a.cooldown = 0.45;
    this.emit('whiff', { player: a.index });
  }

  // ---- contacts --------------------------------------------------------------
  onContact(type, info) {
    this.lastContact = this.time;
    if (type === 'racket') return this.onRacket(info);
    if (type === 'floor') { this.emit('floor', info); return this.phase === 'rally' ? this.verdict(this.ref.out()) : this.missedToss(); }
    if (type === 'net') { this.emit('net', info); this.ref.net(); }
    if (type === 'table') {
      this.emit('bounce', info);
      const landed = this.ref.stage;
      const v = this.phase === 'rally' ? this.ref.table(info.side) : null;
      if (this.phase === 'rally' && !v && this.ref.stage === 'live' && landed !== 'live' && this.lastShot) {
        const h = this.lastShot.player;
        if (landed === 'toFar') this.stats[h].returns++;
        this.emit('landed', { player: h, p: info.p, serve: landed === 'serveFar', shot: this.lastShot });
      }
      if (v) this.verdict(v);
    }
    if (type === 'tableSide') { this.emit('bounce', info); if (this.phase === 'rally') this.verdict(this.ref.out()); }
    if (this.phase === 'rally') this.refreshPath();
  }
  missedToss() { if (this.phase === 'toss') { this.ref.idle(); this.prepareServe(this.serverIdx); } }

  onRacket(info) {
    const i = info.owner, a = this.athletes[i];
    if (this.phase === 'toss') this.phase = 'rally';
    this.ref.hit(a.side);
    const speed = len(info.v), serve = this.ref.hits === 1, st = this.stats[i];
    const spin = spinComponents(info.v, info.w), kind = classifySpin(info.v, info.w);
    const p = this.pending || { shot: 'drive', q: 1 };
    this.lastShot = { player: i, shot: p.shot, spin, kind, speed, q: p.q, serve, hidden: serve && !!TECHNIQUES[this.serveCfg[i].technique].hide, spinSel: p.spin };
    st.hits++; st.topSpeed = Math.max(st.topSpeed, speed);
    if (serve) st.serves++;
    if (p.q > 0.92) st.perfect++;
    if (spin.total > 160) {
      st.spinShots++;
      if (Math.abs(spin.side) > Math.abs(spin.top)) st.sidespin++; else if (spin.top > 0) st.topspin++; else st.backspin++;
    }
    this.energy[i] = Math.min(1, this.energy[i] + (p.shot === 'special' ? 0 : 0.05 + 0.07 * p.q));
    this.refreshPath();
    this.emit('hit', { ...info, player: i, speed, rally: this.ref.hits, ...this.lastShot });
  }

  // ---- outcome ---------------------------------------------------------------
  verdict(v) {
    if (!v || this.phase !== 'rally') return;
    this.path = null;
    this.phase = 'pointPause'; this.timer = 0; this.pause = v.let ? 0.9 : 1.15;
    if (v.let) { this.nextServe = this.serverIdx; this.emit('let', {}); return; }
    const w = v.winner === 1 ? 0 : 1, l = 1 - w, rally = this.ref.hits;
    const S = this.stats, fault = v.reason.startsWith('Service fault');
    S[w].points++;
    if (fault) S[l].serviceErrors++;
    else if (this.lastShot?.player === l) S[l].returnErrors++;
    else {
      S[w].winners++;
      if (this.lastShot?.shot === 'smash') S[w].smashPoints++;
      if (rally === 1) S[w].aces++;
    }
    for (const s of S) s.longestRally = Math.max(s.longestRally, rally);
    const res = this.practice ? { point: w, points: [0, 0] } : this.score.award(w);
    this.emit('point', { winner: w, reason: v.reason, rally, last: this.lastShot, ...res });
    if (res.game != null) { this.pause = 2.6; this.emit('game', { winner: res.game, points: res.points, games: [...this.score.games] }); }
    if (res.match != null) { this.pause = 1.6; this.matchOver = true; }
    this.nextServe = this.practice ? this.serverIdx : this.score.server;
  }
  afterPause() {
    if (this.matchOver) { this.phase = 'over'; this.emit('match', { winner: this.score.winner, score: this.score.serialize(), stats: this.stats }); return; }
    if (this.practice) { this.phase = 'idle'; this.emit('practiceNext', {}); return; }
    this.prepareServe(this.nextServe);
  }

  /** Practice machine: launch a ball from the far side that lands on `target`. */
  feed({ from, target, speed, w, clear = 0.12 }, solve) {
    this.ref.idle(); this.ref.stage = 'toFar'; this.ref.hitter = -1; this.ref.hits = 1;
    this.phase = 'rally'; this.lastContact = this.time; this.lastShot = null; this.serverIdx = 1;
    const sol = solve(from, w, target, speed, clear);
    this.world.frozen = false; this.world.place(from, sol.v, w);
    this.refreshPath();
    this.emit('feed', { p: copy(from), speed: len(sol.v) });
  }
  snapshot() { return { score: this.score.serialize(), stats: this.stats }; }
}
