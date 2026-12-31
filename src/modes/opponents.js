/** Builds opponents: look, outfit, racket and AI profile. Deterministic per seed so rivals always look the same. */
import { RNG } from '../core/math.js';
import { CLOTHES, ITEMS, LOOKS, STARTER, resolveOutfit, racketParts } from '../data/items.js';
import { racketStats } from '../gameplay/equipmentStats.js';

const NAMES = ['Leo Marin', 'Kenji Sato', 'Omar Hadid', 'Nils Berg', 'Tariq Aziz', 'Mateo Cruz', 'Ivan Petrov', 'Chen Hao', 'Lucas Alves', 'Yuna Park', 'Sofia Rossi', 'Amira Nour', 'Hugo Blanc', 'Raj Patel', 'Emil Novak', 'Mina Tanaka', 'Karim Saleh', 'Ella Lind', 'Viktor Hale', 'Zoe Hart'];
const GEAR = {
  easy: [['w_beginner', 'r_beginner', 'r_beginner'], ['w_control', 'r_allround', 'r_beginner']],
  medium: [['w_allround', 'r_allround', 'r_smooth'], ['w_control', 'r_smooth', 'r_allround'], ['w_offensive', 'r_allround', 'r_allround']],
  hard: [['w_offensive', 'r_offensive', 'r_offensive'], ['w_carbon', 'r_offensive', 'r_smooth']],
  expert: [['w_arylate', 'r_sticky', 'r_tension'], ['w_pro', 'r_tension', 'r_tension'], ['w_highspeed', 'r_sticky', 'r_offensive']],
};
const byStyle = { defensive: { bh: 'r_long' }, spin: { fh: 'r_sticky' } };

export function makeOpponent({ name, style = 'allround', difficulty = 'medium', seed = (Math.random() * 1e6) | 0, avoid = null }) {
  const r = new RNG(seed), pick = (cat, max) => r.pick(CLOTHES.filter((c) => c.cat === cat && c.level <= max)).id;
  const cap = { easy: 3, medium: 7, hard: 12, expert: 20 }[difficulty], [wood, fh, bh] = r.pick(GEAR[difficulty]);
  const equip = { ...STARTER, wood, fh, bh, shirt: pick('shirt', cap), shorts: pick('shorts', cap), shoes: pick('shoes', cap), socks: pick('socks', cap), headband: r.next() < 0.4 ? pick('headband', cap) : 'h_none', wristband: pick('wristband', cap) };
  if (difficulty !== 'easy') Object.assign(equip, byStyle[style]);
  if (difficulty === 'expert' && r.next() < 0.6) equip.uniform = pick('uniform', 20);
  if (avoid) avoidKitClash(equip, avoid);
  const nm = name || r.pick(NAMES), look = { skin: r.pick(LOOKS.skin), hair: r.pick(LOOKS.hair), hairColor: r.pick(LOOKS.hairColor.slice(0, 6)), face: r.pick(LOOKS.face), eyes: r.pick(LOOKS.eyes), leftHanded: r.next() < 0.15, model: 'rival', seed };
  return { name: nm, style, difficulty, equip, ...bodyFrom(nm, look, equip) };
}
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const near = (a, b) => { if (a?.length !== 7 || b?.length !== 7) return false; const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 110; };
const topColor = (equip) => resolveOutfit(equip).shirt?.color;
/** Table tennis rules ask for clearly different shirts, and it keeps the players readable on small screens. */
function avoidKitClash(equip, avoid) {
  if (!near(topColor(equip), avoid)) return;
  equip.uniform = STARTER.uniform; if (!near(topColor(equip), avoid)) return;
  const alt = CLOTHES.find((c) => c.cat === 'shirt' && !near(topColor({ ...equip, shirt: c.id }), avoid)); if (alt) equip.shirt = alt.id;
}
/** Shared by the human profile and AI opponents: everything MatchSim and PlayerModel need. */
export function bodyFrom(name, look, equip, tints) {
  const racket = racketParts(equip), st = racketStats(racket.wood, racket.fh, racket.bh);
  return { look: { ...look, name: name.split(' ').pop().slice(0, 12), outfit: resolveOutfit(equip, tints) }, racket, racketStats: st, physics: st.physics, leftHanded: !!look.leftHanded, celebration: ITEMS[equip.celebration]?.anim || 'fist' };
}
export { NAMES };
