import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { stillOpen } from './scout-sonar.mjs';

const issue = (key, line) => ({ key, rule: 'typescript:S9383', component: 'me_app:server/a.ts', message: 'Handle it.', hash: createHash('md5').update(line.replace(/\s/g, '')).digest('hex') });
const open = (text, ...issues) => stillOpen(issues, () => text).map((h) => [h.id, h.line]);

test('a SonarQube bug counts as open until its call is handled, even when lines move', () => {
  const one = issue('k1', '  run();');
  assert.deepEqual(open('\n\n    run();\n', one), [['k1', 3]]);
  assert.deepEqual(open('run().catch(log);\n', one), []);
  const many = [issue('k1', 'send('), issue('k2', 'send(')];
  assert.deepEqual(open('send(\n  f(1)\n);\nsend(\n  2\n);', ...many), [['k1', 1], ['k2', 4]]);
  assert.deepEqual(open('send(\n  f(1)\n).catch(log);\nsend(\n  2\n);', ...many), [['k1', 4]]);
  assert.deepEqual(open('send(\n 1\n)\n  .catch(log);\nsend(\n  2\n).catch(log);', ...many), []);
});
