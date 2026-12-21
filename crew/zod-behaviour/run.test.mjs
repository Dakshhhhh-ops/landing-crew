import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cases } from './cases.mjs';
import { kindOf } from './run.mjs';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('a refusal that only changes its text is wording, everything else is behaviour', () => {
  const refused = (text) => ({ refused: true, text, sent: [] });
  const ok = (value) => ({ refused: false, text: 'ok', sent: [['call', value]] });
  assert.equal(kindOf(refused('a'), refused('a')), null);
  assert.equal(kindOf(refused('a'), refused('b')), 'wording');
  assert.equal(kindOf(ok(1), refused('b')), 'behaviour');
  assert.equal(kindOf(refused('a'), ok(1)), 'behaviour');
  assert.equal(kindOf(ok(1), ok(2)), 'behaviour');
});

test('the Zod 3 baseline is the frozen one and covers every case once', () => {
  const text = read('zod3.json');
  assert.equal(createHash('sha256').update(text).digest('hex'), read('zod3.json.sha256').split(' ')[0]);
  assert.deepEqual(Object.keys(JSON.parse(text).calls), cases.map((c) => c.id));
});
