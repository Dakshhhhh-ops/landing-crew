// Pull-the-plug: SIGKILL the night while Tirion works on batch 2, start it again,
// and check that batch 1 is not redone, nothing is committed twice, and the night finishes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

test('a night killed mid-batch resumes without redoing or re-committing finished batches', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-night-'));
  const repo = join(dir, 'repo');
  cpSync(join(here, 'test-fixture'), repo, { recursive: true });
  writeFileSync(join(repo, 'src', 'other.ts'), "import { exist } from 'fakeorm';\nexport const ok = exist();\n");
  const g = (a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' });
  g(['init', '-q']); g(['add', '-A']); g(['commit', '-qm', 'fixture']);

  const tirionLog = join(dir, 'tirion-calls.jsonl');
  const runs = join(dir, 'runs');
  const tsc = `"${process.execPath}" "${join(here, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const args = [join(here, 'night.mjs'), '--repo', repo, '--night', 'night0', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', runs, '--batch-size', '1', '--guide', join(here, 'test-fixture', 'fakeorm-guide.json')];
  const env = { ...process.env, TIRION_CMD: `${process.execPath}|${join(here, 'test-fixture', 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: tirionLog };

  // 1. run until batch 2 is in Tirion's hands, then pull the plug
  const child = spawn(process.execPath, args, { env: { ...env, FAKE_TIRION_HANG: 'b02' }, stdio: 'ignore' });
  for (const t0 = Date.now(); !lines(tirionLog).some((c) => c.batch === 'b02'); ) {
    assert.ok(Date.now() - t0 < 60_000, 'night never reached batch 2');
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill('SIGKILL');
  await new Promise((r) => child.once('exit', r));
  const saved = JSON.parse(readFileSync(join(runs, 'night0', 'checkpoint.json'), 'utf8')).checkpoint;
  assert.ok(saved.completedNodeIds.includes('land_b01'), 'batch 1 was landed before the kill');
  assert.ok(!saved.completedNodeIds.includes('migrate_b02'));

  // 2. same command again: resumes and finishes
  const resumed = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
  assert.equal(resumed.status, 0, resumed.stdout + resumed.stderr);
  assert.doesNotMatch(resumed.stderr, /OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT/, 'Omega has a durable tool journal');

  const calls = lines(tirionLog);
  assert.equal(calls.filter((c) => c.batch === 'b01').length, 1, 'batch 1 was not sent to Tirion again');
  const b02 = calls.filter((c) => c.batch === 'b02');
  assert.deepEqual(b02.map((c) => c.resumed), [false, true], 'batch 2 was in flight at the kill: its Tirion session is resumed, not started again');

  const log = lines(join(runs, 'night0', 'log.jsonl'));
  assert.equal(log.filter((l) => l.event === 'scout.planned').length, 1, 'planned once');
  assert.equal(log.filter((l) => l.event === 'night.resumed').length, 1);

  const commits = g(['log', '--format=%B']).stdout;
  const report = readFileSync(join(runs, 'night0', 'morning-report.md'), 'utf8');
  assert.equal(commits.match(/Landing-Crew-Batch: night0\/b01/g)?.length, 1, report);
  assert.equal(commits.match(/Landing-Crew-Batch: night0\/b02/g)?.length, 1);
  assert.match(commits, /Tirion-Session: sess_fakeb01/);
  assert.match(commits, /Tirion-Session: sess_fakeb02/);
  assert.match(readFileSync(join(runs, 'night0', 'morning-report.md'), 'utf8'), /Fixed and committed: 3 uses in 2 batches/);
  assert.equal(g(['status', '--porcelain']).stdout.trim(), '', 'working tree is clean');
});
