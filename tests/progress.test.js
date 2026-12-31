import test from 'node:test';
import assert from 'node:assert/strict';
import { Progress, newProfile, migrate, xpFor, ACHIEVEMENTS } from '../src/data/Profile.js';
import { ALL_ITEMS, ITEMS, STARTER, WOODS, RUBBERS, CLOTHES, resolveOutfit } from '../src/data/items.js';
import { CAREER, applyCareerResult, LEAGUE_GIFTS } from '../src/modes/career.js';
import { createTournament, advance, currentRound, nextOpponent } from '../src/modes/tournament.js';
import { makeOpponent } from '../src/modes/opponents.js';
import { DRILLS, PracticeSession } from '../src/modes/practice.js';
import { MatchSim } from '../src/gameplay/MatchSim.js';
import { AIController } from '../src/ai/AIController.js';
import { STEP } from '../src/core/constants.js';
import { SaveManager } from '../src/data/Storage.js';

test('catalogue is complete and consistent', () => {
  assert.equal(WOODS.length, 8); assert.equal(RUBBERS.length, 9); assert.equal(new Set(ALL_ITEMS.map((i) => i.id)).size, ALL_ITEMS.length);
  for (const c of ['shirt', 'shorts', 'shoes', 'socks', 'headband', 'wristband', 'uniform']) assert.ok(CLOTHES.some((i) => i.cat === c && i.price > 0), c);
  for (const id of [...Object.values(STARTER), ...Object.values(LEAGUE_GIFTS)]) assert.ok(ITEMS[id], id);
});
test('purchases deduct coins, block duplicates, levels and debt', () => {
  let saved = 0; const g = new Progress(newProfile(), () => saved++); g.p.coins = 500; g.p.level = 1;
  assert.equal(g.buy('w_control').ok, true); assert.equal(g.p.coins, 250); assert.ok(saved);
  assert.equal(g.buy('w_control').error, 'Already owned'); assert.match(g.buy('w_pro').error, /level/); g.p.level = 20; assert.match(g.buy('w_pro').error, /more coins/); assert.equal(g.p.coins, 250);
  assert.equal(g.equip('w_pro'), false); assert.ok(g.equip('w_control')); assert.equal(g.p.equip.wood, 'w_control');
  g.p.owned.r_long = true; g.equip('r_long', 'bh'); assert.equal(g.p.equip.bh, 'r_long'); assert.equal(g.p.equip.fh, 'r_beginner');
});
test('level ups and daily rewards', () => {
  const g = new Progress(newProfile()); const ups = g.addXP(xpFor(1) + xpFor(2) + 5); assert.equal(ups.length, 2); assert.equal(g.p.level, 3); assert.equal(g.p.xp, 5);
  const d = (n) => new Date(2026, 0, n, 12); assert.equal(g.claimDaily(d(1)), 50); assert.equal(g.claimDaily(d(1)), 0); assert.equal(g.claimDaily(d(2)), 75); assert.equal(g.claimDaily(d(5)), 50, 'streak resets');
});
test('finishing a match pays out, tracks stats and unlocks achievements', () => {
  const g = new Progress(newProfile()), stats = [{ points: 22, winners: 6, aces: 2, longestRally: 12, topSpeed: 17, topspin: 20 }, {}];
  const r = g.finishMatch({ won: true, stats, score: { history: [[11, 0], [11, 5]] }, difficulty: 'expert', reward: 2.4 });
  assert.ok(r.coins > 100 && r.xp > 50); const ids = r.achievements.map((a) => a.id); for (const i of ['first_win', 'rally10', 'shutout', 'expert', 'speed15']) assert.ok(ids.includes(i), i);
  const l = g.finishMatch({ won: false, stats, score: { history: [] }, reward: 1 }); assert.ok(l.coins < r.coins); assert.equal(g.p.stats.losses, 1);
  for (const a of ACHIEVEMENTS) assert.ok(Number.isFinite(a.value(g.p)), a.id);
});
test('old or damaged saves migrate', () => { assert.equal(migrate(null).coins, 300); const p = migrate({ coins: -5, equip: { wood: 'gone' }, stats: { wins: 3 } }); assert.equal(p.coins, 0); assert.equal(p.equip.wood, 'w_beginner'); assert.equal(p.stats.wins, 3); assert.equal(p.stats.losses, 0); });
test('career ladder advances once per opponent and gives gifts', () => {
  const g = new Progress(newProfile()); for (const o of CAREER) applyCareerResult(g, o, true); assert.equal(g.p.career.stage, 20); applyCareerResult(g, CAREER[0], true); assert.equal(g.p.career.stage, 20); assert.ok(g.p.owned.w_pro);
});
for (const size of [4, 8, 16]) test(`tournament of ${size}`, () => {
  const t = createTournament({ size, playerName: 'Me', seed: 5 }); let n = 0, r; while (t.status === 'active') { assert.ok(nextOpponent(t).name && !nextOpponent(t).you); assert.ok(currentRound(t).includes(0)); r = advance(t, true); n++; }
  assert.ok(r.champion); assert.equal(n, Math.log2(size)); const u = createTournament({ size, playerName: 'Me', seed: 6 }); assert.ok(advance(u, false).out);
});
test('opponents never wear the same shirt colour as the player', () => {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  for (const difficulty of ['easy', 'hard', 'expert']) for (let seed = 0; seed < 60; seed++) for (const avoid of ['#1e6fd9', '#d02030', '#ffffff']) {
    const c = makeOpponent({ seed, difficulty, avoid }).look.outfit.shirt.color, a = rgb(c), b = rgb(avoid);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) >= 110, `${c} vs ${avoid}`);
  }
});
test('opponents are deterministic', () => assert.deepEqual(makeOpponent({ seed: 9, difficulty: 'hard' }), makeOpponent({ seed: 9, difficulty: 'hard' })));
test('outfit: uniforms override shirt and shorts, tints recolour', () => { assert.equal(resolveOutfit({ ...STARTER, uniform: 'u_tour' }).shorts.color, '#0a2350'); assert.equal(resolveOutfit(STARTER, { shirt: '#123456' }).shirt.color, '#123456'); });
test('save manager returns the newest copy', async () => {
  const mem = () => { const m = {}; return { load: async (k) => m[k] ?? null, save: async (k, v) => { m[k] = v; return true; }, remove: async (k) => { delete m[k]; } }; }, a = mem(), b = mem(), s = new SaveManager(a, b);
  await a.save('profile', { savedAt: 1, coins: 1 }); await b.save('profile', { savedAt: 2, coins: 2 }); assert.equal((await s.loadProfile()).coins, 2); const p = { coins: 9 }; await s.saveProfile(p); assert.equal((await b.load('profile')).coins, 9);
  await s.addHistory({ a: 1 }); assert.equal((await s.history()).length, 1); await s.wipe(); assert.equal(await s.loadProfile(), null);
});
for (const d of DRILLS) test(`drill ${d.id} is playable to the end`, () => {
  const p = makeOpponent({ seed: 3 }), sim = new MatchSim({ players: [p, p], practice: d, seed: 4 }), ai = new AIController({ style: d.id === 'backspin' ? 'defensive' : 'attacker', difficulty: 'expert', rng: sim.rng }); ai.attach(sim, 0); sim.controllers[0] = ai;
  let end = null; const s = new PracticeSession(d, sim, () => {}, (r) => { end = r; }); s.next(); while (!end && sim.time < 120) sim.step(STEP); assert.ok(end, 'finished'); assert.ok(end.score > 150 && end.score <= 1000, `score ${end.score}`);
});
