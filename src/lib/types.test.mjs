import test from 'node:test';
import assert from 'node:assert/strict';
import { withHairCounts } from './types.js';

test('splits 3-4 hair once, keeping ids', () => {
  const old = ['One Hair', 'Two Hair', '3–4 Hair', 'Partial', 'Transaction'].map((n, id) => ({ id, n, on: true }));
  const out = withHairCounts(old);
  assert.deepEqual(out.map((t) => [t.id, t.n, t.h]), [[0, 'One Hair', 1], [1, 'Two Hair', 2], [2, '3 Hair', 3], [5, '4 Hair', 4], [3, 'Partial', undefined], [4, 'Transaction', undefined]]);
  assert.deepEqual(withHairCounts(out), out);
});
