import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUARD } from './night.mjs';

test('GUARD matches invalidWhereValuesBehavior ignore and NOSONAR', () => {
  assert.match('+    undefined: \'ignore\',', GUARD);
  assert.match('+    null: "ignore",', GUARD);
  assert.match('+// NOSONAR', GUARD);
});

test('GUARD does not match safe values or other lines', () => {
  assert.doesNotMatch('+    undefined: \'throw\',', GUARD);
  assert.doesNotMatch('+  const ignore = undefined;', GUARD);
  assert.doesNotMatch('+    if (!req.body.username) {', GUARD);
});
