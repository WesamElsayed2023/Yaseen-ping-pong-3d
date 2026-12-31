/** Runs matches: fixed-step loop, wiring of simulation events to rendering, audio and HUD. */
import * as THREE from 'three';
import { STEP, TABLE } from './core/constants.js';
import { clamp, len } from './core/math.js';
import { MatchSim } from './gameplay/MatchSim.js';
import { SHOT_ORDER, SHOTS, SPIN_ORDER, SPINS, TECHNIQUE_ORDER, SERVE_SPINS, defaultServe } from './gameplay/shots.js';
import { AIController } from './ai/AIController.js';
import { DIFFICULTY } from './ai/profiles.js';
import { HumanController } from './input/HumanController.js';
import { PracticeSession } from './modes/practice.js';
import { ITEMS } from './data/items.js';
import { CAMERA_ORDER, CAMERAS } from './render/CameraRig.js';
import { SPIN_NAMES, SPIN_COLORS } from './render/BallView.js';

const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TABLE.y), hitP = new THREE.Vector3();

export class Game {
  constructor({ stage, audio, input, settings, saves, hud }) {
    Object.assign(this, { stage, audio, input, settings, saves, hud }); this.sim = null; this.running = false; this.paused = false; this.acc = 0; this.serve = defaultServe(); this.demo = false; this.steps = [0, 0];
    const on = (t, f) => input.on(t, (d) => { if (this.running && !this.paused && !this.demo) f(d); });
    on('hit', (c) => this.onHitInput(c)); on('serve', () => this.serveAction());
    on('cycleShot', () => (this.myServe ? this.setServe({ technique: next(TECHNIQUE_ORDER, this.serve.technique) }) : this.setShot(next(SHOT_ORDER, this.human.shot))));
    on('cycleSpin', () => (this.myServe ? this.setServe({ spin: next(SERVE_SPINS, this.serve.spin) }) : this.setSpin(next(SPIN_ORDER, this.human.spin))));
    on('pickShot', (i) => this.setShot(SHOT_ORDER[i] || 'auto')); on('dash', () => { if (this.sim.athletes[0].tryDash()) this.audio.squeak(this.sim.athletes[0].pos.x); });
    on('orbit', (d) => stage.rig.orbit(d.dx, d.dy)); on('pinch', (k) => stage.rig.pinch(k)); on('camera', () => this.cycleCamera()); on('charge', (v) => hud.charge(v));
  }
  get myServe() { return this.sim?.phase === 'preServe' && this.sim.serverIdx === 0 && !this.demo; }

