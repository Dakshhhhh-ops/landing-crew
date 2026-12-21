import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify, frozenBaseline, meetsDecision, normalise } from './compare.mjs';

const ok = (rows, state = {}) => ({ result: { status: 200, rows }, state, sql: ['a'] });
const all = (o, over = {}) => ({ production: o, old: o, new: o, patched: o, ...over });

test('a decided status is met only by a matching result status', () => {
  const decided = { status: 400 };
  assert.equal(meetsDecision(decided, { result: { status: 400 } }), true);
  assert.equal(meetsDecision(decided, { result: { status: 500 } }), false);
  assert.equal(meetsDecision(decided, {}), false);
});

test('identical outcomes are the same, even when the SQL differs', () => {
  const r = classify(all(ok([1]), { new: { ...ok([1]), sql: ['b'] } }));
  assert.deepEqual(r, { same: true, kind: null, causes: [], patchRestores: null, sqlSame: false });
});

test('different rows without an error are silent and blamed on TypeORM', () => {
  const r = classify(all(ok([1, 2]), { new: ok([1]) }));
  assert.deepEqual([r.same, r.kind, r.causes, r.patchRestores], [false, 'silent', ['typeorm'], true]);
});

test('a different database state counts, even when the response is equal', () => {
  assert.equal(classify(all(ok([1], { media: [1] }), { new: ok([1], { media: [] }) })).kind, 'silent');
});

test('a throw or a 5xx is loud, unless production already failed the same way', () => {
  assert.equal(classify(all(ok([1]), { new: { error: 'boom' } })).kind, 'loud');
  assert.equal(classify(all(ok([1]), { new: { result: { status: 500 } } })).kind, 'loud');
  assert.equal(classify(all({ error: 'boom' })).same, true);
});

test('a change already present on 0.3.31 with the new driver is the driver, not TypeORM', () => {
  const r = classify({ production: ok([1]), old: ok([2]), new: ok([2]), patched: ok([2]) });
  assert.deepEqual([r.causes, r.patchRestores], [['driver'], false]);
});

test('only timestamps from the run year are normalised', () => {
  assert.deepEqual(
    normalise({ a: '2026-12-19T01:02:03.000Z', b: '2026-12-19 01:02:03', c: '2024-01-01T00:00:00.000Z', d: undefined, e: '2026-12-19' }, 2026),
    { a: '<now>', b: '<now>', c: '2024-01-01T00:00:00.000Z', e: '2026-12-19' }
  );
});

test('the frozen answers are accepted only unchanged', () => {
  const text = readFileSync(new URL('./baseline.json', import.meta.url), 'utf8');
  assert.equal(frozenBaseline(text)['blocklist-add-duplicate'].result.status, 412);
  assert.doesNotThrow(() => frozenBaseline(`${text.trimEnd()}\r\n`));
  assert.throws(() => frozenBaseline(text.replace('"status":412', '"status":409')), /were changed/);
});
