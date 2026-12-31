/** Player progression, economy, inventory, achievements and daily content. Pure logic, no DOM. */
import { ITEMS, STARTER } from './items.js';

export const xpFor = (level) => 100 + (level - 1) * 55;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const STAT0 = { matches: 0, wins: 0, losses: 0, points: 0, serves: 0, serviceErrors: 0, aces: 0, returns: 0, returnErrors: 0, smashPoints: 0, winners: 0, spinShots: 0, topspin: 0, backspin: 0, sidespin: 0, longestRally: 0, topSpeed: 0, perfect: 0, hits: 0, expertWins: 0, hardWins: 0, streak: 0, bestStreak: 0, shutouts: 0 };

export const newProfile = () => ({
  v: 1, savedAt: 0, name: 'ياسين', coins: 300, xp: 0, level: 1, owned: Object.fromEntries(Object.values(STARTER).map((i) => [i, true])), equip: { ...STARTER },
  look: { model: 'yassin', skin: '#f0c8a0', hair: 'short', hairColor: '#1a1210', face: 'happy', eyes: '#4b2e19', leftHanded: false }, tints: {}, stats: { ...STAT0 }, career: { stage: 0, points: 0, played: 0, best: 0 },
  tournament: null, trophies: [], achievements: {}, daily: { last: null, streak: 0 }, challenges: { date: null, list: [] }, practice: {}, coinsEarned: 0,
});
/** Fills in fields added by later versions so old saves keep working. */
export function migrate(p) {
  const n = newProfile(); if (!p || typeof p !== 'object') return n;
  const out = { ...n, ...p };
  for (const k of ['equip', 'look', 'stats', 'career', 'daily', 'challenges', 'tints', 'practice', 'owned', 'achievements']) out[k] = { ...n[k], ...(p[k] || {}) };
  for (const k in out.equip) if (!ITEMS[out.equip[k]]) out.equip[k] = STARTER[k];
  if (out.name === 'Yaseen') out.name = n.name; // the earlier default, now written in Arabic
  out.coins = Math.max(0, Math.floor(Number(out.coins) || 0)); return out;
}

const A = (id, name, desc, coins, goal, value) => ({ id, name, desc, coins, goal, value });
export const ACHIEVEMENTS = [
  A('first_win', 'First Victory', 'Win your first match', 100, 1, (p) => p.stats.wins), A('wins10', 'On a Roll', 'Win 10 matches', 250, 10, (p) => p.stats.wins), A('wins50', 'Champion', 'Win 50 matches', 1000, 50, (p) => p.stats.wins),
  A('streak5', 'Unstoppable', 'Win 5 matches in a row', 400, 5, (p) => p.stats.bestStreak), A('rally10', 'Rally Starter', 'Play a 10-shot rally', 80, 10, (p) => p.stats.longestRally), A('rally25', 'Marathon Rally', 'Play a 25-shot rally', 300, 25, (p) => p.stats.longestRally),
  A('ace10', 'Ace Machine', 'Serve 10 aces', 200, 10, (p) => p.stats.aces), A('ace50', 'Untouchable Serve', 'Serve 50 aces', 600, 50, (p) => p.stats.aces), A('smash25', 'Smash Hit', 'Win 25 points with smashes', 250, 25, (p) => p.stats.smashPoints), A('smash100', 'Thunder Arm', 'Win 100 points with smashes', 700, 100, (p) => p.stats.smashPoints),
  A('top200', 'Topspin Artist', 'Hit 200 topspin shots', 200, 200, (p) => p.stats.topspin), A('back100', 'Chop Master', 'Hit 100 backspin shots', 200, 100, (p) => p.stats.backspin), A('side75', 'Banana Bender', 'Hit 75 sidespin shots', 250, 75, (p) => p.stats.sidespin), A('perfect100', 'Perfect Timing', 'Hit 100 perfectly timed shots', 250, 100, (p) => p.stats.perfect),
  A('speed15', 'Speed Demon', 'Hit a ball at 60 km/h', 200, 60, (p) => Math.floor(p.stats.topSpeed * 3.6)), A('shutout', 'Shutout', 'Win a game 11-0', 300, 1, (p) => p.stats.shutouts), A('hard', 'Giant Slayer', 'Beat a Hard opponent', 200, 1, (p) => p.stats.hardWins), A('expert', 'World Class', 'Beat an Expert opponent', 500, 1, (p) => p.stats.expertWins),
  A('trophy1', 'Silverware', 'Win a tournament', 400, 1, (p) => p.trophies.length), A('trophy5', 'Trophy Cabinet', 'Win 5 tournaments', 1200, 5, (p) => p.trophies.length), A('career5', 'Climbing the Ranks', 'Beat 5 career opponents', 250, 5, (p) => p.career.stage), A('career20', 'World Number One', 'Complete the career ladder', 2500, 20, (p) => p.career.stage),
  A('level10', 'Seasoned Player', 'Reach level 10', 500, 10, (p) => p.level), A('items15', 'Collector', 'Own 30 items', 400, 30, (p) => Object.keys(p.owned).length), A('practice', 'Dedicated', 'Earn 3 stars in 4 drills', 400, 4, (p) => Object.values(p.practice).filter((x) => x.stars >= 3).length),
];
const CHALLENGES = [
  ['win2', 'Win 2 matches', 'wins', 2, 120], ['ace3', 'Serve 3 aces', 'aces', 3, 90], ['smash5', 'Win 5 smash points', 'smashPoints', 5, 100], ['top30', 'Hit 30 topspin shots', 'topspin', 30, 80], ['back15', 'Hit 15 backspin shots', 'backspin', 15, 80],
  ['side10', 'Hit 10 sidespin shots', 'sidespin', 10, 90], ['perf15', 'Hit 15 perfect shots', 'perfect', 15, 90], ['win8', 'Hit 12 clean winners', 'winners', 12, 100], ['play3', 'Play 3 matches', 'matches', 3, 80], ['pts30', 'Score 30 points', 'points', 30, 90],
];
const DAILY = [50, 75, 100, 130, 160, 200, 350];