  /** cfg: {me, opponent, bestOf, venue, firstServer, mode, drill, restore, onEnd, meta} */
  start(cfg) {
    this.cfg = cfg; this.demo = !!cfg.demo; const { me, opponent: op } = cfg, d = DIFFICULTY[op.difficulty], practice = cfg.drill || null;
    const sim = (this.sim = new MatchSim({ players: [{ ...me, speed: 3.5 }, { ...op, serveErr: 1.1 }], bestOf: cfg.bestOf || 3, firstServer: cfg.firstServer ?? (Math.random() < 0.5 ? 0 : 1), score: cfg.restore?.score, practice }));
    if (cfg.restore?.stats) sim.stats = structuredClone(cfg.restore.stats);
    this.human = null;
    if (this.demo) { const a = new AIController({ style: 'attacker', difficulty: 'expert', rng: sim.rng }), b = new AIController({ style: 'pro', difficulty: 'expert', rng: sim.rng }); a.attach(sim, 0); b.attach(sim, 1); sim.controllers = [a, b]; }
    else {
      this.human = new HumanController(this.input, this.settings); this.human.onSwing = (r, c) => { if (c.gesture) this.hud.toast(c.gesture); }; this.human.onEarly = () => this.hud.quality('Too early', '#8fa3bf'); sim.controllers[0] = this.human;
      if (!practice) { const ai = new AIController({ style: op.style, difficulty: op.difficulty, rng: sim.rng }); ai.attach(sim, 1); sim.controllers[1] = ai; }
    }
    this.stage.setVenue(cfg.venue || 'stadium'); this.stage.setPlayers(me, op); if (practice) this.stage.models[1].root.visible = false;
    this.pace = this.demo ? 0.8 : (practice ? 0.76 : d.pace) * this.settings.pace;
    this.stage.ball.setSkin(ITEMS[me.equip?.ball]?.skin || { base: '#ffffff', mark: '#1c4fa8' }); this.stage.ball.trailSkin = ITEMS[me.equip?.trail]?.trail; this.fxItem = ITEMS[me.equip?.effect] || ITEMS.e_none;
    this.acc = 0; this.running = true; this.paused = false; this.bind(sim); this.applySettings();
    if (this.demo) { sim.start(); return; }
    this.stage.view = 'match'; this.input.active = true; this.input.release(); this.input.pointer.t = -1e9; this.input.aimKeys = { x: 0, z: 0.7 }; this.stage.rig.set(this.settings.camera);
    this.hud.show({ names: [me.name, practice ? practice.name : op.name], bestOf: sim.score.bestOf, practice, difficulty: d.name }); this.hud.score(sim, true); this.setShot('auto'); this.setSpin('natural'); this.setServe({});
    if (practice) { this.session = new PracticeSession(practice, sim, (u) => this.hud.practice(u), (r) => this.finish(r)); this.session.next(); } else { this.session = null; sim.start(); this.saveSnapshot(); }
    this.venueScore();
  }
  applySettings() {
    this.stage.adaptive = this.settings.adaptive; this.stage.rig.shakeOn = this.settings.shake;
  }
  stop() { this.running = false; this.input.active = false; this.input.release(); this.sim = null; this.stage.ball.showPath(null); for (const k of ['land', 'aim', 'aimDot', 'timing']) this.stage.ball[k].visible = false; }

