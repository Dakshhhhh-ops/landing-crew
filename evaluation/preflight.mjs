// The check before you leave the crew alone for a night. One small night of the test fixture runs with the fake Tirion
// in a temporary folder; Omega turns its trace into a regression case; then WorkflowEvalRunner plays the same workflow of
// crew/night.mjs again in a second temporary folder. It fails when the steps run in another order or the night ends otherwise.
// Usage: npm run preflight
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WorkflowEvalRunner, createWorkflowRegressionSuiteFromTraceEvents } from '@future-agi/omega-core';
import { createRunner, handOut, nightWorkflow, parseArgs } from '../crew/night.mjs';
import { openAudit } from '../crew/permissions.mjs';

const CREW = fileURLToPath(new URL('../crew/', import.meta.url));
const FIXTURE = join(CREW, 'test-fixture');
const NIGHT = 'night0';

// A fresh copy of the fixture project in its own git repository, and the night's arguments for it.
function fixtureNight(dir) {
  const repo = join(dir, 'repo');
  cpSync(FIXTURE, repo, { recursive: true });
  const git = (...a) => spawnSync(process.env.GIT_EXE ?? 'git', ['-c', 'user.name=crew', '-c', 'user.email=crew@example.invalid', ...a], { cwd: repo, encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'fixture');
  const tsc = `"${process.execPath}" "${join(CREW, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  return ['--repo', repo, '--night', NIGHT, '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', join(dir, 'runs'),
    '--batch-size', '1', '--guide', join(FIXTURE, 'fakeorm-guide.json'), '--retry-backoff', '0.01'];
}

// The fake Tirion of the test suite, no keys and no SonarQube, so nothing leaves the machine.
function fakeTirionEnv(dir) {
  const env = { ...process.env, TIRION_CMD: `${process.execPath}|${join(FIXTURE, 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: join(dir, 'tirion-calls.jsonl'),
    LANDING_CREW_SPEND_FILE: join(dir, 'spend.json'), OPENAI_API_KEY: 'not-a-key', LANDING_CREW_PING: 'data:,online' };
  for (const key of ['SONAR_TOKEN', 'SONAR_PROJECT_KEY', 'SONAR_ORGANIZATION']) delete env[key];
  return env;
}

/** Runs the fixture night in `dir` and returns Omega's regression case made from its trace. */
export function recordSuite(dir) {
  const args = fixtureNight(dir);
  const r = spawnSync(process.execPath, [join(CREW, 'night.mjs'), ...args], { env: fakeTirionEnv(dir), encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`the fixture night failed (exit ${r.status}): ${(r.stderr ?? '').slice(-600)}`);
  const trace = join(dir, 'runs', NIGHT, 'trace.json');
  if (!existsSync(trace)) throw new Error('the fixture night left no trace');
  // only the workflow run's own trace: the mailbox and Tirion workers record under traces the eval runner does not read back
  const events = JSON.parse(readFileSync(trace, 'utf8'));
  const runs = new Set(events.filter((e) => e.kind === 'workflow.started').map((e) => e.traceId));
  return createWorkflowRegressionSuiteFromTraceEvents(events.filter((e) => runs.has(e.traceId)), { id: 'preflight', input: { night: NIGHT } });
}

/** Plays the night's workflow (after `change`, for tests) in `dir` with WorkflowEvalRunner and scores it against the suite. */
export async function playSuite(dir, suite, change = (workflow) => workflow) {
  Object.assign(process.env, fakeTirionEnv(dir));
  for (const key of ['SONAR_TOKEN', 'SONAR_PROJECT_KEY', 'SONAR_ORGANIZATION']) delete process.env[key];
  const cfg = parseArgs(fixtureNight(dir));
  // what runNight does before it starts the workflow
  mkdirSync(join(cfg.runDir, 'batches'), { recursive: true });
  cfg.audit = openAudit(cfg.runDir, cfg.night);
  const say = console.log;
  console.log = () => {}; // the crew's own lines also go to the night's log.jsonl
  try {
    await handOut(cfg);
    const { runtime } = createRunner(cfg);
    return await new WorkflowEvalRunner({ runtime, workflow: change(nightWorkflow(cfg)), maxSupersteps: 10_000 }).runSuite(suite);
  } finally {
    console.log = say;
  }
}

/** One line per judge that failed, then a total. */
export function preflightLines(result) {
  const failed = result.caseResults.flatMap((c) => c.judgeResults).filter((j) => !j.passed);
  const lines = failed.map((j) => `FAILED  ${j.id}: ${j.reason}`);
  lines.push(failed.length
    ? `total: the night does not play the same way, ${failed.length} of the recorded checks failed`
    : 'total: the night plays the same steps in the same order and ends the same way');
  return lines;
}

const temp = () => mkdtempSync(join(tmpdir(), 'landing-crew-preflight-'));
const remove = (dir) => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const recorded = temp();
  const played = temp();
  try {
    const result = await playSuite(played, recordSuite(recorded));
    for (const line of preflightLines(result)) console.log(line);
    if (!result.passed) process.exitCode = 1;
  } finally {
    remove(recorded);
    remove(played);
  }
}
