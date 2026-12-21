import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const check = (dir) => spawnSync(process.execPath, [join(root, 'evaluation', 'check-claims.mjs'), dir], { encoding: 'utf8' });

test('the README matches the published runs, and a changed README or log does not', (t) => {
  const ok = check(root);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);

  const dir = mkdtempSync(join(tmpdir(), 'claims-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const n of ['shift2-deprecations', 'shift2-compile-errors', 'shift2-behaviour', 'shift2-sonar-bugs']) {
    for (const f of ['plan.json', 'log.jsonl']) cpSync(join(root, 'runs', n, f), join(dir, 'runs', n, f));
  }
  for (const f of ['runs/shift2/night-shift.log', 'runs/planted-bugs/results.json']) cpSync(join(root, f), join(dir, f));
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  writeFileSync(join(dir, 'README.md'), readme.replace(/\d+ of the (\d+) were sent back/, '3 of the $1 were sent back'));
  const lie = check(dir);
  assert.equal(lie.status, 1);
  assert.match(lie.stdout, /MISMATCH {2}batches sent back/);

  writeFileSync(join(dir, 'README.md'), readme);
  const log = join(dir, 'runs/shift2-behaviour/log.jsonl');
  writeFileSync(log, readFileSync(log, 'utf8').split('\n').filter((l) => !l.includes('"land.committed"')).join('\n'));
  assert.match(check(dir).stdout, /MISMATCH {2}batches landed/);
});