  bind(sim) {
    const { audio, hud, stage } = this, fx = () => stage.fx, quiet = this.demo, snd = (f) => { if (!quiet) f(); };
    sim.on('hit', (e) => {
      snd(() => audio.racket(e.speed, e.p.x)); const power = clamp(e.speed / 16), me = e.player === 0, col = me ? this.fxItem.fx : '#dfe9ff';
      fx().flash(e.p, col, 0.16 + power * 0.4); if (power > 0.45 || me) fx().burst(e.p, col, Math.round((me ? this.fxItem.n : 6) * (0.4 + power)), 0.8 + power * 2.2);
      if (e.shot === 'smash' && e.speed > 11) { snd(() => stage.rig.kick(0.75)); if (me && this.settings.vibrate) navigator.vibrate?.(35); }
      if (quiet) return; if (e.serve) hud.tossDone(); hud.speed(e.speed, e.rally); hud.spin(e.hidden && !me ? { name: '???', color: '#cfd8e6', amount: 0 } : { name: SPIN_NAMES[e.kind], color: SPIN_COLORS[e.kind], amount: clamp(e.spin.total / 380) }, me);
      if (me) { const q = e.q; hud.quality(q > 0.92 ? 'Perfect!' : q > 0.7 ? 'Great' : q > 0.45 ? 'Good' : sim.pending?.lead > 0 ? 'Early' : 'Late', q > 0.92 ? '#ffcf3f' : q > 0.7 ? '#41e08a' : q > 0.45 ? '#9fd4ff' : '#ff8a6a'); }
      hud.energy(sim.energy[0]); this.hiddenSpin = e.hidden && !me;
    });
    sim.on('bounce', (e) => { snd(() => audio.bounce(e.impact, e.p.x)); fx().burst({ x: e.p.x, y: TABLE.y + 0.01, z: e.p.z }, '#bcd8ff', 5, 0.45, { ttl: 0.25, up: 0.35 }); });
    sim.on('net', (e) => { snd(() => audio.net(e.impact, e.p.x)); stage.table.userData.hitNet(e.impact); }); sim.on('floor', (e) => snd(() => audio.floor(e.impact, e.p?.x || 0)));
    sim.on('serveReady', (e) => { stage.ball.reset(stage.ball.mesh.position); stage.models.forEach((m) => { if (m) { m.setMode('play'); m.root.rotation.y = m.baseYaw; } }); if (!quiet) { hud.score(sim); hud.serveUI(e.server === 0, this.serve); this.venueScore(); } });
    if (quiet) { sim.on('match', () => { this.demoOver = true; }); return; }
    sim.on('toss', (e) => { if (e.server === 0) hud.tossing(); else hud.serveUI(false); }); sim.on('whiff', (e) => { if (e.player === 0) hud.quality('Miss', '#ff6a6a'); }); sim.on('let', () => hud.banner('LET', 'Serve again', '#ffcf3f', 800));
    sim.on('point', (e) => {
      if (this.session) return; const me = e.winner === 0; hud.score(sim, false, e.winner); hud.spin(null); if (e.game == null) hud.banner(me ? 'POINT!' : `${this.cfg.opponent.name.split(' ')[0]} scores`, e.reason, me ? '#3aa0ff' : '#ff8a2b', 950, sim);
      audio.point(me); const k = clamp(e.rally / 14 + (e.last?.shot === 'smash' ? 0.3 : 0)); audio.crowd(0.2 + k * 0.7); if (e.reason === 'Into the net' || e.reason === 'Out') audio.gasp(); stage.venue.cheer = 0.4 + k * 0.6;
      if (e.rally > 6 || e.match != null || e.game != null) { stage.models[e.winner].setMode('celebrate'); stage.models[1 - e.winner].setMode('lose'); } this.saveSnapshot(); this.venueScore();
    });
    sim.on('game', (e) => { const me = e.winner === 0; if (sim.score.winner === null) { audio.game(); hud.banner(me ? 'GAME WON!' : 'GAME LOST', `Games ${e.games[0]} – ${e.games[1]}`, me ? '#41e08a' : '#ff6a6a', 2300); } });
    sim.on('match', (e) => this.finish(e));
    sim.on('point', (e) => { if (e.match != null) { const me = e.winner === 0; hud.banner(me ? 'VICTORY!' : 'DEFEAT', 'Match over', me ? '#ffcf3f' : '#ff6a6a', 1700); audio.match(me); stage.venue.cheer = 1; if (me) stage.fx.confetti(0.8); } });
  }
  venueScore() { const s = this.sim; if (this.stage.venue?.setScore && s && !this.demo) this.stage.venue.setScore({ names: [this.cfg.me.name, this.cfg.opponent.name], points: s.score.points, games: s.score.games, server: s.score.server }); }
  saveSnapshot() { if (this.cfg.save && !this.session) this.saves.saveMatch(this.sim.score.winner === null ? { ...this.cfg.save, ...this.sim.snapshot(), at: Date.now() } : null); }
  finish(e) { if (!this.running) return; const cfg = this.cfg, sim = this.sim; this.input.active = false; this.saves.saveMatch(null); this.paused = true; this.hud.hide(); cfg.onEnd({ ...e, won: e.winner === 0, sim }); }

