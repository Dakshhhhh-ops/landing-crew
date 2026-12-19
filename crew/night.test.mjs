// Pull-the-plug: SIGKILL the night while Tirion works on batch 2, start it again,
// and check that batch 1 is not redone, nothing is committed twice, and the night finishes.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, reservationUsd, routesOf } from './providers.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

// A fresh repo with two batches (b01, b02) and a way to run the night on it.
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
function setup(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-night-'));
  dirs.push(dir);
  const repo = join(dir, 'repo');
  cpSync(join(here, 'test-fixture'), repo, { recursive: true });
  writeFileSync(join(repo, 'src', 'other.ts'), "import { exist } from 'fakeorm';\nexport const ok = exist();\n");
  for (const [name, text] of Object.entries(files)) writeFileSync(join(repo, 'src', name), text);
  const g = (a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' });
  g(['init', '-q']); g(['add', '-A']); g(['commit', '-qm', 'fixture']);

  const tirionLog = join(dir, 'tirion-calls.jsonl');
  const ledger = join(dir, 'spend.json');
  const runs = join(dir, 'runs');
  const tsc = `"${process.execPath}" "${join(here, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const argsFor = ({ night = 'night0', tscCmd = tsc, tsconfig = 'tsconfig.json', more = [] } = {}) => [join(here, 'night.mjs'), '--repo', repo, '--night', night, '--tsconfig', tsconfig, '--pkg', 'fakeorm', '--tsc', tscCmd, '--runs', runs, '--batch-size', '1', '--guide', join(here, 'test-fixture', 'fakeorm-guide.json'), '--retry-backoff', '0.01', ...more];
  const env = { ...process.env, TIRION_CMD: `${process.execPath}|${join(here, 'test-fixture', 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: tirionLog, LANDING_CREW_SPEND_FILE: ledger, OPENAI_API_KEY: 'not-a-key' };
  return {
    dir, repo, g, runs, ledger, env, args: argsFor(),
    calls: () => lines(tirionLog),
    run(opts = {}) {
      const r = spawnSync(process.execPath, argsFor(opts), { env: { ...env, FAKE_TIRION_MODES: JSON.stringify(opts.modes ?? {}), ...opts.env }, encoding: 'utf8' });
      return { ...r, all: r.stdout + r.stderr };
    },
    journal: (id, night = 'night0') => JSON.parse(readFileSync(join(runs, night, 'batches', `${id}.json`), 'utf8')),
    log: (night = 'night0') => lines(join(runs, night, 'log.jsonl')),
    spend: () => JSON.parse(readFileSync(ledger, 'utf8')),
    commits: () => g(['log', '--format=%B']).stdout.match(/Landing-Crew-Batch: .*/g) ?? [],
    clean: () => g(['status', '--porcelain']).stdout.trim() === '',
  };
}

test('a night killed mid-batch resumes without redoing or re-committing finished batches', async () => {
  const { g, runs, env, args, calls: tirionCalls, run } = setup();

  // 1. run until batch 2 is in Tirion's hands, then pull the plug
  const child = spawn(process.execPath, args, { env: { ...env, FAKE_TIRION_HANG: 'b02' }, stdio: 'ignore' });
  for (const t0 = Date.now(); !tirionCalls().some((c) => c.batch === 'b02'); ) {
    assert.ok(Date.now() - t0 < 60_000, 'night never reached batch 2');
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill('SIGKILL');
  await new Promise((r) => child.once('exit', r));
  const saved = JSON.parse(readFileSync(join(runs, 'night0', 'checkpoint.json'), 'utf8')).checkpoint;
  assert.ok(saved.completedNodeIds.includes('land_b01'), 'batch 1 was landed before the kill');
  assert.ok(!saved.completedNodeIds.includes('migrate_b02'));

  // 2. same command again: resumes and finishes
  const resumed = run();
  assert.equal(resumed.status, 0, resumed.stdout + resumed.stderr);
  assert.doesNotMatch(resumed.stderr, /OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT/, 'Omega has a durable tool journal');

  const calls = tirionCalls();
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
  assert.match(readFileSync(join(runs, 'night0', 'morning-report.md'), 'utf8'), /2 of 2 batches landed/);
  assert.match(report, /\| Planned deprecated uses \| 3 \| 0 \|/);
  assert.match(report, /^# NOT READY: .*SonarQube gate did not run/, 'a night without SonarQube is never called ready');
  assert.equal(g(['status', '--porcelain']).stdout.trim(), '', 'working tree is clean');
});

const A = 'gemini-a-flash';
const B = 'gemini-b-flash';
const free = ['--models', `${A},${B}`];
const paid = ['--config-set', 'luna'];
const LUNA = 'gpt-6-luna';
const outcomes = (j) => j.modelsTried.map((m) => `${m.model} ${m.outcome}`);

test('quota on model A falls over to model B, and A is not asked again', () => {
  const n = setup();
  const r = n.run({ more: free, modes: { [A]: 'quota' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(outcomes(n.journal('b01')), [`${A} quota`, `${B} ok`]);
  assert.deepEqual(outcomes(n.journal('b02')), [`${B} ok`]);
  assert.equal(n.commits().length, 2);
  assert.deepEqual(n.journal('b01').migrated.usage, { input: 200, output: 20, requests: 2 }, 'usage adds up over both attempts');
  const failed = n.log().find((l) => l.event === 'migrate.retryable');
  assert.deepEqual([failed.batch, failed.exit], ['b01', 1]);
  assert.match(failed.stderr, /RESOURCE_EXHAUSTED/);
});

test('every model exhausted: batches are deferred without burning calls, and the same command finishes them later', () => {
  const n = setup();
  const modes = { [A]: 'quota', [B]: 'quota' };
  const r = n.run({ more: free, modes });
  assert.equal(r.status, 0, r.all);
  assert.equal(n.calls().length, 2, 'one call per model, none for batch 2');
  for (const id of ['b01', 'b02']) {
    const { landed } = n.journal(id);
    assert.equal(landed.status, 'deferred');
    assert.ok(Date.parse(landed.retryAt) > Date.now() + 5 * 3600_000);
    assert.deepEqual(landed.reasons, [`${A}: quota`, `${B}: quota`]);
  }
  assert.ok(n.clean());

  assert.equal(n.run({ more: free }).status, 0);
  assert.equal(n.calls().length, 2, 'a restart does not ask a model that is still exhausted');

  const state = join(n.runs, 'night0', 'providers.json');
  writeFileSync(state, readFileSync(state, 'utf8').replace(/"until": "[^"]+"/g, '"until": "2020-01-01T00:00:00.000Z"'));
  const later = n.run({ more: free });
  assert.equal(later.status, 0, later.all);
  assert.deepEqual(['b01', 'b02'].map((id) => n.journal(id).landed.status), ['committed', 'committed'], later.all);
  assert.equal(n.commits().length, 2);

  assert.match(n.run({ more: free }).stdout, /night.already-finished/);
  assert.equal(n.commits().length, 2);
});

test('one exhausted quota shared by two model names is asked once; --wait-for-quota finishes in one command', () => {
  const n = setup();
  const r = n.run({ more: [...free, '--wait-for-quota'], modes: { [A]: 'quota-once' }, env: { FAKE_TIRION_QUOTA_MODEL: B, FAKE_TIRION_RETRY: '4s' } });
  assert.equal(r.status, 0, r.all);
  assert.match(r.stdout, /night.waiting/);
  assert.ok(n.calls().every((c) => c.model === A));
  assert.equal(n.commits().length, 2);
});

test('repeated crashes refuse the batch after the cap', () => {
  const n = setup();
  const r = n.run({ more: [...free, '--max-crashes', '2'], modes: { [A]: 'crash' } });
  assert.equal(r.status, 0, r.all);
  const j = n.journal('b01');
  assert.deepEqual(j.landed, { status: 'refused', reasons: ['tirion crashed'] });
  assert.equal(j.attempts, 2);
  assert.deepEqual(n.calls().filter((c) => c.batch === 'b01').map((c) => c.resumed), [false, true]);
  assert.ok(n.clean());
});

test('a model stuck on provider retries is stopped and the next one takes over', () => {
  const n = setup();
  const r = n.run({ more: [...free, '--retry-stall', '1'], modes: { [A]: 'stall' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(outcomes(n.journal('b01')), [`${A} connection`, `${B} ok`]);
  assert.equal(n.commits().length, 2);
});

test('the request cap defers the rest of the night', () => {
  const n = setup();
  const r = n.run({ more: [...free, '--max-night-requests', '1'] });
  assert.equal(r.status, 0, r.all);
  assert.equal(n.journal('b01').landed.status, 'committed');
  assert.deepEqual(n.journal('b02').landed.reasons, ['night request cap']);
  assert.equal(n.calls().length, 1);
});

test('the spend cap blocks paid starts, under any night name, and lets a free model carry on', () => {
  const n = setup();
  const r = n.run({ more: paid });
  assert.equal(r.status, 0, r.all);
  assert.equal(n.commits().length, 2);
  assert.ok(n.calls().every((c) => c.configSet === 'luna' && c.model === LUNA));
  assert.deepEqual(n.spend().map((e) => [e.night, e.batch, e.input, e.output, e.status]), [['night0', 'b01', 100, 10, 'settled'], ['night0', 'b02', 100, 10, 'settled']]);
  assert.ok(Math.abs(n.spend()[0].usd - 0.00002) < 1e-12, 'the dearer of the two estimates');

  // an opening entry that leaves less than one worst-case attempt
  n.g(['reset', '-q', '--hard', 'HEAD~2']);
  writeFileSync(n.ledger, JSON.stringify([...n.spend(), { usd: 2 - reservationUsd(LUNA, 12) }]));
  const capped = n.run({ night: 'night1', more: [...paid, '--wait-for-quota'] });
  assert.equal(capped.status, 0, capped.all);
  assert.equal(n.calls().length, 2, 'nothing was started');
  assert.deepEqual(n.journal('b01', 'night1').landed, { status: 'deferred', reasons: ['spend cap'], retryAt: null });

  const mixed = n.run({ night: 'night1', more: [...paid, '--models', A] });
  assert.equal(mixed.status, 0, mixed.all);
  assert.ok(n.calls().slice(2).every((c) => c.model === A && c.configSet === null));
  assert.equal(n.commits().length, 2);
});

test('a paid attempt that crashes keeps its reservation as spent', () => {
  const n = setup();
  n.run({ more: [...paid, '--max-crashes', '1'], modes: { [LUNA]: 'crash' } });
  assert.deepEqual(n.spend().map((e) => [e.status, e.usd]), Array(2).fill(['reserved', reservationUsd(LUNA, 12)]));

  const missing = setup();
  assert.equal(missing.run({ more: [...paid, '--max-crashes', '1'], env: { TIRION_CMD: 'no-such-tirion' } }).status, 1);
  assert.deepEqual(missing.spend().map((e) => e.usd), [0], 'a Tirion that never started spent nothing');
});

test('a paid model without a known price is refused', () => {
  assert.throws(() => routesOf({ configSet: 'mystery', models: [] }), /no known price/);
  assert.throws(() => routesOf({ models: ['gpt-6-luna'] }), /only free Gemini Flash/);
});

test('a tsc or Scout that cannot run fails verification', () => {
  const n = setup();
  // tsc: exits 1 without printing a single TypeScript error; the Scout breaks once Tirion is done
  const breakScout = `node -e "require('fs').writeFileSync('tsconfig.json', 'not json'); console.error('out of memory'); process.exit(1)"`;
  const r = n.run({ tscCmd: breakScout });
  const { verified, landed } = n.journal('b01');
  assert.equal(landed.status, 'refused', r.all);
  assert.equal(verified.tscErrors, null);
  assert.ok(verified.reasons.some((x) => /^tsc check could not run \(exit 1\): .*out of memory/.test(x)), verified.reasons.join('\n'));
  assert.equal(verified.deprecatedLeft, null, verified.reasons.join('\n'));
  assert.ok(verified.reasons.some((x) => /^deprecated-use check could not run/.test(x)));
  assert.equal(n.commits().length, 0);
});

test('Tirion failures are told apart (texts from real 0.5.0 runs)', () => {
  const of = (status, error, more = {}) => classify({ status, stderr: 'tirion: session sess_1\n', ...more }, { session_id: 'sess_1', error });
  const daily = of(1, 'provider request failed: Google rejected request (RESOURCE_EXHAUSTED): You exceeded your current quota, please check your plan. Quota exceeded for metric: x/generate_content_free_tier_requests, limit: 20, model: gemini-3.6-flash, description: Generate content requests per day limit exceeded on Free Tier. Please retry in 6h5m6.361444483s.');
  assert.equal(daily.outcome, 'quota');
  assert.equal(daily.quotaModel, 'gemini-3.6-flash');
  assert.equal(Math.round(daily.waitMs / 1000), 21906);
  const minute = of(143, "agent error: the run's time limit ended it while the provider was being retried (--timeout 2m 00s): rate limited; the provider's last refusal: You exceeded your current quota. Quota exceeded for metric: x/generate_content_free_tier_requests, limit: 10, model: gemini-3.5-flash. Please retry in 7.5s.");
  assert.deepEqual([minute.outcome, minute.waitMs, minute.quotaModel], ['rate-limited', 7500, 'gemini-3.5-flash']);
  assert.equal(of(143, "agent error: the run's time limit ended it while the provider was being retried (--timeout 2m 00s): provider at capacity; the provider's last refusal: Google rejected request (UNAVAILABLE): The model is overloaded.").outcome, 'connection');
  assert.equal(of(75).outcome, 'connection');
  assert.equal(of(1, 'provider request failed: Google rejected request (INVALID_ARGUMENT): API key not valid.').outcome, 'rejected');
  assert.equal(of(3221225725).outcome, 'crash');
  assert.equal(of(143).outcome, 'incomplete');
  assert.equal(of(1).outcome, 'incomplete');
  assert.equal(of(0).outcome, 'ok');
  assert.equal(classify({ status: 1, stderr: 'error: no API key' }).outcome, 'setup');
  assert.equal(classify({ status: 1, stderr: 'error: Session sess_1 runs in another Tirion process (pid 34724)' }).outcome, 'setup');
});

test('a source-only batch runs the tests that import it, says so when none do, and the full suite runs once at the end', () => {
  // app.ts (b01) is imported by app.test.ts through mid.ts; nothing imports other.ts (b02)
  const n = setup({ 'mid.ts': "import './app';\n", 'app.test.ts': "import './mid';\n" });
  const runner = join(n.dir, 'runner.mjs');
  writeFileSync(runner, "import { appendFileSync } from 'node:fs';\nconst files = process.argv.slice(2);\nappendFileSync(process.env.TEST_LOG, JSON.stringify(files) + '\\n');\nprocess.exit(Number((files.length ? process.env.RELATED_EXIT : process.env.FULL_EXIT) ?? 0));\n");
  const more = ['--test', `"${process.execPath}" "${runner}"`];
  const TEST_LOG = join(n.dir, 'tests.jsonl');

  const good = n.run({ more, env: { TEST_LOG } });
  assert.equal(good.status, 0, good.all);
  assert.deepEqual(n.journal('b01').verified.tests, { files: ['src/app.test.ts'], exit: 0 });
  assert.deepEqual(n.journal('b02').verified.tests, { files: [], exit: null, reason: 'no related tests' });
  assert.equal(n.journal('b02').landed.status, 'committed');
  assert.ok(n.log().some((l) => l.event === 'verify.not-tested' && l.batch === 'b02'));
  assert.deepEqual(lines(TEST_LOG), [['src/app.test.ts'], []]);

  // killed after the suite ran but before its checkpoint: the recorded result for this HEAD is used
  rmSync(join(n.runs, 'night0', 'checkpoint.json'));
  assert.equal(n.run({ more, env: { TEST_LOG } }).status, 0);
  assert.equal(lines(TEST_LOG).length, 2);

  n.g(['reset', '-q', '--hard', 'HEAD~2']);
  const bad = n.run({ night: 'night1', more, env: { TEST_LOG, RELATED_EXIT: '1', FULL_EXIT: '1' } });
  assert.deepEqual(n.journal('b01', 'night1').landed, { status: 'refused', reasons: ['tests failed (exit 1): src/app.test.ts'] });
  assert.equal(bad.status, 1, 'a failing full suite is not a clean night');
  assert.equal(n.log('night1').at(-1).status, 'full test suite failed');
});
