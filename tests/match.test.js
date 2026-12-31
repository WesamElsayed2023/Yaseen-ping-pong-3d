import test from 'node:test';
import assert from 'node:assert/strict';
import { playMatch } from '../scripts/balance.js';
import { MatchSim } from '../src/gameplay/MatchSim.js';
import { racketStats } from '../src/gameplay/equipmentStats.js';
import { AIController } from '../src/ai/AIController.js';
import { SHOTS, SPINS, SERVE_SPINS, TECHNIQUES } from '../src/gameplay/shots.js';
import { classifySpin, spinVector } from '../src/physics/flight.js';
import { solveRally } from '../src/physics/solver.js';
import { v3, len } from '../src/core/math.js';
import { STEP } from '../src/core/constants.js';

const physics = racketStats({ speed: 80, control: 85, stability: 85, weight: 86 }, { speed: 75, spin: 85, control: 85, grip: 90, hardness: 45, kind: 'inverted' }).physics;
const mk = (seed = 1) => new MatchSim({ players: [{ physics }, { physics }], seed });
/** Feed a ball, let player 0 answer with a given stroke, report the result. */
function answer(shot, spin = 'natural', { high = false, seed = 1, power = 0.5, q = 1, aimX = 0, aimZ = null } = {}) {
  const sim = mk(seed); let hit, landed; sim.on('hit', (e) => { hit ||= e; }); sim.on('landed', (e) => { landed ||= e; });
  sim.practice = {}; sim.feed({ from: v3(0, 1.05, -1.75), target: v3(0.45, 0, 0.95), speed: high ? 3.6 : 5.2, w: spinVector(v3(0, 0, 1), 50, 0), clear: high ? 0.75 : 0.15 }, solveRally);
  let asked = false; for (let t = 0; t < 2.5 && !landed; t += STEP) { const s = sim.intercept(0); if (!asked && s && s.t - sim.world.time < 0.18) asked = sim.requestHit(0, { shot, spin, power, aimX, aimZ, q, assist: 1 }).ok; sim.step(STEP); }
  return { hit, landed, sim };
}
test('every stroke makes contact and lands with its own speed and spin', () => {
  const r = {}; for (const s of Object.keys(SHOTS)) { if (s === 'special') continue; const a = answer(s, 'natural', { high: s === 'smash' }); assert.ok(a.hit, `${s} contact`); assert.ok(a.landed, `${s} landed`); r[s] = a.hit; }
  assert.ok(r.smash.speed > r.drive.speed && r.drive.speed > r.push.speed); assert.ok(r.loop.spin.top > r.drive.spin.top + 60); assert.ok(r.chop.spin.top < -150 && r.push.spin.top < -50); assert.ok(r.counter.speed > r.block.speed);
});
test('selected spin becomes real ball spin', () => {
  for (const s of Object.keys(SPINS)) { if (s === 'natural') continue; const { hit } = answer(s.startsWith('back') || s === 'heavyBack' ? 'chop' : 'drive', s, { power: 0.8 }); const want = s === 'heavyTop' ? ['heavyTop', 'top'] : s === 'heavyBack' ? ['heavyBack', 'back'] : [s]; assert.ok(want.includes(hit.kind), `${s} -> ${hit.kind} ${JSON.stringify(hit.spin)}`); }
});
test('serves: every spin and technique is legal nearly always', () => {
  let ok = 0, n = 0; const bad = {};
  for (const spin of SERVE_SPINS) for (const technique of Object.keys(TECHNIQUES)) for (const aimX of [-0.7, 0.6]) {
    const sim = mk(n + 1); let r = null; sim.prepareServe(n % 2); sim.on('landed', () => { r ??= 'ok'; }); sim.on('let', () => { r ??= 'let'; }); sim.on('point', (e) => { r ??= e.reason; });
    for (let t = 0; t < 4 && !r; t += STEP) { if (sim.canServe(n % 2)) sim.toss(n % 2, { spin, technique, intensity: 0.8, power: 0.6, aimX }); sim.step(STEP); }
    n++; if (r === 'ok' || r === 'let') ok++; else bad[`${spin}/${technique}`] = r;
  }
  assert.ok(ok / n > 0.88, `${ok}/${n} ${JSON.stringify(bad)}`);
});
test('serve spin selection shows up on the ball', () => {
  for (const [spin, kinds] of [['heavyTop', ['heavyTop', 'top']], ['heavyBack', ['heavyBack', 'back']], ['left', ['left']], ['right', ['right']], ['backLeft', ['backLeft']]]) { const sim = mk(3); let h; sim.on('hit', (e) => { h ||= e; }); sim.prepareServe(0); for (let t = 0; t < 2 && !h; t += STEP) { if (sim.canServe(0)) sim.toss(0, { spin, intensity: 0.9 }); sim.step(STEP); } assert.ok(kinds.includes(h.kind), `${spin} -> ${h.kind}`); }
});
test('two-bounce serve bounces twice on the far side', () => {
  let good = 0; for (let k = 1; k <= 8; k++) { const sim = mk(k); let far = 0; sim.on('bounce', (e) => { if (e.side === -1) far++; }); sim.prepareServe(0); for (let t = 0; t < 3; t += STEP) { if (sim.canServe(0)) sim.toss(0, { spin: 'back', technique: 'twoBounce' }); sim.step(STEP); } good += far >= 2; } assert.ok(good >= 6, `${good}/8`);
});
test('timing quality: sloppy timing misses far more often', () => {
  const rate = (q) => { let k = 0; for (let s = 1; s <= 40; s++) k += !!answer('loop', 'natural', { seed: s, q, aimX: 0.8, aimZ: 0.9 }).landed; return k; }; const good = rate(1), poor = rate(0.15); assert.ok(good >= 34, `good ${good}`); assert.ok(poor < good - 7, `poor ${poor}`);
});
test('rally multiplier rises smoothly, is capped and resets', () => {
  const sim = mk(); const seen = []; for (let h = 0; h < 60; h++) { sim.ref.hits = h; seen.push(sim.rallyMul); } assert.ok(seen.every((v, i) => !i || (v >= seen[i - 1] && v - seen[i - 1] < 0.02))); assert.equal(seen.at(-1), sim.rallyMax); sim.prepareServe(0); assert.equal(sim.rallyMul, 1);
});
test('AI waits for its reaction delay before moving to a new ball', () => {
  const sim = mk(); const ai = new AIController({ difficulty: 'easy', rng: sim.rng }); ai.attach(sim, 1); sim.controllers[1] = ai; sim.athletes[1].pos.x = 0; sim.practice = {};
  sim.phase = 'rally'; sim.ref.stage = 'toFar'; sim.ref.hitter = 1; sim.ref.hits = 1; const w = spinVector(v3(0, 0, -1), 60, 0), from = v3(0, 1, 1.9), sol = solveRally(from, w, v3(0.6, 0, -1), 6, 0.1); sim.world.frozen = false; sim.world.place(from, sol.v, w); sim.refreshPath();
  for (let t = 0; t < 0.2; t += STEP) sim.step(STEP); assert.ok(Math.abs(sim.athletes[1].pos.x) < 0.03, 'stands still while reacting'); for (let t = 0; t < 0.3; t += STEP) sim.step(STEP); assert.ok(Math.abs(sim.athletes[1].pos.x) > 0.05, 'then moves');
});
test('full matches finish, are deterministic, and difficulty matters', () => {
  const a = playMatch({ seed: 5 }), b = playMatch({ seed: 5 }); assert.ok(a.done); assert.deepEqual(a.done.score, b.done.score); assert.ok(a.sim.stats[0].points + a.sim.stats[1].points === a.rallies.length);
  let w = 0; for (let s = 1; s <= 3; s++) w += playMatch({ dA: 'expert', dB: 'easy', seed: s }).done.winner === 0; assert.equal(w, 3);
});
test('ball speed stays sane in long expert rallies', () => { const m = playMatch({ dA: 'expert', dB: 'expert', seed: 2 }); assert.ok(Math.max(...m.rallies) > 15); assert.ok(m.sim.stats[0].topSpeed < 24); assert.ok(len(m.sim.ball.v) < 30); });
