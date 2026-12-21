import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentile, queryCounts } from './speed.mjs';

test('percentiles take a measured value and sort by number', () => {
  const values = [100, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  assert.equal(percentile(values, 0.5), 5);
  assert.equal(percentile(values, 0.95), 100);
  assert.equal(values[0], 100);
});

test('queries are counted for each scenario', () => {
  assert.deepEqual(queryCounts({ a: { sql: ['x', 'y'] } }, { a: { sql: ['x'] } }), [{ id: 'a', before: 2, after: 1 }]);
});
