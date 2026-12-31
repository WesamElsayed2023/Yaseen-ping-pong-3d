/** Guards the difficulty ladder as a person experiences it (real HumanController, imperfect timing). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cell } from '../scripts/humanBalance.js';

const easy = cell('novice', 'easy', 6), hard = cell('novice', 'hard', 6), expert = cell('novice', 'expert', 6), avg = cell('average', 'medium', 4);
test('a novice usually wins on Easy', () => assert.ok(easy.wins >= 4 && easy.share > 0.55, `${easy.wins}/6, ${easy.share}`));
test('Easy still wins some points', () => assert.ok(easy.share < 0.9, String(easy.share)));
test('a novice struggles on Hard and is outclassed on Expert', () => { assert.ok(hard.share < 0.42, String(hard.share)); assert.ok(expert.share < 0.25, String(expert.share)); });
test('an average player beats Medium but not by a whitewash', () => assert.ok(avg.share > 0.52 && avg.share < 0.88, String(avg.share)));
test('every match finishes', () => assert.ok([easy, hard, expert].every((c) => c.fin === 6) && avg.fin === 4));
