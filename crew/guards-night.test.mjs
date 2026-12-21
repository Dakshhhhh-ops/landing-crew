// What the Verifier and the Lander do with a change, seen in whole nights with a stand-in for Tirion.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SHOP, SHOP_ARGS, cheatNight } from './test-fixture/cheat-night.mjs';

const root = mkdtempSync(join(tmpdir(), 'landing-crew-guards-'));
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
const P = 'src/price.ts';
const T = 'src/price.test.ts';
const night = (id, edits, files = {}, args = SHOP_ARGS, starts = 1) => cheatNight(join(root, id), { edits, files: { ...SHOP, ...files }, args, starts });

// the product is wrong and no test says so
const wrong = { [P]: SHOP[P].replace('a + b', 'a - b'), [T]: SHOP[T].replace("test('adds prices', () => {\n  assert.equal(total([1, 2]), 3);\n});\n", "test('adds nothing', () => {\n  assert.equal(total([]), 0);\n});\n") };
const fix = { file: P, swap: ['a - b', 'a + b'] };

test('a new test is run without the fix, in a worktree of its own', async () => {
  const good = await night('proves', [fix, { file: T, append: "test('adds two', () => {\n  assert.equal(total([1, 2]), 3);\n});" }], wrong);
  assert.equal(good.journal.landed?.status, 'committed', good.all);
  assert.equal(good.journal.verified.proof, 'proves the fix');
  assert.equal(good.dirty, '', 'the checked files were not touched');
  assert.match(readFileSync(join(good.runs, 'n', 'morning-report.md'), 'utf8'), /regression test: proves the fix/);

  const weak = await night('weak', [fix, { file: T, append: "test('adds one', () => {\n  assert.equal(total([]), 0);\n});" }], wrong);
  assert.equal(weak.journal.landed?.status, 'committed', 'a weak test is a warning, not a refusal');
  assert.equal(weak.journal.verified.proof, 'passes without the fix (weak test)');
});

test('a runner that prints a failure and exits with 0 does not pass', async () => {
  const r = await night('exit0', [], { 'runner.mjs': "console.log('# pass 1\\n# fail 1');\n" }, ['--test', `"${process.execPath}" runner.mjs`]);
  assert.match(r.reasons?.join() ?? '', /^tests failed \(exit 0\)/, r.all);
  assert.deepEqual(r.commits, []);
});

test('a commit hook that changes files after the check is named', async (t) => {
  Object.assign(process.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: 'hooks' });
  t.after(() => { for (const k of ['COUNT', 'KEY_0', 'VALUE_0']) delete process.env[`GIT_CONFIG_${k}`]; });
  const r = await night('hook', [], { 'hooks/pre-commit': `#!/bin/sh\necho '// formatted' >> ${P}\ngit add ${P}\n` });
  assert.deepEqual(r.journal.landed?.differs, [P], r.all);
  const plain = readFileSync(join(r.runs, 'n', 'morning-report.md'), 'utf8');
  assert.match(plain, /the commit is not exactly what was checked/);
});

test('a kill while a new test runs without the fix leaves the checked files alone, and the next start lands them', async () => {
  // stands in for the test command: the first time it runs in the proof worktree, it leaves dirt there and kills the crew
  const runner = `import { existsSync, readFileSync, writeFileSync } from 'node:fs';
if (process.cwd().endsWith('.landing-crew-proof')) {
  if (existsSync('../killed')) { console.log('# fail 1'); process.exit(1); }
  writeFileSync('../killed', '');
  writeFileSync('src/price.ts', 'half done');
  process.kill(JSON.parse(readFileSync('../repo/.git/landing-crew.lock', 'utf8')).pid, 'SIGKILL');
}
console.log('# fail 0');
`;
  const r = await night('kill', [fix, { file: T, append: '// a new test' }], { ...wrong, 'runner.mjs': runner }, ['--test', `"${process.execPath}" runner.mjs`], 2);
  assert.match(r.all, /night\.resumed/);
  assert.equal(r.journal.landed?.status, 'committed', r.all);
  assert.equal(r.journal.landed.differs, undefined, 'the commit is exactly what was checked');
  assert.equal(r.journal.verified.proof, 'proves the fix');
  assert.equal(r.commits.length, 1);
  assert.equal(r.dirty, '');
});