  // ---- commands ------------------------------------------------------------
  onHitInput(c) { if (this.myServe) { if (!c.tap && !c.gesture && this.input.scheme !== 'touch') this.serveAction(); return; } if (this.sim.phase === 'toss') return this.serveAction(); this.human.hit({ ...c, ...this.touchAim(c) }); }
  serveAction() { const s = this.sim; this.serveQueued = this.myServe && !s.canServe(0) && s.phase === 'preServe'; if (this.serveQueued) return; if (s.phase === 'preServe') s.toss(0, { ...this.serve, aimX: this.input.scheme === 'touch' ? this.serve.aimX : this.human.aim.x }); else if (s.phase === 'toss') s.strikeServe(0); }
  /** Without a mouse the joystick direction at contact steers the shot; otherwise play away from the opponent. */
  touchAim(c) { if (this.input.scheme !== 'touch' || c.aimX !== undefined) return {}; const j = this.input.joy.x; return { aimX: Math.abs(j) > 0.25 ? clamp(j * 1.1, -1, 1) : clamp(-this.sim.athletes[1].pos.x * 1.2, -0.7, 0.7) }; }
  setShot(id) { this.human.shot = id; this.hud.shot(id === 'auto' ? 'Auto' : SHOTS[id].name); } setSpin(id) { this.human.spin = id; this.hud.spinSel(SPINS[id].name, SPINS[id].color); }
  setServe(p) { Object.assign(this.serve, p); this.hud.serve(this.serve); }
  cycleCamera() { const c = next(CAMERA_ORDER, this.stage.rig.mode); this.stage.rig.set(c); this.settings.camera = c; this.saves.saveSettings(this.settings); this.hud.toast(`Camera: ${CAMERAS[c].name}`); }
  pause(on) { if (!this.running || this.demo || this.paused === on || !this.input) return; if (this.sim.phase === 'over') return; this.paused = on; this.input.active = !on; this.input.release(); }

  updateAim() {
    const i = this.input, now = performance.now(), aim = this.human.aim;
    if (i.padAim) { aim.x = i.padAim.x; aim.z = clamp(i.padAim.z); }
    else if (i.arrow > i.pointer.t) { aim.x = i.aimKeys.x; aim.z = i.aimKeys.z; }
    else if (i.pointer.t > 0 && i.scheme !== 'touch') {
      // Project the cursor on to the far half of the table; sensitivity scales around its centre.
      const c = CEN.set(0, TABLE.y, -0.75).project(this.stage.rig.cam), k = this.settings.mouseSens; ray.setFromCamera(ND.set(c.x + (i.pointer.x - c.x) * k, c.y + (i.pointer.y - c.y) * k), this.stage.rig.cam);
      if (ray.ray.intersectPlane(plane, hitP)) { aim.x = clamp(hitP.x / 0.6, -1, 1); aim.z = clamp((-hitP.z / TABLE.halfL - 0.22) / 0.68); } else aim.z = 1;
    } else if (i.scheme === 'touch') { aim.x = i.joy.x; aim.z = null; } else { aim.x = 0; aim.z = null; }
    return now;
  }

