import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const PRELOAD = join(import.meta.dirname, 'fast-tests.cjs').replaceAll('\\', '/'); // NODE_OPTIONS reads a backslash as an escape

test('fast-tests runs test files side by side, each with its own data folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fast-tests-'));
  // each file records when it ran and which folder it got
  for (const n of [1, 2, 3]) {
    writeFileSync(join(dir, `f${n}.test.mjs`), `import { test } from 'node:test'; import { appendFileSync } from 'node:fs';
test('t${n}', async () => { const start = Date.now(); await new Promise((r) => setTimeout(r, 1500));
  appendFileSync(${JSON.stringify(join(dir, 'seen.txt'))}, JSON.stringify({ start, end: Date.now(), dir: process.env.APP_DIR }) + '\\n'); });`);
  }
  writeFileSync(join(dir, 'runner.mjs'), `import { run } from 'node:test'; import { spec } from 'node:test/reporters';
run({ files: ${JSON.stringify([1, 2, 3].map((n) => join(dir, `f${n}.test.mjs`)))} }).compose(spec).pipe(process.stdout);`);
  const { NODE_TEST_CONTEXT, ...outside } = process.env; // as if started from a shell, not from inside this test run
  const r = spawnSync(process.execPath, [join(dir, 'runner.mjs')], {
    encoding: 'utf8', env: { ...outside, NODE_OPTIONS: `--require "${PRELOAD}"`, TEST_FILES_AT_ONCE: '3', TEST_PRIVATE_DIR: 'APP_DIR' },
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const seen = readFileSync(join(dir, 'seen.txt'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(seen.length, 3);
  assert.equal(new Set(seen.map((s) => s.dir)).size, 3, 'each file has its own folder');
  assert.ok(seen.every((s) => s.dir), 'folder is set');
  assert.ok(Math.max(...seen.map((s) => s.start)) < Math.min(...seen.map((s) => s.end)), 'they overlapped in time');
});