export class Progress {
  constructor(profile, onChange = () => {}) { this.p = profile; this.onChange = onChange; }
  save() { this.onChange(this.p); }
  addCoins(n) { n = Math.round(n); this.p.coins += n; if (n > 0) this.p.coinsEarned += n; }
  addXP(n) { const ups = []; this.p.xp += Math.round(n); while (this.p.xp >= xpFor(this.p.level)) { this.p.xp -= xpFor(this.p.level); this.p.level++; const c = 40 + this.p.level * 10; this.addCoins(c); ups.push({ level: this.p.level, coins: c }); } return ups; }

  canBuy(id) { const i = ITEMS[id], p = this.p; if (!i) return 'Unknown item'; if (p.owned[id]) return 'Already owned'; if (p.level < i.level) return `Unlocks at level ${i.level}`; if (p.coins < i.price) return `You need ${i.price - p.coins} more coins`; return null; }
  buy(id) { const error = this.canBuy(id); if (error) return { ok: false, error }; this.p.coins -= ITEMS[id].price; this.p.owned[id] = true; this.save(); return { ok: true, price: ITEMS[id].price, achievements: this.checkAchievements() }; }
  equip(id, slot) { const i = ITEMS[id]; if (!i || !this.p.owned[id]) return false; if (i.cat === 'rubber') this.p.equip[slot === 'bh' ? 'bh' : 'fh'] = id; else this.p.equip[i.cat] = id; this.save(); return true; }
  isEquipped(id) { return Object.values(this.p.equip).includes(id); }

  checkAchievements() { const got = []; for (const a of ACHIEVEMENTS) if (!this.p.achievements[a.id] && a.value(this.p) >= a.goal) { this.p.achievements[a.id] = Date.now(); this.addCoins(a.coins); got.push(a); } if (got.length) this.save(); return got; }

  dailyAvailable(now = new Date()) { return this.p.daily.last !== dayKey(now); }
  dailyInfo(now = new Date()) { const y = new Date(now); y.setDate(y.getDate() - 1); const s = this.p.daily.last === dayKey(y) || this.p.daily.last === dayKey(now) ? this.p.daily.streak : 0; const next = this.dailyAvailable(now) ? s : s - 1; return { streak: s, day: next % 7, rewards: DAILY, coins: DAILY[((next % 7) + 7) % 7] }; }
  claimDaily(now = new Date()) { if (!this.dailyAvailable(now)) return 0; const i = this.dailyInfo(now); this.p.daily = { last: dayKey(now), streak: i.streak + 1 }; this.addCoins(i.coins); this.save(); return i.coins; }

  challenges(now = new Date()) {
    const c = this.p.challenges, k = dayKey(now); if (c.date === k) return c.list;
    let h = [...k].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); const pool = [...CHALLENGES], list = [];
    for (let i = 0; i < 3; i++) { h = (h * 1103515245 + 12345) >>> 0; const [id, name, stat, goal, coins] = pool.splice(h % pool.length, 1)[0]; list.push({ id, name, stat, goal, coins, have: 0, done: false }); }
    this.p.challenges = { date: k, list }; return list;
  }

  /** Applies a finished match and returns everything the results screen shows. */
  finishMatch({ won, stats, score, difficulty = 'medium', reward = 1, bestOf = 3, bonusCoins = 0 }) {
    const p = this.p, s = p.stats, m = stats[0], shut = score.history.filter((g) => g[0] === 11 && g[1] === 0).length;
    for (const k of ['points', 'serves', 'serviceErrors', 'aces', 'returns', 'returnErrors', 'smashPoints', 'winners', 'spinShots', 'topspin', 'backspin', 'sidespin', 'perfect', 'hits']) s[k] += m[k] || 0;
    s.longestRally = Math.max(s.longestRally, m.longestRally); s.topSpeed = Math.max(s.topSpeed, m.topSpeed); s.matches++; s.shutouts += shut;
    if (won) { s.wins++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); if (difficulty === 'hard') s.hardWins++; if (difficulty === 'expert') s.expertWins++; } else { s.losses++; s.streak = 0; }
    const len = { 3: 1, 5: 1.55, 7: 2.1 }[bestOf] || 1, base = (won ? 90 : 30) * reward * len, perf = Math.min(80, m.points + m.winners * 2 + m.aces * 3) * 0.6 * (0.6 + 0.4 * reward), caseB = (ITEMS[p.equip.case]?.bonus || 0) * (base + perf);
    const coins = Math.round(base + perf + caseB + bonusCoins), xp = Math.round((won ? 70 : 32) * (0.7 + 0.5 * reward) * len + m.points * 0.8), before = { level: p.level, xp: p.xp };
    this.addCoins(coins); const ups = this.addXP(xp), done = [];
    for (const c of this.challenges()) { if (c.done) continue; const add = c.stat === 'wins' ? +won : c.stat === 'matches' ? 1 : m[c.stat] || 0; c.have = Math.min(c.goal, c.have + add); if (c.have >= c.goal) { c.done = true; this.addCoins(c.coins); done.push(c); } }
    const achievements = this.checkAchievements(); this.save();
    return { coins, xp, ups, challenges: done, achievements, before, parts: { result: Math.round(base), performance: Math.round(perf), case: Math.round(caseB), bonus: bonusCoins } };
  }
}
