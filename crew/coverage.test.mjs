import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedLineCoverage, currentRecords } from './coverage.mjs';

test('only changed, runnable lines that no test reached are reported', () => {
  const diff = '--- a/server/a.ts\n+++ b/server/a.ts\n@@ -3 +3,2 @@ fn\n-old\n+x\n+y\n@@ -9,0 +11 @@\n+z\n@@ -20,2 +22,0 @@\n-gone\n';
  const lcov = 'SF:server\\a.ts\nDA:3,0\nDA:4,2\nDA:5,0\nend_of_record\nSF:server\\a.ts\nDA:3,0\nend_of_record\n';
  assert.deepEqual(changedLineCoverage(diff, lcov), { total: 2, uncovered: ['server/a.ts:3'] });
  assert.deepEqual(changedLineCoverage(diff, ''), { total: 0, uncovered: [] });
});

test('coverage of a file that changed later is left out', () => {
  const a = 'TN:\nSF:server\\a.ts\nDA:3,1\nend_of_record\n';
  const b = 'TN:\nSF:server\\b.ts\nDA:1,1\nend_of_record\n';
  assert.equal(currentRecords(a + b, (f) => f === 'server/b.ts'), b);
  assert.equal(currentRecords('', () => true), '');
});