  update(dt) {
    if (!this.running) return; const { sim, stage } = this; if (this.paused) return;
    if (this.serveQueued && (!this.myServe || this.sim.canServe(0))) { this.serveQueued = false; if (this.myServe) this.serveAction(); }
    if (this.demo && this.demoOver) { this.demoOver = false; this.start({ ...this.cfg }); return; }
    if (!this.demo) this.updateAim();
    this.acc = Math.min(this.acc + dt * this.pace, STEP * 40); while (this.acc >= STEP) { sim.step(STEP); this.acc -= STEP; if (!this.running || this.paused) return; }
    this.sync(dt);
  }
  sync(dt) {
    const { sim, stage } = this, b = sim.ball, live = sim.phase !== 'preServe';
    sim.athletes.forEach((a, i) => {
      const m = stage.models[i]; m.root.position.set(a.pos.x, 0, a.pos.z); const hold = !live && sim.serverIdx === i;
      m.update(dt * this.pace, { vel: a.vel, racketP: a.racket.p, racketN: a.racket.n, face: a.face, swinging: !!a.swing, handP: hold ? a.handPos() : null, lookAt: b.p, crouch: a.anim === 'loop' && a.swing ? 0.08 : 0 });
      const sp = len(a.vel); this.steps[i] += sp * dt * this.pace; if (this.steps[i] > 0.62) { this.steps[i] = 0; if (!this.demo && m.root.visible) { this.audio.step(a.pos.x); if (sp > 2.8 && Math.random() < 0.25) this.audio.squeak(a.pos.x); } }
    });
    stage.ball.update(dt, b, stage.rig.cam, { showSpin: this.settings.spinFx, hideSpin: this.hiddenSpin, live }); if (this.demo) return;
    stage.rig.update(dt, sim.athletes[0].pos.x); this.markers(); this.fadeSelf(dt);
    if (sim.phase === 'toss' && sim.serverIdx === 0) this.hud.toss(sim.tossProgress);
  }
  /** Fades the player's own body while it stands between the camera and an incoming ball. */
  fadeSelf(dt) {
    const { sim, stage } = this, a = sim.athletes[0], b = sim.ball.p, c = stage.rig.cam.position, k = (a.pos.z - b.z) / ((c.z - b.z) || 1), x = b.x + (c.x - b.x) * k, y = b.y + (c.y - b.y) * k;
    const hidden = sim.phase === 'rally' && sim.path?.side === 1 && k > 0 && k < 1 && Math.abs(x - a.pos.x) < 0.42 && y < 1.85, want = hidden || this.settings.ghost ? 0.35 : 1;
    this.fade = (this.fade ?? 1) + (want - (this.fade ?? 1)) * (1 - Math.exp(-dt * (hidden ? 22 : 7))); if (Math.abs(this.fade - want) < 0.02) this.fade = want; stage.models[0].setOpacity(Math.round(this.fade * 25) / 25);
  }
  /** Aim reticle, landing marker, trajectory dots and the timing ring. */
  markers() {
    const { sim, stage } = this, B = stage.ball, P = sim.path, mine = P?.side === 1 && sim.phase === 'rally', aim = this.human.aim, S = this.settings; let ax = aim.x * 0.6, az = -TABLE.halfL * (0.22 + 0.68 * (aim.z ?? 0.78));
    if (this.myServe && this.input.scheme === 'touch') ax = this.serve.aimX * 0.6;
    const t = this.session?.target; B.aimDot.visible = false;
    if (t) { B.marker(B.aim, t.x, t.z, t.r * 2.2); B.aim.material.color.set('#ffcf3f'); if (this.input.scheme !== 'touch') B.marker(B.aimDot, ax, az, 0.1); } else if (this.input.scheme !== 'touch' || this.myServe) { B.marker(B.aim, ax, az, 0.17); B.marker(B.aimDot, ax, az, 0.07); B.aim.material.color.set('#5cc3ff'); } else B.aim.visible = false;
    B.land.visible = false; B.timing.visible = false; B.showPath(null); if (!mine || !P.legal) return;
    const now = sim.world.time, land = P.bounces.find((q) => q.side === 1 && q.t > now); if (S.trajectory && land && P.need > 0) B.marker(B.land, land.p.x, land.p.z, 0.1 + Math.min(0.25, (land.t - now) * 0.4)); if (S.trajectory) B.showPath(P.samples.filter((s) => s.t > now && s.bounces <= P.need));
    const s = sim.intercept(0) || sim.intercept(0, { freeX: true }); if (s && !sim.athletes[0].swing) { const L = s.t - now - 0.16; if (L < 0.8) { B.timing.visible = true; B.timing.position.set(s.p.x, s.p.y, s.p.z); B.timing.scale.setScalar(0.09 + Math.max(0, L) * 0.75); B.timing.material.color.set(Math.abs(L) < 0.08 ? '#ffcf3f' : '#ffffff'); B.timing.material.opacity = 0.9 - Math.min(0.6, Math.max(0, L)); } }
  }
}
const next = (arr, v) => arr[(arr.indexOf(v) + 1) % arr.length], CEN = new THREE.Vector3(), ND = new THREE.Vector2();
