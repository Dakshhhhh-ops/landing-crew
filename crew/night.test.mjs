// Pull-the-plug: SIGKILL the night while Tirion works on batch 2, start it again,
// and check that batch 1 is not redone, nothing is committed twice, and the night finishes.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FileOmegaAuditLogStore, FileOmegaDurableTaskJournalStore, FileOmegaProofReceiptStore } from '@future-agi/omega-core';
import { FileSubagentSessionStore } from '@future-agi/omega-core/subagents';
import { receiptMismatches } from '../evaluation/check-claims.mjs';
import { gate, leaseFor, mayEdit, outsideLease, parseArgs, prompt, receiptsPath, sh, shAsync, workState } from './night.mjs';
import { auditKey, auditPath } from './permissions.mjs';
import { TIME_UP } from './stop-time.mjs';
import { SPEND_CAP_USD, classify, reservationUsd, routesOf } from './providers.mjs';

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
  const env = { ...process.env, TIRION_CMD: `${process.execPath}|${join(here, 'test-fixture', 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: tirionLog, LANDING_CREW_SPEND_FILE: ledger, OPENAI_API_KEY: 'not-a-key', LANDING_CREW_PING: 'data:,online' };
  return {
    dir, repo, g, runs, ledger, env, args: argsFor(),
    calls: () => lines(tirionLog),
    argsFor,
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

test('plug: a night killed mid-batch resumes without redoing or re-committing finished batches', async (t) => {
  const { g, runs, env, args, calls: tirionCalls, run } = setup();

  // 1. run until batch 2 is in Tirion's hands and its session id is saved, then pull the plug: before that there is nothing to resume
  const nightLog = join(runs, 'night0', 'log.jsonl');
  const inFlight = () => existsSync(nightLog) && /"event":"migrate\.session","batch":"b02"/.test(readFileSync(nightLog, 'utf8'));
  const child = spawn(process.execPath, args, { env: { ...env, FAKE_TIRION_HANG: 'b02' }, stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  for (const t0 = Date.now(); !inFlight(); ) {
    assert.ok(Date.now() - t0 < 300_000, 'night never reached batch 2');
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
  assert.match(report, /^## Not checked\n(Routes the changed files|Every route the changed files|The impact map could not be made)/m);
  assert.match(report, /^# NOT READY: .*SonarQube gate did not run/, 'a night without SonarQube is never called ready');
  assert.equal(g(['status', '--porcelain']).stdout.trim(), '', 'working tree is clean');
});

test('plug: killed before a claim, after a claim, around every answer and during a repair, the night repeats nothing', async (t) => {
  const n = setup();
  // role b01/b02 and the moment at which the whole crew is killed (test-fixture/kill-at.mjs); each happens once
  const plan = [
    'before-claim migrator b01', 'after-claim migrator b01', 'before-answer migrator b01', 'after-answer migrator b01',
    'before-claim verifier b01', 'before-answer verifier b01', 'after-claim lander b01', 'before-answer lander b01', 'before-answer gate b01',
    'after-claim migrator b02', 'before-answer lander b02', 'before-claim herald b02', 'before-answer herald human', 'after-answer herald human',
  ];
  const killed = join(n.dir, 'killed.txt');
  const duringRepair = join(n.dir, 'killed-during-repair');
  const env = { ...n.env, FAKE_TIRION_BAD_FIRST: 'b01', FAKE_TIRION_KILLS_CREW: duringRepair, KILL_AT: JSON.stringify(plan), KILL_LOG: killed };
  const start = () => spawnSync(process.execPath, ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href, ...n.args], { env, encoding: 'utf8' });
  let r = start();
  let starts = 1;
  for (; r.status !== 0 && starts < 30; starts += 1) r = start();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(readFileSync(killed, 'utf8').trim().split('\n').sort(), [...plan].sort(), 'every planned kill happened');
  assert.ok(existsSync(duringRepair));
  assert.equal(starts, plan.length + 2, 'one start per kill, and the one that finished');

  // Tirion: one call per batch, one repair, and the repair that was cut off is resumed in the same session
  assert.deepEqual(n.calls().map((c) => [c.batch, c.resumed]), [['b01', false], ['b01', true], ['b01', true], ['b02', false]]);
  assert.equal(n.commits().length, 2);
  assert.equal(n.g(['rev-list', '--count', 'HEAD']).stdout.trim(), '3', 'fixture + two batches');

  const { deliveries } = JSON.parse(readFileSync(join(n.runs, 'night0', 'mailbox.json'), 'utf8'));
  assert.deepEqual(deliveries.filter((d) => d.threadId === 'b01').map((d) => `${d.message.from.id} -> ${d.message.to.id}`), [
    'scout -> migrator', 'migrator -> verifier', 'verifier -> migrator', 'migrator -> verifier', 'verifier -> lander', 'lander -> gate', 'gate -> herald']);
  assert.equal(new Set(deliveries.map((d) => d.id)).size, deliveries.length);
  const human = deliveries.filter((d) => d.message.to.id === 'human');
  assert.deepEqual(human.map((d) => d.status), ['queued'], 'handed over once, waiting for a person');
  for (const d of deliveries.filter((x) => x.message.to.id !== 'human')) {
    assert.deepEqual([d.acknowledgement.status, d.claimedBy.id, d.attempts], ['handled', d.message.to.id, 1], d.id);
  }
  const back = deliveries.find((d) => d.message.from.id === 'verifier' && d.message.to.id === 'migrator');
  assert.ok(back.evidenceRefs.includes('tirion:sess_fakeb01') && back.evidenceRefs.some((e) => /^check:tsc: 1 errors/.test(e)), back.evidenceRefs.join());
  assert.ok(deliveries.some((d) => d.message.to.id === 'gate' && d.evidenceRefs.some((e) => /^commit:[0-9a-f]{40}$/.test(e))));

  const workers = await new FileSubagentSessionStore(join(n.runs, 'night0', 'tirion-workers.json')).list(); // Omega encrypts this file
  assert.deepEqual(workers.map((w) => w.status).sort(), ['failed', 'succeeded', 'succeeded', 'succeeded'], 'Omega marked the call that was cut off');
  assert.ok(n.log().some((l) => l.event === 'tirion.interrupted' && l.batch === 'b01'));
  const report = readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8');
  assert.match(report, /verifier -> migrator b01: `2 checks failed: tsc/);
  assert.match(report, /13 handoffs in the Omega mailbox, 1 open/, 'only the one for a person');

  t.diagnostic(`Tirion is a stand-in here. The crew was killed ${starts - 1} times. Its handoffs:`);
  for (const d of deliveries) t.diagnostic(`${d.message.from.id} -> ${d.message.to.id} ${d.message.taskId}: ${d.message.contentSummary}`);
});

