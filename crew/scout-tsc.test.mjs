import assert from 'node:assert/strict';
import { test } from 'node:test';
import { differences } from './behaviour/compare.mjs';
import { parseErrors } from './scout-tsc.mjs';

test('TypeScript errors become work items that keep their id when lines move', () => {
  const at = (n) => `server\\a.ts(${n},5): error TS2339: Property 'exist' does not exist.\n`;
  const [hit, ...rest] = parseErrors(`${at(3)}${at(9)}\nnoise\n`);
  assert.equal(rest.length, 0);
  assert.deepEqual([hit.file, hit.line, hit.symbol], ['server/a.ts', 3, 'TS2339']);
  assert.match(hit.problem, /Also on line 9/);
  assert.equal(parseErrors(at(20))[0].id, hit.id);
});

test('scenarios with the same symptom share a group; others do not', () => {
  const lost = (n) => [{ result: { body: { requests: Array(n).fill({ seasons: [{ id: 1 }] }) } } }, { result: { body: { requests: Array(n).fill({ seasons: [{}] }) } } }];
  assert.equal(differences(...lost(1)).group, differences(...lost(3)).group);
  const status = differences({ result: { status: 412 } }, { result: { status: 409 } });
  assert.deepEqual([status.old, status.new], ['result.status = 412', 'result.status = 409']);
  assert.notEqual(status.group, differences(...lost(1)).group);
});
