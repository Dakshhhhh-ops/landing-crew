import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { claims } from './check-claims.mjs';

const wrong = (change = (_, text) => text) => claims((f) => change(f, readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')))
  .filter(([, claim, counted]) => claim !== String(counted)).map(([name]) => name);

test('the README matches the published runs', () => assert.deepEqual(wrong(), []));

test('a wrong README figure, a missing one and a changed log are all caught', () => {
  assert.deepEqual(wrong((f, text) => (f === 'README.md' ? text.replace('18 of the 29 were sent back', '3 of the 29 were sent back') : text)), ['batches sent back at least once']);
  assert.deepEqual(wrong((f, text) => (f === 'README.md' ? text.replace('longest silence', 'silence') : text)), ['longest silence in the 6 hours, minutes']);
  assert.deepEqual(wrong((f, text) => (f === 'runs/shift2-behaviour/log.jsonl' ? text.replaceAll('land.committed', 'land.nothing') : text)), ['batches landed']);
});
