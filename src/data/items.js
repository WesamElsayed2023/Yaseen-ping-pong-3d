/** Shop catalogue. Every stat here feeds equipmentStats.js and therefore the real collision model. */
const W = (id, name, price, level, rarity, speed, control, stability, weight, color, ply, handle, stripe) => ({ id, cat: 'wood', name, price, level, rarity, speed, control, stability, weight, color, ply, handle, stripe });
export const WOODS = [
  W('w_beginner', 'Beginner Wood', 0, 1, 'common', 38, 74, 45, 80, '#d2ab74', null, '#8a5a2b', '#ffffff'),
  W('w_control', 'Control Wood', 250, 1, 'common', 44, 88, 56, 82, '#c79a5e', null, '#2f6f4f', '#f4e6c1'),
  W('w_allround', 'Allround Wood', 450, 2, 'common', 56, 78, 62, 84, '#bf8f55', '#8b5a2b', '#1f4e8c', '#ffb02e'),
  W('w_offensive', 'Offensive Wood', 900, 4, 'rare', 70, 66, 66, 86, '#b9824a', '#3b2a1c', '#a22a2a', '#111111'),
  W('w_carbon', 'Carbon Wood', 1600, 7, 'rare', 82, 56, 76, 87, '#a8794a', '#16181d', '#20242e', '#ff7a1a'),
  W('w_arylate', 'Arylate Carbon Wood', 2600, 10, 'epic', 84, 68, 84, 88, '#c79c62', '#2a5bd7', '#13346f', '#5fd0ff'),
  W('w_highspeed', 'High-Speed Carbon Wood', 3600, 14, 'epic', 96, 46, 78, 90, '#8d6238', '#b01030', '#151515', '#ff2b4a'),
  W('w_pro', 'Professional Tournament Wood', 5200, 18, 'legendary', 91, 72, 92, 88, '#d8b377', '#d6a419', '#0f0f14', '#f4c430'),
];
const R = (id, name, price, level, rarity, speed, spin, control, grip, hardness, kind, color, sponge) => ({ id, cat: 'rubber', name, price, level, rarity, speed, spin, control, grip, hardness, kind, color, sponge });
export const RUBBERS = [
  R('r_beginner', 'Beginner Rubber', 0, 1, 'common', 38, 42, 78, 50, 38, 'inverted', '#c0202c', '#f3d27a'),
  R('r_allround', 'Allround Rubber', 220, 1, 'common', 52, 58, 74, 62, 42, 'inverted', '#c8141f', '#f0a93a'),
  R('r_offensive', 'Offensive Rubber', 700, 4, 'rare', 74, 72, 58, 74, 48, 'inverted', '#d01020', '#ffd34d'),
  R('r_tension', 'High-Tension Rubber', 1500, 8, 'epic', 90, 82, 52, 82, 50, 'inverted', '#e0142c', '#ff7fb0'),
  R('r_sticky', 'Sticky Rubber', 1300, 7, 'epic', 62, 96, 56, 98, 56, 'inverted', '#b30f1c', '#4aa3ff'),
  R('r_smooth', 'Smooth Rubber', 550, 3, 'rare', 64, 62, 72, 68, 44, 'inverted', '#d8322e', '#ffffff'),
  R('r_long', 'Long Pips', 800, 5, 'rare', 34, 26, 74, 30, 30, 'long', '#b5232c', '#e8c27a'),
  R('r_short', 'Short Pips', 750, 5, 'rare', 78, 42, 66, 48, 42, 'short', '#c91f2a', '#f0b85a'),
  R('r_anti', 'Anti-Spin Rubber', 600, 4, 'rare', 30, 12, 90, 10, 34, 'anti', '#9c2a2f', '#c9c9c9'),
];
const C = (cat, id, name, price, level, rarity, color, color2, pattern, extra) => ({ cat, id, name, price, level, rarity, color, color2, pattern, ...extra });
export const CLOTHES = [
  C('shirt', 's_basic', 'Club T-Shirt', 0, 1, 'common', '#1f6fe0', '#ffffff', 'plain'),
  C('shirt', 's_white', 'Classic Tee', 80, 1, 'common', '#eef2f8', '#1f4e8c', 'plain'),
  C('shirt', 's_stripes', 'Striped Tee', 140, 1, 'common', '#16325c', '#5fb4ff', 'stripes'),
  C('shirt', 's_hoops', 'Hoops Jersey', 220, 2, 'common', '#1d7a46', '#f2e205', 'hoops'),
  C('shirt', 's_sash', 'Sash Pro Jersey', 420, 3, 'rare', '#b3142a', '#ffffff', 'sash'),
  C('shirt', 's_chevron', 'Chevron Pro Jersey', 520, 5, 'rare', '#0f172e', '#ff7a1a', 'chevron'),
  C('shirt', 's_split', 'Split Pro Jersey', 560, 6, 'rare', '#5b21b6', '#f4c430', 'split'),
  C('shirt', 's_flames', 'Inferno Jersey', 1200, 9, 'epic', '#190b0b', '#ff5a1f', 'flames', { glow: '#ff4a10' }),
  C('shirt', 's_carbon', 'Carbon Jersey', 1300, 11, 'epic', '#23272f', '#ff3b3b', 'carbon'),
  C('shirt', 's_galaxy', 'Galaxy Jersey', 2400, 15, 'legendary', '#140a33', '#8d5bff', 'galaxy', { glow: '#5a2bff' }),
  C('shorts', 'p_black', 'Black Shorts', 0, 1, 'common', '#141a28', '#fff'),
  C('shorts', 'p_navy', 'Navy Shorts', 90, 1, 'common', '#1b3a73', '#fff'),
  C('shorts', 'p_white', 'White Shorts', 110, 1, 'common', '#e8edf5', '#111'),
  C('shorts', 'p_red', 'Crimson Shorts', 190, 3, 'rare', '#a3182a', '#fff'),
  C('shorts', 'p_gold', 'Gold Trim Shorts', 650, 9, 'epic', '#c9982a', '#111'),
  C('shoes', 'f_basic', 'Court Shoes', 0, 1, 'common', '#f5f7fb', '#ff7a1a'),
  C('shoes', 'f_blue', 'Blue Runners', 160, 1, 'common', '#2272e8', '#ffffff'),
  C('shoes', 'f_black', 'Stealth Grip', 320, 4, 'rare', '#15181f', '#36e07a'),
  C('shoes', 'f_red', 'Red Lightning', 480, 6, 'rare', '#dc2430', '#ffe14d'),
  C('shoes', 'f_gold', 'Golden Steps', 1500, 13, 'legendary', '#e3b22e', '#ffffff'),
  C('socks', 'k_white', 'White Socks', 0, 1, 'common', '#f2f5fa'),
  C('socks', 'k_black', 'Black Socks', 40, 1, 'common', '#1c2029'),
  C('socks', 'k_orange', 'Orange Socks', 70, 2, 'common', '#ff7a1a'),
  C('socks', 'k_neon', 'Neon Socks', 150, 5, 'rare', '#b8ff2e'),
  C('headband', 'h_none', 'No Headband', 0, 1, 'common', null),
  C('headband', 'h_white', 'White Headband', 60, 1, 'common', '#f7f9fc'),
  C('headband', 'h_red', 'Red Headband', 90, 2, 'common', '#d8202f'),
  C('headband', 'h_champ', 'Champion Headband', 520, 8, 'epic', '#f4c430'),
  C('wristband', 'b_none', 'No Wristband', 0, 1, 'common', null),
  C('wristband', 'b_white', 'White Wristbands', 50, 1, 'common', '#f7f9fc'),
  C('wristband', 'b_blue', 'Blue Wristbands', 80, 2, 'common', '#2a7bff'),
  C('wristband', 'b_gold', 'Gold Wristbands', 420, 8, 'epic', '#f4c430'),
  C('uniform', 'u_none', 'No Uniform', 0, 1, 'common', null),
  C('uniform', 'u_tour', 'Tour Uniform', 900, 6, 'rare', '#0d3b8c', '#ff7a1a', 'sash', { set: { shorts: '#0a2350', socks: '#ff7a1a', shoes: '#ffffff', shoes2: '#0d3b8c' } }),
  C('uniform', 'u_finals', 'Grand Finals Uniform', 1900, 12, 'epic', '#101014', '#f4c430', 'chevron', { set: { shorts: '#101014', socks: '#f4c430', shoes: '#101014', shoes2: '#f4c430' } }),
  C('uniform', 'u_robot', 'Robot Suit', 2600, 14, 'legendary', '#9fb0c4', '#26d9ff', 'carbon', { glow: '#0bb6e0', set: { shorts: '#7a8aa0', socks: '#26d9ff', shoes: '#4a5870', shoes2: '#26d9ff' } }),
  C('uniform', 'u_dragon', 'Dragon Master Outfit', 3400, 17, 'legendary', '#7a0f1c', '#ffcf3f', 'flames', { glow: '#ff5a00', set: { shorts: '#3b0710', socks: '#ffcf3f', shoes: '#ffcf3f', shoes2: '#7a0f1c' } }),
];
export const ACCESSORIES = [
  C('case', 'c_none', 'Plain Sleeve', 0, 1, 'common', '#4b5563', null, null, { bonus: 0, desc: 'No bonus' }),
  C('case', 'c_club', 'Club Case', 300, 3, 'rare', '#1f6fe0', null, null, { bonus: 0.05, desc: '+5% match coins' }),
  C('case', 'c_pro', 'Pro Hard Case', 1100, 9, 'epic', '#20242e', null, null, { bonus: 0.1, desc: '+10% match coins' }),
  C('case', 'c_gold', 'Champion Case', 3000, 16, 'legendary', '#f4c430', null, null, { bonus: 0.18, desc: '+18% match coins' }),
  C('ball', 'o_white', 'White Ball', 0, 1, 'common', '#ffffff', null, null, { skin: { base: '#ffffff', mark: '#1c4fa8' } }),
  C('ball', 'o_orange', 'Orange Ball', 60, 1, 'common', '#ff8a1f', null, null, { skin: { base: '#ff8a1f', mark: '#5a2400' } }),
  C('ball', 'o_half', 'Spin Trainer Ball', 180, 2, 'rare', '#ffffff', '#ff5a1f', null, { skin: { base: '#ffffff', mark: '#ff5a1f', pattern: 'half' } }),
  C('ball', 'o_neon', 'Neon Ball', 700, 7, 'epic', '#c6ff2e', null, null, { skin: { base: '#c6ff2e', mark: '#2a5a00', glow: '#a8ff00' } }),
  C('ball', 'o_galaxy', 'Galaxy Ball', 1800, 13, 'legendary', '#2a1260', null, null, { skin: { base: '#2a1260', mark: '#ffffff', pattern: 'galaxy', glow: '#7a4bff' } }),
  C('celebration', 'x_fist', 'Fist Pump', 0, 1, 'common', '#3aa0ff', null, null, { anim: 'fist' }),
  C('celebration', 'x_arms', 'Arms Up', 150, 2, 'common', '#ff8a2b', null, null, { anim: 'arms' }),
  C('celebration', 'x_bow', 'Respectful Bow', 260, 4, 'rare', '#41e08a', null, null, { anim: 'bow' }),
  C('celebration', 'x_plane', 'Airplane', 600, 7, 'epic', '#b06bff', null, null, { anim: 'airplane' }),
  C('celebration', 'x_spin', 'Spin Master', 1400, 12, 'legendary', '#ffcf3f', null, null, { anim: 'spin' }),
  C('effect', 'e_none', 'Clean Impact', 0, 1, 'common', '#dfe9ff', null, null, { fx: '#dfe9ff', n: 6 }),
  C('effect', 'e_spark', 'Sparks', 240, 3, 'rare', '#ffb52e', null, null, { fx: '#ffb52e', n: 14 }),
  C('effect', 'e_ice', 'Ice Burst', 650, 7, 'epic', '#7fe3ff', null, null, { fx: '#7fe3ff', n: 18 }),
  C('effect', 'e_plasma', 'Plasma', 1500, 14, 'legendary', '#d04bff', null, null, { fx: '#d04bff', n: 24 }),
  C('trail', 't_spin', 'Spin-Colour Trail', 0, 1, 'common', '#ff8a2b', '#35b6ff', null, { trail: 'spin' }),
  C('trail', 't_white', 'Pure White Trail', 120, 2, 'common', '#ffffff', null, null, { trail: '#ffffff' }),
  C('trail', 't_fire', 'Fire Trail', 700, 8, 'epic', '#ff4a1c', null, null, { trail: '#ff5a1c' }),
  C('trail', 't_rainbow', 'Rainbow Trail', 1700, 15, 'legendary', '#41e08a', '#ff5fa8', null, { trail: 'rainbow' }),
];
export const ALL_ITEMS = [...WOODS, ...RUBBERS, ...CLOTHES, ...ACCESSORIES];
export const ITEMS = Object.fromEntries(ALL_ITEMS.map((i) => [i.id, i]));
export const SHOP = {
  Woods: ['wood'], Rubbers: ['rubber'], Clothing: ['shirt', 'uniform', 'shorts', 'shoes', 'socks', 'headband', 'wristband'], Accessories: ['case', 'ball', 'celebration', 'effect', 'trail'],
};
export const CAT_NAMES = { wood: 'Racket woods', rubber: 'Rubbers', shirt: 'Shirts & jerseys', uniform: 'Uniforms & special outfits', shorts: 'Shorts', shoes: 'Shoes', socks: 'Socks', headband: 'Headbands', wristband: 'Wristbands', case: 'Racket cases', ball: 'Ball skins', celebration: 'Celebrations', effect: 'Racket effects', trail: 'Ball trails' };
export const RARITY = { common: '#8fa3bf', rare: '#3aa0ff', epic: '#b06bff', legendary: '#ffb52e' };
export const STARTER = { wood: 'w_beginner', fh: 'r_beginner', bh: 'r_beginner', shirt: 's_basic', shorts: 'p_black', shoes: 'f_basic', socks: 'k_white', headband: 'h_none', wristband: 'b_none', uniform: 'u_none', case: 'c_none', ball: 'o_white', celebration: 'x_fist', effect: 'e_none', trail: 't_spin' };

