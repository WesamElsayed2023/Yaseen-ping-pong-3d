import test from 'node:test';
import assert from 'node:assert/strict';
import { tr, missing } from '../src/ui/i18n.js';
import { ALL_ITEMS, CAT_NAMES, SHOP } from '../src/data/items.js';
import { ACHIEVEMENTS } from '../src/data/Profile.js';
import { BIND_NAMES, ASSIST } from '../src/data/settings.js';
import { SHOTS, SPINS, TECHNIQUES } from '../src/gameplay/shots.js';
import { DIFFICULTY, STYLES } from '../src/ai/profiles.js';
import { CAREER } from '../src/modes/career.js';
import { DRILLS } from '../src/modes/practice.js';
import { NAMES } from '../src/modes/opponents.js';
import { readFileSync } from 'node:fs';

test('every item, achievement, shot, opponent and drill has Arabic text', () => {
  const of = (o) => Object.values(o).flatMap((x) => [x.name, x.desc]), profile = readFileSync(new URL('../src/data/Profile.js', import.meta.url), 'utf8'), referee = readFileSync(new URL('../src/gameplay/Referee.js', import.meta.url), 'utf8');
  const all = [...ALL_ITEMS.flatMap((i) => [i.name, i.desc]), ...Object.values(CAT_NAMES), ...Object.keys(SHOP), ...of(ACHIEVEMENTS), ...Object.values(BIND_NAMES), ...of(ASSIST), ...of(SHOTS), ...of(SPINS), ...of(TECHNIQUES), ...of(DIFFICULTY), ...of(STYLES), ...CAREER.flatMap((c) => [c.name, c.league]), ...DRILLS.flatMap((d) => [d.name, d.desc, d.tip, d.need && `Good, but ${d.need}`]), ...NAMES, ...[...profile.matchAll(/\['\w+', '([^']+)', '\w+', \d+, \d+\]/g)].map((m) => m[1]), ...[...referee.matchAll(/'([A-Z][^']+)'/g)].map((m) => m[1])].filter(Boolean);
  missing.clear(); all.forEach(tr); assert.ok(all.length > 250); assert.deepEqual([...missing], []);
});
test('text with values is translated', () => {
  assert.equal(tr('Level 14 · 16 wins'), 'المستوى 14 · الفوز 16'); assert.equal(tr('Best of 3 · Medium'), 'الأفضل من 3 · متوسط'); assert.equal(tr('Raj scores'), 'نقطة لـراج'); assert.equal(tr('You need 250 more coins'), 'تحتاج إلى 250 عملة أخرى'); assert.equal(tr('Knocked out in the Final.'), 'خرجت من النهائي.');
});
