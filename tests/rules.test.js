import test from 'node:test';
import assert from 'node:assert/strict';
import { Score } from '../src/gameplay/Score.js';
import { Referee } from '../src/gameplay/Referee.js';

const play = (s, a, b) => { for (let i = 0; i < Math.max(a, b); i++) { if (i < a) s.award(0); if (i < b) s.award(1); } };

test('serve alternates every two points', () => {
  const s = new Score({}), order = [];
  for (let i = 0; i < 8; i++) { order.push(s.server); s.award(i % 2); }
  assert.deepEqual(order, [0, 0, 1, 1, 0, 0, 1, 1]);
});
test('deuce: serve alternates every point and needs a two point lead', () => {
  const s = new Score({}); play(s, 10, 10);
  assert.ok(s.deuce); const a = s.server; assert.equal(a, 0); s.award(0); assert.equal(s.server, 1 - a);
  assert.deepEqual(s.games, [0, 0]); s.award(1); assert.equal(s.server, a); s.award(1); s.award(1);
  assert.deepEqual(s.games, [0, 1]); assert.deepEqual(s.history, [[11, 13]]);
});
test('next game is opened by the other player', () => {
  const s = new Score({ firstServer: 1 }); play(s, 11, 0); assert.equal(s.server, 0); assert.equal(s.gameNumber, 2);
});
for (const n of [3, 5, 7]) test(`best of ${n}`, () => {
  const s = new Score({ bestOf: n }); const need = Math.ceil(n / 2);
  for (let g = 0; g < need; g++) { assert.equal(s.winner, null); for (let i = 0; i < 11; i++) s.award(1); }
  assert.equal(s.winner, 1); assert.equal(s.award(0).point, null);
});
test('serialise and restore mid-game', () => {
  const s = new Score({ bestOf: 5 }); play(s, 7, 5); const r = new Score({ state: s.serialize() });
  assert.deepEqual([r.points, r.server, r.bestOf], [s.points, s.server, 5]);
});
const seq = (...e) => { const r = new Referee(); let v; for (const [f, a] of e) v = r[f](a) || v; return { r, v }; };
test('legal serve, return and winner', () => {
  const { v } = seq(['hit', 1], ['table', 1], ['table', -1], ['hit', -1], ['table', 1], ['table', 1]);
  assert.equal(v.winner, -1);
});
test('service faults', () => {
  assert.equal(seq(['hit', 1], ['table', -1]).v.winner, -1);
  assert.equal(seq(['hit', 1], ['table', 1], ['table', 1]).v.winner, -1);
  assert.equal(seq(['hit', 1], ['table', 1], ['net'], ['table', 1]).v.winner, -1);
  assert.equal(seq(['hit', 1], ['table', 1], ['out']).v.winner, -1);
});
test('let serve is replayed, net cord in a rally is not', () => {
  assert.equal(seq(['hit', 1], ['table', 1], ['net'], ['table', -1]).v.let, true);
  assert.equal(seq(['hit', 1], ['table', 1], ['table', -1], ['hit', -1], ['net'], ['table', 1]).v, undefined);
});
test('no volley, no double hit', () => {
  const { r } = seq(['hit', 1], ['table', 1]); assert.ok(!r.canHit(-1)); r.table(-1); assert.ok(r.canHit(-1)); assert.ok(!r.canHit(1));
});
test('out, own side and ace', () => {
  const s = [['hit', 1], ['table', 1], ['table', -1]];
  assert.equal(seq(...s, ['out']).v.reason, 'Ace!');
  assert.equal(seq(...s, ['hit', -1], ['out']).v.winner, 1);
  assert.equal(seq(...s, ['hit', -1], ['table', -1]).v.winner, 1);
});