export const LOOKS = {
  skin: ['#f7cfae', '#f0c8a0', '#e0ac7a', '#c68642', '#8d5524', '#5c3a21'],
  hair: ['short', 'buzz', 'spiky', 'curly', 'long', 'ponytail', 'mohawk', 'bald'],
  hairColor: ['#1a1210', '#3b2314', '#7a4a22', '#c98f3c', '#e8d28a', '#b8361e', '#3a63ff', '#e9edf2'],
  face: ['classic', 'happy', 'focused', 'freckles', 'beard'],
  eyes: ['#4b2e19', '#1f6b3a', '#2b6fd6', '#4a5360'],
};
export const TINTS = [null, '#1f6fe0', '#d8202f', '#1d9a55', '#ff7a1a', '#7a3bff', '#111827', '#f2f5fa', '#ffcf3f', '#ff5fa8', '#12b5b0'];
/** Resolve a profile-like {equip, look, name} into what the 3D model and physics need. */
export function resolveOutfit(equip, tints = {}) {
  const g = (k) => ITEMS[equip[k]] || ITEMS[STARTER[k]], u = g('uniform'), t = (item, k) => (tints[k] ? { ...item, color: tints[k], sleeve: tints[k] } : item);
  const o = { shirt: t(g('shirt'), 'shirt'), shorts: t(g('shorts'), 'shorts'), shoes: t(g('shoes'), 'shoes'), socks: g('socks'), headband: g('headband'), wristband: g('wristband') };
  if (u?.set) { o.shirt = u; o.shorts = { color: u.set.shorts }; o.socks = { color: u.set.socks }; o.shoes = { color: u.set.shoes, color2: u.set.shoes2 }; }
  return o;
}
export const racketParts = (e) => ({ wood: ITEMS[e.wood], fh: ITEMS[e.fh], bh: ITEMS[e.bh] });
