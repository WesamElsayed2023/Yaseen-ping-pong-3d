import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/physics/World.js';
import { predictPath } from '../src/physics/predict.js';
import { solveRally, solveServe, simServe } from '../src/physics/solver.js';
import { spinVector, spinComponents, classifySpin, tableBounce, integrate } from '../src/physics/flight.js';
import { faceFor, racketVelocityFor, racketCollide } from '../src/physics/racket.js';
import { racketStats } from '../src/gameplay/equipmentStats.js';
import { v3, len, sub, copy, RNG } from '../src/core/math.js';
import { TABLE, BALL, STEP } from '../src/core/constants.js';

const FWD = v3(0, 0, -1);
const run = (w, sec, fn) => { for (let t = 0; t < sec; t += STEP) { w.step(STEP); fn?.(); } };
const props = racketStats().physics.fh;
/** Free flight (no net) down to table height. */
const land = (top, side = 0) => {
  const b = { p: v3(0, 1.0, 1.5), v: v3(0, 1.3, -6.5), w: spinVector(FWD, top, side) };
  while (b.p.y > 0.78) integrate(b, STEP);
  return b.p;
};

test('regulation drop: 30 cm drop rebounds about 23-26 cm', () => {
  const w = new World(); w.place(v3(0, TABLE.y + BALL.r + 0.3, 0.7));
  let up = 0, bounced = false; w.onContact = (t) => { bounced ||= t === 'table'; };
  run(w, 0.5, () => { if (bounced) up = Math.max(up, w.ball.p.y - TABLE.y - BALL.r); });
  assert.ok(up > 0.21 && up < 0.265, `rebound ${up}`);
});
test('topspin dips, backspin floats, sidespin curves both ways', () => {
  const f = land(0), t = land(300), k = land(-300);
  assert.ok(t.z > f.z + 0.15, 'topspin lands shorter');
  assert.ok(k.z < f.z - 0.15, 'backspin carries');
  assert.ok(land(0, 250).x < -0.05, 'left curves left'); assert.ok(land(0, -250).x > 0.05, 'right curves right');
});
test('spin changes the bounce: topspin kicks forward, backspin checks, sidespin kicks sideways', () => {
  const bounce = (top, side) => { const b = { p: v3(), v: v3(0, -3, -2.5), w: spinVector(FWD, top, side) }; tableBounce(b); return b.v; };
  assert.ok(-bounce(350, 0).z > -bounce(0, 0).z + 0.4);
  assert.ok(-bounce(-350, 0).z < -bounce(0, 0).z - 0.2);
  assert.ok(bounce(0, 300).x < -0.3 && bounce(0, -300).x > 0.3);
});
test('spin classification matches the spin vector', () => {
  const c = (t, s) => classifySpin(v3(0, 0, -8), spinVector(FWD, t, s));
  assert.deepEqual([c(0, 0), c(200, 0), c(-200, 0), c(330, 0), c(-330, 0), c(0, 200), c(0, -200), c(180, 160), c(-180, -160)],
    ['flat', 'top', 'back', 'heavyTop', 'heavyBack', 'left', 'right', 'topLeft', 'backRight']);
});
test('no tunnelling through table or net at extreme speed', () => {
  const rng = new RNG(1);
  for (let i = 0; i < 150; i++) {
    const w = new World(); let under = false, net = false, table = false;
    w.onContact = (t) => { net ||= t === 'net'; table ||= t === 'table'; };
    w.place(v3(rng.range(-0.6, 0.6), 1.3, rng.range(0.5, 1.2)), v3(0, -rng.range(20, 60), rng.range(-6, 6)));
    run(w, 0.1, () => { const p = w.ball.p; if (p.y < TABLE.y && Math.abs(p.x) < 0.76 && Math.abs(p.z) < 1.36) under = true; });
    assert.ok(table && !under, 'table solid');
    w.place(v3(rng.range(-0.6, 0.6), TABLE.y + rng.range(0.03, 0.13), 1), v3(0, 0.3, -rng.range(15, 60)));
    let through = false; run(w, 0.15, () => { if (w.ball.p.z < 0 && w.ball.p.y < TABLE.y + TABLE.netH) through = true; });
    assert.ok(net && !through, 'net solid');
  }
});
test('ball never gets trapped in net or table and state stays finite', () => {
  const rng = new RNG(7);
  for (let i = 0; i < 120; i++) {
    const w = new World(); let floor = false; w.onContact = (t) => { floor ||= t === 'floor'; };
    w.place(v3(rng.range(-0.9, 0.9), rng.range(0.8, 1.1), rng.range(-1.5, 1.5)), v3(rng.range(-4, 4), rng.range(-6, 3), rng.range(-12, 12)), v3(rng.range(-400, 400), rng.range(-400, 400), rng.range(-400, 400)));
    run(w, 9, () => assert.ok(Number.isFinite(len(w.ball.p))));
    assert.ok(floor || Math.hypot(w.ball.v.x, w.ball.v.z) < 0.6, `ended at ${JSON.stringify(w.ball)}`);
  }
});
test('net cord deflects but lets the ball continue', () => {
  const w = new World(); let cord = false; w.onContact = (t, i) => { cord ||= t === 'net' && i.cord; };
  w.place(v3(0, TABLE.y + TABLE.netH + 0.025, 0.3), v3(0, 0, -8)); run(w, 0.3);
  assert.ok(cord); assert.ok(w.ball.p.z < 0);
});
test('table edge ball is a table contact; the side of the table is not', () => {
  const hit = (p, v) => { const w = new World(); let type; w.onContact = (t) => { type ||= t; }; w.place(p, v); run(w, 0.1); return type; };
  assert.equal(hit(v3(0, 0.9, 1.375), v3(0, -4, 0)), 'table');
  assert.equal(hit(v3(0, 0.745, 1.7), v3(0, 0.6, -8)), 'tableSide');
});
test('racket model: inverse planning reproduces the wanted ball', () => {
  const vin = v3(0.3, 0.5, 6), win = v3(180, 20, 0), vout = v3(-1, 1.6, -9);
  const f = faceFor(vin, win, vout, v3(-280, 40, 0), props);
  const b = { p: v3(), v: copy(vin), w: copy(win) };
  racketCollide(b, f.n, racketVelocityFor(vin, win, vout, f.n, props), props);
  assert.ok(len(sub(b.v, vout)) < 0.02, JSON.stringify(b.v)); assert.ok(len(sub(b.w, f.wout)) < 1);
  assert.ok(b.w.x < -200, 'topspin generated');
});
test('high-speed racket collision is always detected', () => {
  for (const [vb, vr] of [[10, 8], [30, 15], [60, 20], [90, 20]]) {
    const w = new World(); let hits = 0; w.onContact = (t) => { hits += t === 'racket'; };
    const k = { enabled: true, owner: 0, p0: v3(0, 1.5, 2), p1: v3(0, 1.5, 2), v: v3(0, 0, -vr), n: v3(0, 0, -1), props };
    w.rackets = [k]; w.place(v3(0, 1.5, 1.2), v3(0, 0, vb));
    run(w, 0.3, () => { k.p0 = k.p1; k.p1 = v3(0, 1.5, k.p1.z - vr * STEP * 0.2); });
    assert.equal(hits, 1); assert.ok(w.ball.v.z < 0);
  }
});
test('racket contact respects the 60 degree limit', () => {
  const b = { p: v3(), v: v3(0, 0, 8), w: v3() };
  racketCollide(b, v3(-0.94, 0, -0.34), v3(-8, 0, -2), props);
  assert.ok(Math.atan2(Math.abs(b.v.x), Math.abs(b.v.z)) <= Math.PI / 3 + 1e-6);
});
test('rally solver lands on target in the live world for every spin', () => {
  for (const [top, side] of [[0, 0], [300, 0], [-300, 0], [200, 200], [-180, -170]]) {
    const w = new World(); let p; w.onContact = (t, i) => { if (t === 'table') p ||= i.p; };
    const from = v3(0.3, 1.0, 1.9), s = spinVector(FWD, top, side), sol = solveRally(from, s, v3(-0.4, 0, -1), 9, 0.08);
    w.place(from, sol.v, s); run(w, 1.2);
    assert.ok(p && Math.hypot(p.x + 0.4, p.z + 1) < 0.05, `${top}/${side} -> ${JSON.stringify(p)}`);
  }
});
test('serve solver produces legal serves: own side, over the net, far side', () => {
  for (const [top, side, z, sp] of [[40, 0, -0.85, 6], [300, 0, -1.2, 9], [-300, 0, -0.4, 4.2], [0, 230, -0.8, 5.5], [-150, -160, -0.35, 4]]) {
    const from = v3(0.2, 0.96, 1.6), w = spinVector(FWD, top, side), s = solveServe(from, w, v3(0.2, 0, z), { speed: sp });
    assert.ok(s, `${top}/${side}`);
    const r = simServe(from, s.v, w);
    assert.ok(r.hits[0].z > 0 && r.hits[1].z < 0 && r.clear > 0);
    assert.ok(Math.abs(r.hits[1].z - z) < 0.05);
  }
});
test('equipment changes physical constants', () => {
  const fast = racketStats({ speed: 95, control: 45, stability: 80, weight: 88 }, { speed: 90, spin: 90, control: 45, grip: 90, hardness: 50, kind: 'inverted' }).physics.fh;
  const anti = racketStats(undefined, { speed: 30, spin: 10, control: 90, grip: 10, hardness: 30, kind: 'anti' }).physics.fh;
  assert.ok(fast.e > anti.e && fast.mu > anti.mu * 4 && fast.errMul > anti.errMul);
  const keep = (p) => { const b = { p: v3(), v: v3(0, 0, 7), w: v3(250, 0, 0) }; racketCollide(b, v3(0, 0, -1), v3(0, 0, -2), p); return b.w.x; };
  assert.ok(keep(anti) > 120, 'anti-spin keeps incoming rotation, i.e. returns it reversed'); assert.ok(keep(fast) < 60, "grippy rubber removes incoming spin");
});
