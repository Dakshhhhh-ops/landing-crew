// Model health: Omega's ToolHealthLedger orders the free models by how their calls went this night.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FileToolHealthStore } from '@future-agi/omega-core';
import { openModelHealth } from './model-health.mjs';
import { providerState } from './providers.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const tempDir = () => { const d = mkdtempSync(join(tmpdir(), 'landing-crew-health-')); dirs.push(d); return d; };
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

const routes = [{ model: 'm1', paid: false }, { model: 'm2', paid: false }];
function open(dir = tempDir(), list = routes) {
  const said = [];
  return { dir, said, health: openModelHealth(dir, list, (event, data) => said.push({ event, ...data })) };
}
const models = (list) => list.map((r) => r.model);

test('a model that failed 3 times goes after the other free models, with one log line saying why', () => {
  const { health, said } = open();
  assert.deepEqual(models(health.order()), ['m1', 'm2']);
  health.record('m1', 'crash');
  health.record('m1', 'rejected');
  assert.deepEqual(models(health.order()), ['m1', 'm2'], 'two calls are not enough to judge');
  health.record('m1', 'incomplete', () => false); // used its requests and changed nothing
  assert.deepEqual(models(health.order()), ['m2', 'm1']);
  assert.deepEqual(models(health.order()), ['m2', 'm1']);
  assert.deepEqual(said, [{ event: 'models.reordered', order: 'm2, m1', reason: 'm1 failed or changed nothing in 3 of 3 calls, so the other free models go first' }]);
  assert.equal(health.summary(), 'm1 3 calls, 0 ok, 1 empty, 2 failed (tried last)');
});

test('good calls bring an unhealthy model back to its place', () => {
  const { health, said } = open();
  for (const outcome of ['crash', 'crash', 'crash']) health.record('m1', outcome);
  assert.deepEqual(models(health.order()), ['m2', 'm1']);
  health.record('m1', 'ok');
  health.record('m1', 'incomplete', () => true); // ran out of requests, but changed files
  health.record('m1', 'ok');
  assert.deepEqual(models(health.order()), ['m1', 'm2']);
  assert.equal(said.at(-1).reason, 'every model is healthy again, so the models go in their given order');
});

test('an unhealthy model is still used when it is the only one left', () => {
  const { dir, health } = open();
  for (const outcome of ['crash', 'crash', 'crash']) health.record('m1', outcome);
  const providers = providerState(dir);
  assert.equal(providers.pick(health.order([routes[0]]), 12).route.model, 'm1', 'the only model of a repair');
  providers.markDown('m2', 'quota', 60_000);
  assert.equal(providers.pick(health.order(), 12).route.model, 'm1', 'the healthy one is out of quota');
});

test('a quota or rate-limit answer, or a Tirion that could not start, is not counted', () => {
  const { dir, health } = open();
  for (const outcome of ['quota', 'rate-limited', 'setup']) health.record('m1', outcome);
  assert.equal(health.summary(), null);
  assert.deepEqual(new FileToolHealthStore(join(dir, 'model-health.json')).load(), []);
  health.record('m1', 'ok');
  assert.equal(health.summary(), 'm1 1 calls, 1 ok, 0 empty, 0 failed');
});

test('a paid route keeps its place; only free models are put back', () => {
  const list = [{ model: 'paid', paid: true }, ...routes];
  const { health } = open(tempDir(), list);
  for (const outcome of ['crash', 'crash', 'crash']) { health.record('paid', outcome); health.record('m1', outcome); }
  assert.deepEqual(models(health.order()), ['paid', 'm2', 'm1']);
});

// A night with the fake Tirion, killed right after the first call was written to the ledger, then started again.
test('the record survives a kill of the night and counts each Tirion call once', () => {
  const dir = tempDir();
  const repo = join(dir, 'repo');
  cpSync(join(here, 'test-fixture'), repo, { recursive: true });
  const g = (...a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' });
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'fixture');
  const runs = join(dir, 'runs');
  const calls = join(dir, 'tirion-calls.jsonl');
  const killed = join(dir, 'killed.txt');
  const tsc = `"${process.execPath}" "${join(here, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const args = ['--import', pathToFileURL(join(here, 'test-fixture', 'kill-at.mjs')).href, join(here, 'night.mjs'), '--repo', repo, '--night', 'n1', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', runs, '--batch-size', '1', '--guide', join(here, 'test-fixture', 'fakeorm-guide.json'), '--retry-backoff', '0.01'];
  const env = { ...process.env, TIRION_CMD: `${process.execPath}|${join(here, 'test-fixture', 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: calls, LANDING_CREW_SPEND_FILE: join(dir, 'spend.json'), LANDING_CREW_PING: 'data:,online', KILL_AT: JSON.stringify(['after-health 1']), KILL_LOG: killed };
  const tries = [];
  do tries.push(spawnSync(process.execPath, args, { env, encoding: 'utf8' })); while (tries.at(-1).status !== 0 && tries.length < 4);
  assert.equal(tries.at(-1).status, 0, tries.at(-1).stdout + tries.at(-1).stderr);
  assert.equal(readFileSync(killed, 'utf8').trim(), 'after-health 1', 'killed once, right after the first call was recorded');
  const made = lines(calls).filter((c) => c.batch !== 'skeptic');
  assert.ok(made.some((c) => c.resumed), 'the killed batch was resumed');
  const [record] = new FileToolHealthStore(join(runs, 'n1', 'model-health.json')).load();
  assert.equal(record.name, 'gemini-3.5-flash');
  assert.equal(record.calls, made.length);
  assert.match(readFileSync(join(runs, 'n1', 'morning-report.md'), 'utf8'), new RegExp(`- Model health: gemini-3\\.5-flash ${made.length} calls, ${made.length} ok, 0 empty, 0 failed\\.`));
});