test('plug: a night killed mid-batch between two git actions, and inside an audit write, keeps one whole audit chain', async () => {
  const n = setup();
  // killed while the first commit's decision is being written, and again between the two commits
  const plan = ['before-anchor 1', 'after-claim migrator b02'];
  const killed = join(n.dir, 'killed.txt');
  const env = { ...n.env, KILL_AT: JSON.stringify(plan), KILL_LOG: killed };
  const start = () => spawnSync(process.execPath, ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href, ...n.args], { env, encoding: 'utf8' });
  let r = start();
  for (let starts = 1; r.status !== 0 && starts < 5; starts += 1) r = start();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(readFileSync(killed, 'utf8').trim().split('\n'), plan, 'killed at both moments');
  assert.equal(n.commits().length, 2);

  const runDir = join(n.runs, 'night0');
  const audit = new FileOmegaAuditLogStore(auditPath(runDir), auditKey('night0'));
  assert.deepEqual(await audit.verifyChain(), { ok: true, length: 3 }, 'whole, with its height anchor');
  const entries = (await audit.list()).sort((a, b) => a.entryId.localeCompare(b.entryId));
  // the decision written before the first kill stays, and the chain goes on from it
  assert.deepEqual(entries.map((e) => `${e.authorization.principalId} ${e.authorization.action} ${e.authorization.resourceId.split('@')[0]} ${e.authorization.decision}`),
    ['landing-crew/lander commit night0/b01 allow', 'landing-crew/lander commit night0/b01 allow', 'landing-crew/lander commit night0/b02 allow']);
  assert.ok(n.log().some((l) => l.event === 'audit.lock-freed'), 'the lock of the killed write was moved aside');
  assert.equal(existsSync(`${auditPath(runDir)}.lock`), false);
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

const repairCalls = (n) => n.calls().filter((c) => c.batch === 'b01').map((c) => [c.model, c.resumed]);

test('a repair whose model fails at its provider is finished by the next model, in the same session and round', () => {
  const n = setup();
  const r = n.run({ more: free, modes: { [A]: 'repair-down' }, env: { FAKE_TIRION_BAD_FIRST: 'b01' } });
  assert.equal(r.status, 0, r.all);
  const j = n.journal('b01');
  assert.deepEqual(outcomes(j), [`${A} ok`, `${A} connection`, `${B} ok`]);
  assert.deepEqual(repairCalls(n), [[A, false], [A, true], [B, true]]);
  assert.equal(j.landed.status, 'committed');
  assert.equal(j.repairReasons.length, 1, 'one repair round');
  assert.ok(!n.log().some((l) => l.event === 'repair.unavailable'));
  assert.equal(n.commits().length, 2);
});

test('a repair that every model fails at its provider refuses the batch once, and asks each model once', () => {
  const n = setup();
  // B's rate limit says "retry in 0s": B is free again at once, and must still not be asked twice
  const r = n.run({ more: free, modes: { [A]: 'repair-down', [B]: 'repair-busy' }, env: { FAKE_TIRION_BAD_FIRST: 'b01' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(repairCalls(n), [[A, false], [A, true], [B, true]]);
  assert.equal(n.journal('b01').landed.status, 'refused');
  const unavailable = n.log().filter((l) => l.event === 'repair.unavailable');
  assert.deepEqual(unavailable.map((l) => l.batch), ['b01']);
  assert.deepEqual(unavailable[0].reasons, [A, B].map((m) => `${m}: already asked for this repair`));
  assert.equal(n.journal('b02').landed.status, 'committed');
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
  writeFileSync(n.ledger, JSON.stringify([...n.spend(), { usd: SPEND_CAP_USD - reservationUsd(LUNA, 12) }]));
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
  assert.throws(() => routesOf({ models: ['openrouter:z-ai/glm-5.3'] }), /only free/, 'without :free it could cost money');
  const [free] = routesOf({ models: ['openrouter:z-ai/glm-5.3:free'] });
  assert.deepEqual([free.paid, free.args], [false, ['--build-provider-profile', 'openrouter', '--build-base-model', 'z-ai/glm-5.3:free']]);
  assert.equal(classify({ status: 1, stderr: 'provider request failed: Rate limit exceeded: free-models-per-day' }).outcome, 'quota');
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
  const credit = of(1, 'error: provider stream failed: credit_balance_exhausted: You have no credits remaining. Add credits to continue using the API at https://platform.openai.com/settings/organization/billing/.');
  assert.equal(credit.outcome, 'quota');
  assert.equal(credit.waitMs, 60 * 60_000);
  assert.equal(classify({ status: 1, stderr: 'tirion: session sess_1\nerror: provider stream failed: something else' }).outcome, 'incomplete');
  assert.equal(classify({ status: 1, stderr: 'tirion: session sess_1\n' }).outcome, 'incomplete');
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
  assert.equal(n.journal('b01', 'night1').landed.status, 'refused');
  assert.match(n.journal('b01', 'night1').landed.reasons.join(), /^tests failed \(exit 1\): src\/app\.test\.ts; src\/app\.test\.ts already failed before this change, at [0-9a-f]{8}$/);
  assert.equal(bad.status, 1, 'a failing full suite is not a clean night');
  assert.equal(n.log('night1').at(-1).status, 'full test suite failed');
});

test('related tests that fail run once more; failing twice, they run once on the code from before the batch, beside the untouched change', () => {
  const night = (runs) => {
    const n = setup({ 'app.test.ts': "import './app';\n" });
    const runner = join(n.dir, 'runner.mjs');
    // RUNS: the exit code of each test run in turn, or 'seerr': a failure in the summary with exit code 0, like seerr's runner;
    // every run records where it ran and Tirion's app.ts at that moment
    writeFileSync(runner, "import { appendFileSync, existsSync, readFileSync } from 'node:fs';\nconst done = existsSync(process.env.TEST_LOG) ? readFileSync(process.env.TEST_LOG, 'utf8').trim().split('\\n').length : 0;\nappendFileSync(process.env.TEST_LOG, JSON.stringify({ files: process.argv.slice(2), before: process.cwd().endsWith('.landing-crew-before'), app: readFileSync(process.env.APP, 'utf8') }) + '\\n');\nconst code = JSON.parse(process.env.RUNS)[done] ?? 0;\nif (code === 'seerr') { console.log('# fail 1'); process.exit(0); }\nif (code) console.log('boom ' + done);\nprocess.exit(code);\n");
    const TEST_LOG = join(n.dir, 'tests.jsonl');
    const r = n.run({ more: ['--test', `"${process.execPath}" "${runner}"`], env: { TEST_LOG, APP: join(n.repo, 'src', 'app.ts'), RUNS: JSON.stringify(runs) } });
    assert.equal(r.status, 0, r.all);
    assert.equal(n.journal('b01').landed.status, 'committed');
    assert.ok(n.clean());
    return { ...n, runs: lines(TEST_LOG) };
  };
  const migrated = (app) => app.includes('exists();') && !/\bexist\(/.test(app);

  const flaky = night([1, 0]);
  assert.deepEqual(flaky.journal('b01').verified.tests, { files: ['src/app.test.ts'], exit: 0, unstable: true, firstFailure: 'exit 1: boom 0' });
  assert.ok(flaky.log().some((l) => l.event === 'verify.unstable-tests' && l.batch === 'b01' && l.files.join() === 'src/app.test.ts'));
  assert.deepEqual(flaky.runs.map((x) => x.before), [false, false, false], 'one extra run, then the full suite');
  assert.ok(flaky.journal('b01').repairReasons === undefined);

  const broken = night([1, 1, 0]);
  assert.deepEqual(broken.journal('b01').repairReasons[0], ['tests failed (exit 1): src/app.test.ts\nboom 1']);
  const old = broken.runs[2];
  assert.deepEqual([old.before, old.files], [true, ['src/app.test.ts']]);
  assert.ok(migrated(old.app), "Tirion's change stays in the working tree while the old code is tested");

  const already = night([1, 1, 1]);
  assert.match(already.journal('b01').repairReasons[0].join(), /^tests failed \(exit 1\): src\/app\.test\.ts; src\/app\.test\.ts already failed before this change, at [0-9a-f]{8}\nboom 1$/);
  assert.equal(already.runs.filter((x) => x.before).length, 1);

  // seerr's runner ends with exit code 0 even when a test failed: its summary decides
  const seerrFlaky = night(['seerr', 0]);
  assert.deepEqual(seerrFlaky.journal('b01').verified.tests, { files: ['src/app.test.ts'], exit: 0, unstable: true, firstFailure: 'exit 0: # fail 1' });
  assert.ok(seerrFlaky.log().some((l) => l.event === 'verify.unstable-tests' && l.batch === 'b01'));

  const seerrAlready = night(['seerr', 'seerr', 'seerr']);
  assert.match(seerrAlready.journal('b01').repairReasons[0].join(), /^tests failed \(exit 0\): src\/app\.test\.ts; src\/app\.test\.ts already failed before this change, at [0-9a-f]{8}\n# fail 1$/);
  assert.deepEqual(seerrAlready.runs.slice(0, 3).map((x) => x.before), [false, false, true]);
});

test('a rejected change goes back to the same Tirion session, then lands; a hopeless one is refused after two repairs', () => {
  const n = setup();
  const r = n.run({ env: { FAKE_TIRION_BAD_FIRST: 'b01' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(n.calls().map((c) => [c.batch, c.resumed]), [['b01', false], ['b01', true], ['b02', false]]);
  const j = n.journal('b01');
  assert.equal(j.landed.status, 'committed');
  assert.match(j.repairReasons[0].join(), /tsc: 1 errors: .*TS2322/);
  assert.equal(j.migrated.usage.input, 200, 'the repair is on the bill');
  assert.equal(j.sonar.status, 'SKIPPED');

  const bad = setup();
  bad.run({ tscCmd: `node -e "console.log('x.ts(1,1): error TS1: always'); process.exit(1)"` });
  assert.equal(bad.calls().filter((c) => c.batch === 'b01').length, 3);
  assert.equal(bad.journal('b01').landed.status, 'refused');
  assert.equal(bad.commits().length, 0);
  assert.ok(bad.clean());
});

test('a change outside the Omega lease goes back to the same Tirion session, the next try inside it lands, and the lease is released', () => {
  const n = setup();
  const r = n.run({ env: { FAKE_TIRION_OUTSIDE_FIRST: 'b01' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(n.calls().map((c) => [c.batch, c.resumed]), [['b01', false], ['b01', true], ['b02', false]]);
  const j = n.journal('b01');
  assert.deepEqual(j.repairReasons[0], ["edited a file outside the batch's lease lease-night0-b01: src/away.ts"]);
  assert.equal(j.landed.status, 'committed');
  assert.doesNotMatch(n.g(['show', '--stat', '--format=', j.landed.sha]).stdout, /away/);
  assert.deepEqual([j.lease.protocol, j.lease.leaseId, j.lease.status, j.lease.owner.id, j.lease.paths], ['omega-worktree-lease/v0', 'lease-night0-b01', 'released', 'migrator/b01', ['src/app.ts', 'src/app.test.ts']]);
  assert.equal(n.journal('b02').lease.status, 'released');
  assert.ok(n.clean());
});

test('the Omega lease and our own guard agree on the files a batch may write', () => {
  const batch = { id: 'b01', files: ['src/app.ts', 'src/old.test.ts'] };
  const files = ['src/app.ts', 'src/app.test.ts', 'src/old.test.ts', 'src/other.ts', 'src/other.test.ts', 'src/deep/x.ts', 'src/deeper/x.ts', 'srcx/y.ts', 'test/app.ts', 'src/app.ts.bak'];
  for (const [editUnder, outside] of [
    [undefined, ['src/other.ts', 'src/other.test.ts', 'src/deep/x.ts', 'src/deeper/x.ts', 'srcx/y.ts', 'test/app.ts', 'src/app.ts.bak']],
    ['src/deep/', ['src/other.ts', 'src/other.test.ts', 'src/deeper/x.ts', 'srcx/y.ts', 'test/app.ts', 'src/app.ts.bak']],
  ]) {
    const cfg = { night: 'n', editUnder };
    assert.deepEqual(outsideLease(leaseFor(cfg, batch), files), outside, `Omega, --edit-under ${editUnder}`);
    assert.deepEqual(files.filter((f) => !mayEdit(cfg, batch, f)), outside, `our guard, --edit-under ${editUnder}`);
  }
});

test('a night killed while Tirion holds the lease finds the same lease when it starts again, and makes no second one', () => {
  const n = setup();
  const killed = join(n.dir, 'killed.txt');
  const env = { ...n.env, KILL_AT: JSON.stringify(['before-answer migrator b01']), KILL_LOG: killed };
  const start = () => spawnSync(process.execPath, ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href, ...n.args], { env, encoding: 'utf8' });
  const first = start();
  assert.notEqual(first.status, 0, 'killed');
  const held = n.journal('b01').lease;
  assert.equal(held.status, 'active');
  const r = start();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const { lease } = n.journal('b01');
  const was = lease.metadata.transition;
  assert.deepEqual([lease.leaseId, lease.status, was.previousStatus, was.previousFingerprint, was.previousCreatedAt], [held.leaseId, 'released', 'active', held.fingerprint, held.createdAt]);
  assert.equal(n.log().filter((l) => l.event === 'lease.held' && l.batch === 'b01').length, 1, 'one lease');
  assert.equal(n.commits().length, 2);
});

test('a batch landed by a night started before the undo epoch is journaled, then taken out', async () => {
  const n = setup();
  assert.equal(n.run().status, 0);
  const remote = join(n.dir, 'remote.git');
  n.g(['init', '-q', '--bare', remote]);
  n.g(['remote', 'add', 'fork', remote]);
  // as such a night left it: no commits in the journal, no undo journal, and a scan that failed
  const night = join(n.runs, 'night0');
  const old = n.journal('b02');
  delete old.commits;
  delete old.sonar;
  old.scan = { id: 'd1', sonar: { status: 'ERROR', reason: 'new_violations 1', issues: [], conditions: [{ status: 'ERROR', metricKey: 'new_violations', actualValue: '1', errorThreshold: '0' }] } };
  writeFileSync(join(night, 'batches', 'b02.json'), JSON.stringify(old));
  rmSync(join(night, 'undo-journal.jsonl'));
  const cfg = { ...parseArgs(n.args.slice(1)), gate: { remote: 'fork' } };
  // only the take-out is judged here: a push that fails must not wait for the internet
  const ping = process.env.LANDING_CREW_PING;
  process.env.LANDING_CREW_PING = 'data:,online';
  await gate(cfg, 'b02', {}, { id: 'd1', message: { from: { id: 'verifier' } } }).catch((error) => assert.match(error.message, /push of the revert failed/));
  if (ping === undefined) delete process.env.LANDING_CREW_PING; else process.env.LANDING_CREW_PING = ping;
  const undo = JSON.parse(readFileSync(join(night, 'undo.json'), 'utf8'));
  assert.deepEqual(undo.b02.commits.map((c) => c.commit), [old.landed.sha]);
  assert.equal(n.g(['log', '--format=%H', '-F', `--grep=Landing-Crew-Reverts: ${old.landed.sha}`]).stdout.trim(), undo.b02.commits[0].revert);
  assert.match(readFileSync(join(n.repo, 'src', 'other.ts'), 'utf8'), /\bexist\b/, 'b02 is back as it was');
});

for (const [how, extra, repairs, kills] of [
  ['', {}, 1],
  [', which commits by itself,', { FAKE_TIRION_STAGES: 'commit' }, 1],
  [', whose first repair the Verifier refuses,', { FAKE_TIRION_BAD_GATE_REPAIR: 'b01' }, 2],
  [', whose repair passes its tests only when run again,', { UNSTABLE_IN_REPAIR: '1' }, 1],
  [', which reads the rule and issue through SonarQube\'s MCP server,', { FAKE_TIRION_MCP: 'show_rule,show_rule,search_sonar_issues_in_projects' }, 1],
  // the Omega journal saves of b02's compensation: after a revert commit and before its step is journaled, and after that
  [', with the crew killed after a revert and before Omega journals it,', {}, 1, ['before-journal compensated night0/b02 commit-2']],
  [', with the crew killed after Omega journaled a revert and before the receipt,', {}, 1, ['after-journal compensated night0/b02 commit-3']],
]) test(`SonarQube findings go back to Tirion${how} and are scanned again; a batch that still fails is reverted`, async () => {
  const kill = kills ?? [];
  const n = setup(extra.UNSTABLE_IN_REPAIR ? { 'app.test.ts': "import './app';\n" } : {});
  // b01's related tests: the first check passes, the repair's first run fails and its second passes
  const runner = join(n.dir, 'runner.mjs');
  writeFileSync(runner, "import { appendFileSync, existsSync, readFileSync } from 'node:fs';\nconst related = process.argv.length > 2;\nconst done = existsSync(process.env.TEST_LOG) ? readFileSync(process.env.TEST_LOG, 'utf8').trim().split('\\n').length : 0;\nif (related) appendFileSync(process.env.TEST_LOG, 'run\\n');\nprocess.exit(related && done === 1 ? 1 : 0);\n");
  const tests = extra.UNSTABLE_IN_REPAIR ? ['--test', `"${process.execPath}" "${runner}"`] : [];
  const remote = join(n.dir, 'remote.git');
  n.g(['init', '-q', '--bare', remote]);
  n.g(['remote', 'add', 'fork', remote]);
  const scanner = join(n.dir, 'scanner.mjs');
  writeFileSync(scanner, `import { mkdirSync, writeFileSync } from 'node:fs';
const d = JSON.parse(process.env.SONAR_SCANNER_JSON_PARAMS)['sonar.working.directory'];
mkdirSync(d, { recursive: true });
writeFileSync(d + '/report-task.txt', 'ceTaskId=T\\n');`);

  // scan 1: b01 has a finding. Scan 2: fixed. From then on: b02 always has one.
  let scans = 0;
  const bad = () => scans !== 2;
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/api/ce/task') scans += 1;
    const file = scans < 3 ? 'src/app.ts' : 'src/other.ts';
    const body = {
      '/api/ce/task': { task: { status: 'SUCCESS', analysisId: `A${scans}` } },
      '/api/qualitygates/project_status': { projectStatus: bad() ? { status: 'ERROR', conditions: [{ status: 'ERROR', metricKey: 'new_violations', actualValue: '1', errorThreshold: '0' }] } : { status: 'OK', conditions: [] } },
      '/api/issues/search': { issues: bad() ? [{ key: 'I', rule: 'ts:S1', severity: 'MINOR', component: `k:${file}`, line: 1, message: 'tidy this' }] : [], paging: { total: bad() ? 1 : 0 } },
      '/api/measures/component': { component: { measures: [{ metric: 'bugs', value: scans ? '1' : '3' }] } },
    }[pathname];
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const killed = join(n.dir, 'killed.txt');
  const env = { ...n.env, TEST_LOG: join(n.dir, 'tests.txt'), SONAR_TOKEN: 'secret-token', SONAR_PROJECT_KEY: 'k', SONAR_ORGANIZATION: 'o', SONAR_HOST_URL: `http://127.0.0.1:${server.address().port}`, SONAR_SCANNER_CMD: `"${process.execPath}" "${scanner}"`, ...extra, ...(kill.length && { KILL_AT: JSON.stringify(kill), KILL_LOG: killed }) };
  const hook = kill.length ? ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href] : [];
  const start = () => new Promise((resolve) => {
    const child = spawn(process.execPath, [...hook, ...n.argsFor({ more: ['--pr-repo', 'me/fork', '--pr', '7', '--push-remote', 'fork', ...tests] })], { env });
    let text = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { text += d; });
    child.on('close', (code) => resolve({ code, text }));
  });
  let last = await start();
  let out = last.text;
  for (let starts = 1; last.code !== 0 && starts <= kill.length; starts += 1) {
    last = await start();
    out += `\n--- next start ---\n${last.text}`;
  }
  const { code } = last;
  server.close(); server.closeAllConnections();
  if (kill.length) assert.deepEqual(readFileSync(killed, 'utf8').trim().split('\n'), kill, out);

  const [b01, b02] = [n.journal('b01'), n.journal('b02')];
  assert.equal(code, 0, out);
  assert.equal(b01.landed.status, 'committed');
  assert.deepEqual([b01.sonar.status, b01.sonar.rounds, b01.gateHistory.length], ['OK', repairs, 2]);
  assert.deepEqual([b02.landed.status, b02.sonar.status, b02.sonar.rounds], ['refused', 'ERROR', 2]);
  assert.match(b02.landed.reasons[0], /new_violations 1/);
  assert.match(readFileSync(join(n.repo, 'src', 'app.ts'), 'utf8'), /tidied/);
  assert.deepEqual(n.calls().filter((c) => c.batch === 'b01').map((c) => c.resumed), [false, ...Array(repairs).fill(true)], 'the gate finding went back to the same Tirion session');
  assert.match(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /\| SonarQube bugs \| main: 3 \| main: 1; PR #7: 1 \|/);
  assert.match(readFileSync(join(n.repo, 'src', 'other.ts'), 'utf8'), /\bexist\b/, 'b02 is back as it was');
  const branch = n.g(['branch', '--show-current']).stdout.trim();
  assert.equal(n.g(['--git-dir', remote, 'rev-parse', branch]).stdout, n.g(['rev-parse', 'HEAD']).stdout, 'the revert was pushed');
  assert.ok(n.clean());
  // Omega's undo: each landed commit a step, the rejected batch's epoch compensated newest first, one revert and one receipt
  assert.equal(b02.commits.length, 3, 'the batch and its two repairs');
  const undo = JSON.parse(readFileSync(join(n.runs, 'night0', 'undo.json'), 'utf8'));
  assert.deepEqual(Object.keys(undo), ['b02'], 'a batch that passes is never compensated');
  assert.equal(undo.b02.protocol, 'omega-durable-task-compensation/v0');
  assert.deepEqual(undo.b02.commits.map((c) => c.commit), [...b02.commits].reverse());
  for (const { commit, revert } of undo.b02.commits) {
    assert.deepEqual(n.g(['log', '--format=%H', '-F', `--grep=Landing-Crew-Reverts: ${commit}`]).stdout.trim().split('\n'), [revert], `one revert of ${commit}`);
  }
  assert.equal(n.g(['log', '--format=%B']).stdout.match(/^Landing-Crew-Revert: night0\/b02$/gm).length, 3, 'one revert per commit');
  const steps = await new FileOmegaDurableTaskJournalStore(join(n.runs, 'night0', 'undo-journal.jsonl')).list();
  assert.deepEqual(steps.filter((s) => s.taskId === 'night0/b01').map((s) => [s.status, s.rollbackRefs.rollbackBundleId]), b01.commits.map((c) => ['succeeded', c]));
  assert.deepEqual(steps.filter((s) => s.taskId === 'night0/b02').map((s) => s.status), ['compensated', 'compensated', 'compensated']);
  assert.doesNotMatch(n.g(['log', '--format=%s']).stdout, /^mine$/m, "Tirion's own commit was taken apart");
  assert.doesNotMatch(out, /secret-token/);
  // the fake session calls only the MCP tools its prompt names; the night reads them back from the session export
  const used = extra.FAKE_TIRION_MCP ? [{ tool: 'show_rule', count: 2 }, { tool: 'search_sonar_issues_in_projects', count: 1 }] : [];
  // one gate repair in every case: a later repair the Verifier asks for is not the Gate's
  assert.deepEqual(b01.gateRepairs.map((r) => r.sonarMcp.calls), [used]);
  const gateLine = readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8').split('\n').find((l) => l.startsWith('- b01: passed'));
  assert.ok(gateLine.endsWith(used.length ? "; repair 1: Tirion read the rule and issue through SonarQube's MCP server: show_rule x2, search_sonar_issues_in_projects x1"
    : "did not use SonarQube's MCP server (`none in the session export`)"), gateLine);
  if (extra.UNSTABLE_IN_REPAIR) {
    assert.deepEqual(b01.unstableRepairs.map((u) => u.files), [['src/app.test.ts']]);
    assert.match(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /- \[ \] b01: `src\/app\.test\.ts` failed once and passed when run again/);
  }
});

test('a SonarQube scan that never finishes stops the night, and the next start scans again and lands', async () => {
  const n = setup();
  const remote = join(n.dir, 'remote.git');
  n.g(['init', '-q', '--bare', remote]);
  n.g(['remote', 'add', 'fork', remote]);
  const scanner = join(n.dir, 'scanner.mjs');
  const scanLog = join(n.dir, 'scans.txt');
  writeFileSync(scanner, `import { appendFileSync } from 'node:fs';
const params = JSON.parse(process.env.SONAR_SCANNER_JSON_PARAMS);
const batch = params['sonar.externalIssuesReportPaths'].split(/[\\\\/]/).at(-1).replace('.sonar.json', '');
appendFileSync(process.env.SCAN_LOG, batch + '\\n');
process.exit(1);`);
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    const body = {
      '/api/ce/task': { task: { status: 'SUCCESS', analysisId: 'A' } },
      '/api/qualitygates/project_status': { projectStatus: { status: 'OK', conditions: [] } },
      '/api/issues/search': { issues: [], paging: { total: 0 } },
      '/api/measures/component': { component: { measures: [{ metric: 'bugs', value: '1' }] } },
    }[pathname] ?? {};
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...n.env, SCAN_LOG: scanLog, SONAR_TOKEN: 'secret-token', SONAR_PROJECT_KEY: 'k', SONAR_ORGANIZATION: 'o', SONAR_HOST_URL: `http://127.0.0.1:${server.address().port}`, SONAR_SCANNER_CMD: `"${process.execPath}" "${scanner}"` };
  const args = n.argsFor({ more: ['--pr-repo', 'me/fork', '--pr', '7', '--push-remote', 'fork', '--scan-retry-wait', '0'] });
  const run = () => new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env });
    let out = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out }));
  });
  try {
    const first = await run();
    assert.equal(first.code, 1, first.out);
    assert.ok(existsSync(scanLog), first.out);
    assert.deepEqual(readFileSync(scanLog, 'utf8').trim().split(/\r?\n/), ['b01', 'b01', 'b01']);
    const b01 = n.journal('b01');
    assert.equal(b01.sonar, undefined);
    assert.equal(b01.scan, undefined);
    assert.equal(n.calls().some((c) => c.batch === 'b02'), false, 'b02 was not migrated');

    writeFileSync(scanner, `import { mkdirSync, writeFileSync } from 'node:fs';
const d = JSON.parse(process.env.SONAR_SCANNER_JSON_PARAMS)['sonar.working.directory'];
mkdirSync(d, { recursive: true });
writeFileSync(d + '/report-task.txt', 'ceTaskId=T\\n');`);
    const second = await run();
    assert.equal(second.code, 0, second.out);
    assert.equal(n.journal('b01').sonar.status, 'OK');
    assert.equal(n.journal('b02').sonar.status, 'OK');
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test('a finished night is sent to Discord once', async () => {
  const n = setup();
  let requests = 0;
  const server = createServer((req, res) => {
    requests += 1;
    req.resume();
    res.writeHead(204).end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const env = { ...n.env, DISCORD_WEBHOOK_URL: `http://127.0.0.1:${server.address().port}/webhook` };
  const run = () => new Promise((resolve) => {
    const child = spawn(process.execPath, n.argsFor(), { env });
    let out = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => { out += data; });
    child.on('close', (code) => resolve({ code, out }));
  });
  try {
    const first = await run();
    assert.equal(first.code, 0, first.out);
    const second = await run();
    assert.equal(second.code, 0, second.out);
    assert.equal(requests, 1);
    assert.equal(n.log().filter((event) => event.event === 'report.sent').length, 1);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('work that Tirion staged or committed by itself is still checked and landed once', () => {
  for (const how of ['add', 'commit']) {
    const n = setup();
    const r = n.run({ env: { FAKE_TIRION_STAGES: how } });
    assert.equal(r.status, 0, r.all);
    assert.equal(n.calls().length, 2, how);
    assert.equal(n.commits().length, 2, how);
    assert.equal(n.g(['rev-list', '--count', 'HEAD']).stdout.trim(), '3', `${how}: fixture + two batches`);
    assert.ok(n.clean());
  }
});

test('a Tirion call that only committed its work counts as a change for the model health', () => {
  const n = setup();
  const cfg = { repo: n.repo, runDir: join(n.dir, 'run') };
  mkdirSync(cfg.runDir);
  writeFileSync(join(cfg.runDir, 'plan.json'), JSON.stringify({ untracked: [] }));
  const before = workState(cfg);
  writeFileSync(join(n.repo, 'src', 'other.ts'), 'export const ok = 1;\n');
  n.g(['commit', '-qam', 'mine']);
  assert.notEqual(workState(cfg), before);
});

test('a line that Tirion staged and then took back is not committed', () => {
  const n = setup();
  const r = n.run({ env: { FAKE_TIRION_BAD_FIRST: 'b01', FAKE_TIRION_LEAVES_STAGED: 'src/other.ts' } });
  assert.equal(r.status, 0, r.all);
  assert.equal(n.commits().length, 2);
  // only src: the fixture repo also holds fake-tirion.mjs, which names the line itself
  assert.doesNotMatch(n.g(['log', '-p', '--format=%H', '--', 'src']).stdout, /leftover/);
  assert.ok(n.clean());
});

test('a changed line that no test runs is sent back for a test; the new test file lands with the batch', () => {
  const n = setup({ 'package.json': '{}' });
  // coverage says line 1 is never run, until a test file exists; without source maps real coverage is on the wrong lines, so refuse to run
  const test = `node -e "const fs=require('fs');const f=process.argv.find(a=>a.endsWith('.lcov'));if(f&&!(process.env.NODE_OPTIONS||'').includes('--enable-source-maps'))process.exit(1);if(f)fs.writeFileSync(f,['app','other'].map(x=>'SF:src/'+x+'.ts\\nDA:1,'+(fs.existsSync('src/'+x+'.test.ts')?1:0)+'\\nend_of_record\\n').join(''))"`;
  for (const f of ['app', 'other']) writeFileSync(join(n.repo, 'src', `${f}.spec.ts`), `import './${f}';\n`);
  n.g(['add', '-A']); n.g(['commit', '-qm', 'specs']);
  const r = n.run({ more: ['--test', `${test} --`, '--coverage', '{file}'], env: { FAKE_TIRION_WRITES_TESTS: '1' } });
  assert.equal(r.status, 0, r.all);
  const j = n.journal('b01');
  assert.match(j.repairReasons[0].join(), /no test runs these changed lines: src\/app\.ts:1/);
  assert.equal(j.landed.status, 'committed');
  assert.match(n.g(['show', '--stat', '--format=', j.landed.sha]).stdout, /src\/app\.test\.ts/);
  assert.ok(n.clean());

  const never = setup();
  for (const f of ['app', 'other']) writeFileSync(join(never.repo, 'src', `${f}.spec.ts`), `import './${f}';\n`);
  never.g(['add', '-A']); never.g(['commit', '-qm', 'specs']);
  never.run({ more: ['--test', `${test} --`, '--coverage', '{file}'] });
  assert.equal(never.journal('b01').landed.status, 'refused');
  assert.ok(never.clean());
});

test('a landed and a refused batch get one Omega proof receipt each, also when the night is killed right after saving one', async () => {
  const n = setup();
  // b02 (src/other.ts) never compiles once Tirion has changed it, so it is refused after two repairs
  const tsc = join(n.dir, 'tsc.mjs');
  writeFileSync(tsc, "import { readFileSync } from 'node:fs';\nif (readFileSync('src/other.ts', 'utf8').includes('exists')) { console.log('src/other.ts(2,1): error TS2322: refused on purpose'); process.exit(1); }\n");
  const plan = ['after-receipt lc-night0-b01', 'after-receipt lc-night0-b02'];
  const killed = join(n.dir, 'killed.txt');
  const env = { ...n.env, KILL_AT: JSON.stringify(plan), KILL_LOG: killed };
  const start = () => spawnSync(process.execPath, ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href, ...n.argsFor({ tscCmd: `"${process.execPath}" "${tsc}"` })], { env, encoding: 'utf8' });
  let r = start();
  for (let starts = 1; r.status !== 0 && starts < 5; starts += 1) r = start();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(readFileSync(killed, 'utf8').trim().split('\n'), plan, 'killed once after each save');

  const runDir = join(n.runs, 'night0');
  const records = await new FileOmegaProofReceiptStore(receiptsPath(runDir)).list();
  assert.deepEqual(records.map((x) => x.id), ['lc-night0-b01', 'lc-night0-b02']);
  const [landed, refused] = records.map((x) => x.receipt);
  const sha = n.journal('b01').landed.sha;
  assert.deepEqual([landed.status, landed.subject, landed.metadata.session, landed.metadata.status], ['passed', { kind: 'batch', id: 'night0/b01', ref: sha }, 'sess_fakeb01', 'committed']);
  assert.deepEqual(landed.checks.map((c) => `${c.id} ${c.status}`), ['tsc passed', 'deprecated-uses passed', 'related-tests skipped', 'verifier passed', 'sonarqube skipped']);
  assert.match(landed.checks.at(-1).assertions[0], /SKIPPED: no --pr-repo/);
  assert.deepEqual([refused.status, refused.subject, refused.metadata.session, refused.metadata.status], ['failed', { kind: 'batch', id: 'night0/b02' }, 'sess_fakeb02', 'refused']);
  assert.deepEqual(refused.checks.map((c) => `${c.id} ${c.status}`), ['tsc failed', 'deprecated-uses passed', 'related-tests skipped', 'verifier failed', 'sonarqube skipped']);
  assert.deepEqual(await receiptMismatches(runDir, n.repo), []);
});

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('a command that hangs is stopped, with the reason in its output, and so is everything it started', async () => {
  const started = Date.now();
  const r = sh('node -e "require(\'child_process\').spawnSync(\'node\',[\'-e\',\'setTimeout(()=>{},60000)\'],{stdio:\'inherit\'})"', process.cwd(), 2000);
  assert.ok(Date.now() - started < 30_000);
  assert.notEqual(r.code, 0);
  assert.match(r.all, /still running after 2 s/);

  const hang = `"${process.execPath}" -e "const c = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' }); console.log(c.pid); setTimeout(() => {}, 60000)"`;
  for (const run of [sh, shAsync]) {
    const t = await run(hang, process.cwd(), 3000);
    assert.deepEqual([t.code, t.stopped], [null, true]);
    const pid = Number(t.out.trim());
    assert.ok(pid > 0, t.all);
    for (let i = 0; i < 25 && alive(pid); i += 1) await new Promise((done) => setTimeout(done, 200));
    assert.equal(alive(pid), false, `${run.name}: the child the command started was ended too`);
  }
});

test('related tests stopped at the limit run once more; stopped twice, the batch is refused without a repair round or a run on the old code', () => {
  const n = setup({ 'app.test.ts': "import './app';\n" });
  const runner = join(n.dir, 'hang.mjs');
  const PIDS = join(n.dir, 'pids.txt');
  // related tests hang, with a child of their own; the full suite (no files) ends at once
  writeFileSync(runner, "import { spawn } from 'node:child_process';\nimport { appendFileSync } from 'node:fs';\nif (process.argv.length > 2) {\n  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120000)'], { stdio: 'ignore' });\n  appendFileSync(process.env.PIDS, child.pid + ' ' + Date.now() + '\\n');\n  setTimeout(() => {}, 120000);\n}\n");
  const r = n.run({ more: ['--test', `"${process.execPath}" "${runner}"`, '--test-limit', '3'], env: { PIDS } });
  const j = n.journal('b01');
  assert.equal(j.landed.status, 'refused', r.all);
  assert.match(j.landed.reasons.join(), /^tests did not finish: stopped twice after 3 s: src\/app\.test\.ts\. This says nothing about the change/);
  assert.equal(j.verified.tests.unfinished, true);
  assert.equal(j.repairReasons, undefined);
  assert.deepEqual(n.calls().map((c) => c.batch), ['b01', 'b02'], 'Tirion is not asked to repair it');
  const runs = readFileSync(PIDS, 'utf8').trim().split('\n').map((l) => l.split(' ').map(Number));
  assert.equal(runs.length, 2, 'run once more, and not on the code from before the batch');
  // a stop that left the tests' children running would wait for their 120 s
  assert.ok(runs[1][1] - runs[0][1] < 60_000, `the second run started ${runs[1][1] - runs[0][1]} ms after the first`);
  assert.deepEqual(runs.map(([pid]) => pid).filter(alive), [], 'nothing the tests started is left');
  const report = readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8');
  assert.match(report, /1 batch refused because the related tests did not finish in time, which says nothing about the change: b01/);
  assert.match(report, /- \[ \] b01: the related tests did not finish in time, twice/);
  assert.equal(n.commits().length, 1, 'only b02 landed');
  assert.ok(n.clean());
});

test('a SonarQube-bug batch gets the rule text in its prompt; other prompts do not change', () => {
  const runDir = mkdtempSync(join(tmpdir(), 'landing-crew-prompt-'));
  dirs.push(runDir);
  writeFileSync(join(runDir, 'plan.json'), JSON.stringify({ intro: 'Fix these bugs:' }));
  const cfg = { runDir, scoutCmd: 'scout', guide: {}, pkg: 'typeorm' };
  const batch = { id: 'b01', files: ['a.ts'], hits: [{ file: 'a.ts', line: 3, symbol: 'typescript:S1751', problem: 'one pass' }] };
  const plain = prompt(cfg, batch);
  writeFileSync(join(runDir, 'sonar-rules.json'), JSON.stringify({ 'typescript:S1751': { name: 'Loops should iterate', text: 'A loop that runs once is an if.' }, 'typescript:S2': null }));
  assert.equal(prompt(cfg, batch), plain.replace('\nEdit only', '\nWhat these SonarQube rules mean:\n- typescript:S1751 (Loops should iterate): A loop that runs once is an if.\nEdit only'));
  assert.equal(prompt(cfg, { ...batch, hits: [{ ...batch.hits[0], symbol: 'typescript:S2' }] }), plain.replaceAll('S1751', 'S2'));
});

// --parallel 2: batch N+1's Tirion works in the lane worktree while batch N is checked on the real branch
const parallelNight = (files = {}) => {
  const n = setup(files);
  const runner = join(n.dir, 'slow-tests.mjs');
  writeFileSync(runner, 'setTimeout(() => {}, process.argv.length > 2 ? 3000 : 0);\n'); // related tests take 3 s
  return { ...n, more: ['--parallel', '2', '--test', `"${process.execPath}" "${runner}"`] };
};
const at = (n, event, batch) => Date.parse(n.log().find((l) => l.event === event && l.batch === batch)?.ts ?? NaN);

test('parallel: the next batch is edited in the lane while this one is tested, and batches land in order', () => {
  const n = parallelNight({ 'app.test.ts': "import './app';\n", 'other.test.ts': "import './other';\n" });
  const r = n.run({ more: n.more });
  assert.equal(r.status, 0, r.all);
  assert.ok(at(n, 'migrate.started', 'b02') < at(n, 'verify.pass', 'b01') && at(n, 'migrate.done', 'b02') < at(n, 'verify.pass', 'b01'), 'b02 was edited while b01 was tested');
  assert.ok(at(n, 'land.committed', 'b01') < at(n, 'verify.adopted', 'b02'), 'b02 is checked only after b01 landed');
  const shas = n.g(['log', '--format=%H %s']).stdout.trim().split('\n');
  assert.match(shas[0], /\(b02\)$/);
  assert.match(shas[1], /\(b01\)$/);
  assert.equal(n.journal('b02').adopted.onto, shas[1].split(' ')[0], 'b02 was checked on top of b01');
  assert.deepEqual(n.calls().map((c) => c.batch), ['b01', 'b02']);
  assert.match(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /2 of 2 batches landed/);
  assert.ok(n.clean());
});

test('parallel: killed while both lanes work, the night resumes without repeating a call or a commit', async (t) => {
  const n = parallelNight({ 'app.test.ts': "import './app';\n" });
  const child = spawn(process.execPath, n.argsFor({ more: n.more }), { env: { ...n.env, FAKE_TIRION_HANG: 'b02' }, stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  const session = () => { try { return n.journal('b02').sessionId; } catch { return undefined; } };
  for (const t0 = Date.now(); !session();) {
    assert.ok(Date.now() - t0 < 300_000, 'b02 never reached Tirion');
    await new Promise((r) => setTimeout(r, 50));
  }
  child.kill('SIGKILL');
  await new Promise((r) => child.once('exit', r));
  assert.ok(!n.log().some((l) => l.event === 'land.committed' && l.batch === 'b02'));

  const resumed = n.run({ more: n.more });
  assert.equal(resumed.status, 0, resumed.all);
  assert.deepEqual(n.calls().map((c) => [c.batch, c.resumed]), [['b01', false], ['b02', false], ['b02', true]], 'b02 resumes its session in the lane');
  assert.deepEqual(n.commits(), ['Landing-Crew-Batch: night0/b02', 'Landing-Crew-Batch: night0/b01']);
  assert.equal(n.log().filter((l) => l.event === 'night.resumed').length, 1);
  assert.match(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /2 of 2 batches landed/);
  assert.ok(n.clean());
});

test('parallel: batches that may touch the same files do not overlap', () => {
  // b01 is app.test.ts, which b02 (app.ts) may add tests to; b03 (other.ts) shares nothing with b02
  const n = parallelNight({ 'app.test.ts': "import { exist } from 'fakeorm';\nexist();\n" });
  const r = n.run({ more: n.more });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(JSON.parse(readFileSync(join(n.runs, 'night0', 'plan.json'), 'utf8')).batches.map((b) => b.files), [['src/app.test.ts'], ['src/app.ts'], ['src/other.ts']]);
  assert.ok(at(n, 'gate.done', 'b01') < at(n, 'migrate.started', 'b02'), 'b02 started only once b01 was through');
  assert.ok(at(n, 'migrate.done', 'b03') < at(n, 'verify.pass', 'b02'), 'b03 was edited while b02 was checked');
  assert.equal(n.commits().length, 3);
  assert.ok(n.clean());
});

test('parallel: a later batch made beside a refused one is checked only after it, on the branch without it', () => {
  // b02 imports b01's file; every change to app.ts fails the type check, so b01 is refused after two repairs
  const n = parallelNight({ 'other.ts': "import { exist } from 'fakeorm';\nimport './app';\nexport const ok = exist();\n" });
  const r = n.run({ more: n.more, tscCmd: `node -e "if(!require('fs').readFileSync('src/app.ts','utf8').includes('exist()')){console.log('src/app.ts(1,1): error TS1: no');process.exit(1)}"` });
  assert.equal(r.status, 0, r.all);
  assert.equal(n.journal('b01').landed.status, 'refused');
  assert.ok(at(n, 'migrate.done', 'b02') < at(n, 'land.refused', 'b01'), 'b02 was edited beside b01');
  assert.ok(at(n, 'land.refused', 'b01') < at(n, 'verify.adopted', 'b02'), 'and checked only after b01 was refused');
  assert.equal(n.journal('b02').adopted.onto, n.g(['rev-parse', 'HEAD~1']).stdout.trim(), 'on the branch without b01');
  assert.equal(n.journal('b02').landed.status, 'committed');
  assert.deepEqual(n.calls().map((c) => c.batch), ['b01', 'b02', 'b01', 'b01']);
  assert.deepEqual(n.commits(), ['Landing-Crew-Batch: night0/b02']);
  assert.ok(n.clean());
});

// --skeptic: the project as it was before the night, beside the repo
const withBefore = (n) => { const before = join(n.dir, 'before'); cpSync(n.repo, before, { recursive: true }); return before; };
const skepticCalls = (n) => n.calls().filter((c) => c.batch === 'skeptic');
const inOrder = (n, events) => { const where = events.map((e) => n.log().findIndex((l) => l.event === e)); return where.every((i, k) => i >= 0 && (k === 0 || i > where[k - 1])); };
const reportOf = (n, night = 'night0') => readFileSync(join(n.runs, night, 'morning-report.md'), 'utf8');

test('--skeptic is off by default; on, its difference reaches the report and the verdict, and a resumed night does not ask again', () => {
  const off = setup();
  assert.equal(off.run({ more: free }).status, 0);
  assert.doesNotMatch(reportOf(off), /skeptic/i);
  assert.ok(!existsSync(join(off.runs, 'night0', 'skeptic.json')));
  assert.ok(!off.log().some((l) => /skeptic/i.test(JSON.stringify(l))), 'nothing in the log or the graph');

  const n = setup();
  const before = withBefore(n);
  const found = { session: 'sess_skeptic', model: A, tried: 8, refusedBefore: 6, refused: 0, proposals: [], counterexamples: [
    { id: 'skeptic-3', why: 'an issue without mediaId', requests: [{ method: 'POST', url: '/issue', body: {}, user: 1 }], kind: 'silent', before: 'result.0.status = 201', after: 'result.0.status = 400' }] };
  const killed = join(n.dir, 'killed.txt');
  const env = { ...n.env, SKEPTIC_CMD: `${process.execPath}|${join(here, 'test-fixture', 'fake-skeptic.mjs')}`, FAKE_SKEPTIC_RESULT: JSON.stringify(found), KILL_AT: JSON.stringify(['after-answer skeptic herald']), KILL_LOG: killed };
  const start = () => spawnSync(process.execPath, ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href, ...n.argsFor({ more: [...free, '--skeptic', before] })], { env, encoding: 'utf8' });
  assert.notEqual(start().status, 0);
  assert.equal(readFileSync(killed, 'utf8').trim(), 'after-answer skeptic herald', 'killed once the Skeptic had handed over');
  const resumed = start();
  assert.equal(resumed.status, 0, resumed.stdout + resumed.stderr);

  const calls = skepticCalls(n);
  assert.deepEqual(calls.map((c) => c.model), [A], 'asked once, not again after the resume');
  assert.equal(calls[0].before, before);
  assert.match(calls[0].diff, /^\+.*\bexists\(\)/m, 'the diff from the plan\'s base to HEAD');
  assert.ok(n.log().some((l) => l.event === 'skeptic.skip'));
  assert.ok(inOrder(n, ['tests.full', 'skeptic', 'report.written']));
  const saved = JSON.parse(readFileSync(join(n.runs, 'night0', 'skeptic.json'), 'utf8'));
  assert.deepEqual([saved.status, saved.head], ['done', n.g(['rev-parse', 'HEAD']).stdout.trim()]);

  const report = reportOf(n);
  assert.match(report, /^# NOT READY: the SonarQube gate did not run for b01, b02; 1 Skeptic difference unexplained$/m);
  assert.match(report, /## Skeptic\n8 attempts by `gemini-a-flash`, 6 refused by the app before the change too, 1 answered differently\./);
  assert.match(report, /- \[ \] Skeptic `skeptic-3`: `POST \/issue \(user 1\)` answered `result\.0\.status = 201` before and `result\.0\.status = 400` after/);
  assert.match(report, /skeptic -> herald: `8 attempts, 1 answered differently, 6 refused before the change too`$/m);
  const { deliveries } = JSON.parse(readFileSync(join(n.runs, 'night0', 'mailbox.json'), 'utf8'));
  assert.deepEqual(deliveries.filter((d) => d.message.from.id === 'skeptic').map((d) => [d.message.to.id, d.acknowledgement?.status]), [['herald', 'handled']]);
});

test('--skeptic with --parallel: with no quota on any model it is not run, with the reason; with nothing landed it is skipped', () => {
  const n = parallelNight();
  // the real skeptic.mjs, with the fake Tirion
  const r = n.run({ more: [...n.more, ...free, '--skeptic', withBefore(n)], env: { FAKE_TIRION_SKEPTIC_MODES: JSON.stringify({ [A]: 'quota', [B]: 'quota' }) } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(skepticCalls(n).map((c) => c.model), [A, B], 'the next model was tried');
  assert.equal(JSON.parse(readFileSync(join(n.runs, 'night0', 'skeptic.json'), 'utf8')).reason, `${A}: quota; ${B}: quota`);
  assert.ok(inOrder(n, ['tests.full', 'skeptic', 'report.written']));
  assert.match(reportOf(n), /## Skeptic\nNot run: `gemini-a-flash: quota; gemini-b-flash: quota`\./);
  assert.match(reportOf(n), /- The Skeptic did not run: `gemini-a-flash: quota; gemini-b-flash: quota`/);

  const none = setup();
  const nothing = none.run({ more: [...free, '--skeptic', withBefore(none)], modes: { [A]: 'quota', [B]: 'quota' } });
  assert.equal(nothing.status, 0, nothing.all);
  assert.deepEqual(skepticCalls(none), []);
  assert.match(reportOf(none), /## Skeptic\nSkipped: nothing landed\./);
});

// ---------- LC_NIGHT_TOKENS: the night budget over every model (the fake Tirion reports 100 + 10 tokens a run) ----------
const budgetFile = (n) => JSON.parse(readFileSync(join(n.runs, 'night0', 'budget.json'), 'utf8'));
const booked = (n) => Object.values(budgetFile(n).attempts).map((a) => [a.batch, a.booked?.totalTokens]);

test('budget: the second batch does not start when the first used the night budget', () => {
  const n = setup();
  const r = n.run({ more: free, env: { LC_NIGHT_TOKENS: '150' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(n.calls().map((c) => c.batch), ['b01'], 'no worker for b02');
  assert.equal(n.journal('b01').landed.status, 'committed');
  assert.deepEqual(n.journal('b02').landed, { status: 'refused', reasons: ['night budget reached'] });
  const checked = n.log().filter((l) => l.event === 'budget.checked');
  assert.deepEqual(checked.map((l) => [l.batch, l.used, l.estimate, l.fits]), [['b01', 0, 0, true], ['b02', 110, 110, false]], 'the estimate is the largest attempt so far');
  assert.deepEqual(n.log().filter((l) => l.event === 'budget.settled').map((l) => [l.batch, l.tokens, l.used, l.estimated]), [['b01', 110, 110, undefined]]);
  const report = readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8');
  assert.match(report, /^Night budget: \*\*110\*\* of 150 tokens used; 1 batch did not start because of it\.$/m);
  assert.match(report, /night budget reached/, 'reported like any refused batch');
});

test('budget: a night killed mid-batch keeps what is booked, books the cut-off attempt once, and adds nothing twice', async (t) => {
  const n = setup();
  const env = { ...n.env, LC_NIGHT_TOKENS: '1000' };
  const nightLog = join(n.runs, 'night0', 'log.jsonl');
  const inFlight = () => existsSync(nightLog) && /"event":"migrate\.session","batch":"b02"/.test(readFileSync(nightLog, 'utf8'));
  const child = spawn(process.execPath, [...n.args, ...free], { env: { ...env, FAKE_TIRION_HANG: 'b02' }, stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  for (const t0 = Date.now(); !inFlight(); ) {
    assert.ok(Date.now() - t0 < 300_000, 'night never reached batch 2');
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill('SIGKILL');
  await new Promise((r) => child.once('exit', r));
  assert.deepEqual(booked(n), [['b01', 110], ['b02', undefined]], 'b02 was written down before its worker started');

  const r = n.run({ more: free, env: { LC_NIGHT_TOKENS: '1000' } });
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(booked(n), [['b01', 110], ['b02', 110], ['b02', 110]], 'the cut-off attempt is booked at the estimate, once');
  const settled = n.log().filter((l) => l.event === 'budget.settled');
  assert.deepEqual(settled.map((l) => [l.batch, l.used, l.estimated ?? false]), [['b01', 110, false], ['b02', 220, true], ['b02', 330, false]]);
  assert.match(settled[1].reason, /stopped during this attempt/);
  const afterRestart = n.log().slice(n.log().findIndex((l) => l.event === 'night.resumed'));
  assert.equal(afterRestart.find((l) => l.event === 'budget.checked').used, 220, 'the restart starts from what was booked');
  assert.match(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /^Night budget: \*\*330\*\* of 1000 tokens used; 0 batches did not start because of it\.$/m);
});

test('budget: without LC_NIGHT_TOKENS the night logs and reports as before', () => {
  const n = setup();
  const r = n.run({ more: free, env: { LC_NIGHT_TOKENS: '' } });
  assert.equal(r.status, 0, r.all);
  assert.equal(n.commits().length, 2);
  assert.deepEqual(n.log().filter((l) => l.event.startsWith('budget.')), []);
  assert.equal(existsSync(join(n.runs, 'night0', 'budget.json')), false);
  assert.doesNotMatch(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /Night budget/);
  const bad = n.run({ more: free, env: { LC_NIGHT_TOKENS: '1.5' } });
  assert.notEqual(bad.status, 0, 'not a whole number: the night does not start');
  assert.match(bad.all, /LC_NIGHT_TOKENS must be a whole number/);
});

// ---------- LC_STOP_AT: the stop time crew/shift.mjs hands every night ----------
test('stop time: the batch in flight is resumed and lands, the next one is not reached, and a later night lands it', async (t) => {
  const n = setup();
  const nightLog = join(n.runs, 'night0', 'log.jsonl');
  const inFlight = () => existsSync(nightLog) && /"event":"migrate\.session","batch":"b01"/.test(readFileSync(nightLog, 'utf8'));
  const child = spawn(process.execPath, [...n.args, ...free], { env: { ...n.env, FAKE_TIRION_HANG: 'b01' }, stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  for (const t0 = Date.now(); !inFlight(); ) {
    assert.ok(Date.now() - t0 < 300_000, 'night never reached batch 1');
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill('SIGKILL');
  await new Promise((r) => child.once('exit', r));

  const stopped = n.run({ more: free, env: { LC_STOP_AT: new Date(Date.now() - 60_000).toISOString() } });
  assert.equal(stopped.status, 0, stopped.all);
  assert.deepEqual(n.calls().map((c) => [c.batch, c.resumed]), [['b01', false], ['b01', true]], 'b02 never reached Tirion');
  assert.equal(n.journal('b01').landed.status, 'committed');
  assert.deepEqual(n.journal('b02').landed.reasons, [TIME_UP]);
  assert.equal(n.journal('b02').landed.status, 'deferred');
  const report = readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8');
  assert.match(report, /^Stopped on time at \d{4}-\d\d-\d\d \d\d:\d\d UTC: the crew took no new batch after that\. Not reached: b02\.$/m);
  assert.match(report, /b02: not reached before the stop time\. Run the same command again with more hours\?/);

  const later = n.run({ more: free, env: { LC_STOP_AT: '' } });
  assert.equal(later.status, 0, later.all);
  assert.equal(n.journal('b02').landed.status, 'committed', later.all);
  assert.equal(n.commits().length, 2);
});

test('stop time: --wait-for-quota does not wait past the stop time, and the night ends by itself', () => {
  const n = setup();
  const env = { ...n.env, FAKE_TIRION_MODES: JSON.stringify({ [A]: 'quota', [B]: 'quota' }), LC_STOP_AT: new Date(Date.now() + 20_000).toISOString() };
  const r = spawnSync(process.execPath, n.argsFor({ more: [...free, '--wait-for-quota'] }), { env, encoding: 'utf8', timeout: 180_000 });
  assert.equal(r.status, 0, `${r.error ?? ''}${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /night.waiting/);
  for (const id of ['b01', 'b02']) {
    const { landed } = n.journal(id);
    assert.deepEqual([landed.status, landed.reasons, landed.retryAt], ['deferred', [TIME_UP], undefined]);
  }
  assert.match(readFileSync(join(n.runs, 'night0', 'morning-report.md'), 'utf8'), /Not reached: b01, b02\./);
});

test('a key that a tool printed does not reach trace.json, and the trace keeps its shape', () => {
  const n = setup();
  const key = ['sk', 'lcfake0123456789abcdefghij'].join('-'); // built here, so no key sits in the source
  const r = n.run({ more: free, env: { FAKE_TIRION_PRINTS: `tool output: ${key}` } });
  assert.equal(r.status, 0, r.all);
  const text = readFileSync(join(n.runs, 'night0', 'trace.json'), 'utf8');
  assert.ok(!text.includes(key));
  const finished = JSON.parse(text).filter((e) => e.kind === 'subagent.finished');
  assert.equal(finished.length, 2);
  assert.match(finished[0].data.evidence.stderrPreview, /^tirion: session sess_fakeb01\ntool output: \S*redacted\S*\n$/);
  assert.equal(finished[0].data.exitCode, 0);
});
