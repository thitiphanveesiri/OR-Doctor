import test from 'node:test';
import assert from 'node:assert/strict';
import { withHairCounts } from './types.js';

test('old default list becomes 1-4 Hair, Partial, อื่นๆ; Transaction goes; ids stay', () => {
  const old = ['One Hair', 'Two Hair', '3–4 Hair', 'Partial', 'Transaction'].map((n, id) => ({ id, n, on: true }));
  const out = withHairCounts(old);
  assert.deepEqual(out.map((t) => [t.id, t.n, t.h]), [[0, '1-Hair', 1], [1, '2-Hair', 2], [2, '3-Hair', 3], [5, '4-Hair', 4], [3, 'Partial', undefined], [6, 'อื่นๆ', undefined]]);
  assert.deepEqual(withHairCounts(out), out); // saving the admin list and reading it back changes nothing
});

test('a name the admin chose is kept', () => {
  const out = withHairCounts([{ id: 0, n: 'เส้นเดี่ยว', on: true, h: 1 }, { id: 1, n: 'Two Hair', on: true, h: 2 }]);
  assert.deepEqual(out.map((t) => t.n), ['เส้นเดี่ยว', '2-Hair', 'อื่นๆ']);
});
