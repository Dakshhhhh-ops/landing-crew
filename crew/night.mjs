// Landing Crew: one night = one durable Omega workflow.
//
//   scout -> [migrate -> verify -> land -> gate] per batch -> full test suite -> [skeptic] -> report
//
// The roles hand work to each other through a durable Omega mailbox (crew/handoffs.mjs): each one acts only on a delivery
// it claimed, and its answer is the next delivery. A failed check (Verifier -> Migrator) or a SonarQube finding
// (Gate -> Migrator) goes back to the same Tirion session, at most MAX_REPAIRS times each
// (the Gate up to MAX_COVERAGE_REPAIRS while tests are all that is missing and coverage rises).
//
// Every finished step is checkpointed to disk (tmp + rename) before the next one
// starts. Run the same command again after a crash or kill -9 and it resumes from
// the last checkpoint: finished steps are skipped, nothing is paid for twice.
//
// Usage:
//   node crew/night.mjs --repo <dir> --night night0 --tsconfig server/tsconfig.json \
//     --pkg typeorm --tsc "pnpm -s typecheck:server" [--test "node server/test/index.mts"] \
//     [--runs runs] [--guide crew/migrations/<pkg>.json] [--batch-size 5] [--tirion-timeout 1800] [--tirion-max-requests 12] \
//     [--coverage-from <earlier nights on this branch, comma separated>] \
//     [--models gemini-a-flash,gemini-b-flash] [--config-set luna] [--wait-for-quota] [--max-night-requests N] \
//     [--pr-repo <you>/<fork> --pr-base develop --push-remote fork] [--lint "<command, gets the changed files>"] [--coverage "<test args with {file}>"] \
//     [--repo-url https://github.com/<you>/<fork>] [--max-crashes 3] [--retry-backoff 30] [--retry-stall 120] [--scan-retry-wait 60] \
//     [--test-files-at-once 4 [--test-private-dir CONFIG_DIRECTORY]] [--parallel 2] [--test-limit 2700] \
//     [--skeptic <the project before the upgrade>]
// --test-limit: seconds the related tests of one batch may run before they are stopped (default 45 minutes).
// --models: free models, tried in order. --config-set: a paid Tirion config set, tried before them, under the
// project's spend cap; on its own it has no free fallback.
// --test-files-at-once: run a node:test repo's test files side by side (crew/fast-tests.cjs); --test-private-dir names the
// env variable that gives each test file its own data folder, so they share nothing on disk.
// --parallel 2: Tirion edits the next batch in a second worktree (<repo>.landing-crew-lane) while this one is checked; batches
// still land one by one, each checked on top of everything landed before it. Batches that may touch the same files never overlap.
// If no model is available the batch is deferred: run the same command again later to pick it up.
// --skeptic: after the full test suite, crew/behaviour/skeptic.mjs gets the diff from the plan's base to HEAD and a free
// model of --models (the next one when a model has no quota); its result is runs/<night>/skeptic.json and goes in the report.
// --scout: another scout for the upgrade phase (crew/scout-tsc.mjs, crew/behaviour/scout.mjs); it gets <repo> <out.json>
// and writes {hits:[{id,file,line,symbol,problem}]}. --edit-under <dir/>: let Tirion follow a cause into other files there.
// --pr-repo: turns on the SonarQube gate. Each landed batch is pushed and scanned as part of one PR inside that
// repo, opened by the crew (or given with --pr <number>). Needs SONAR_TOKEN, SONAR_PROJECT_KEY and SONAR_ORGANIZATION.
// Env: TIRION_CMD (default "tirion"; "|" separates a program from its leading args),
//      LANDING_CREW_SPEND_FILE (default ~/.landing-crew-spend.json), SKEPTIC_CMD (default node crew/behaviour/skeptic.mjs),
//      GH_EXE (default "gh"; "|" as in TIRION_CMD),
//      LC_STOP_AT (set by crew/shift.mjs from LC_SHIFT_HOURS: after it the night takes no new batch)
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, parse, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AgentWorkflowRunner,
  FileOmegaDurableTaskJournalStore,
  FileOmegaProofReceiptStore,
  FileSubagentSessionStore,
  LocalSandbox,
  OmegaRuntime,
  ProviderRegistry,
  SubagentSupervisor,
  ToolRegistry,
  compensateOmegaDurableTaskEpoch,
  createOmegaEvidenceProofReceipt,
  createOmegaWorktreeLease,
  defineWorkflow,
  evaluateOmegaWorktreeScopeHandoff,
  omegaDurableTaskCompensationReceiptToJson,
  redactSecretsInText,
  inputStep,
  outputStep,
  runOmegaDurableTaskEpoch,
  tool,
  toolStep,
  transitionOmegaWorktreeLease,
  workflowEdge,
} from '@future-agi/omega-core';
import { addedLines, changedLineCoverage, currentRecords } from './coverage.mjs';
import { renderComic } from './comic.mjs';
import { downgrades, guardReasons, onlyLoaded, proofVerdict, testsFailed } from './guards.mjs';
import { runLimited, runLimitedSync } from './limit.mjs';
import { Mailbox } from './handoffs.mjs';
import { alive, takeLock } from './lock.mjs';
import { act, openAudit } from './permissions.mjs';
import { waitForNetwork } from './network.mjs';
import { classify, ledgerEntries, providerState, reserve, routesOf, settle } from './providers.mjs';
import { BUDGET_REACHED, nightTokens, openBudget } from './budget.mjs';
import { nightCost } from './costs.mjs';
import { TIME_UP, stopTime } from './stop-time.mjs';
import { impactFor, renderReport } from './report.mjs';
import { discordMessage, sendToDiscord } from './discord.mjs';
import { toSonar } from './sonar-external.mjs';
import { nightTrace, withRedactedTrace } from './trace.mjs';
import { earlierNights, projectName, remember, safely } from './memory.mjs';
import { openModelHealth } from './model-health.mjs';
import { refutedPrompt } from './repair-prompt.mjs';
import { MAX_COVERAGE_REPAIRS, MAX_REPAIRS, SONAR_MCP, coverageOf, mayRepairAgain, sonarGate, sonarMeasures, sonarRule, tirionFixPrompt } from './sonar-gate.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
// TypeORM 1 refuses missing search values; 'ignore' turns that off for the whole database.
export const GUARD = /eslint-disable|@ts-ignore|@ts-expect-error|NOSONAR|:\s*any\b|\bas any\b|\.skip\(|\.only\(|\b(undefined|null):\s*['"]ignore['"]/;
const isTest = (f) => /\.(test|spec)\.ts$|\/test\//.test(f);

export function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    if (key === 'wait-for-quota') { a[key] = true; i -= 1; } else a[key] = argv[i + 1];
  }
  if (!a.repo || !a.night || !a.tsconfig || !a.pkg || !a.tsc) {
    throw new Error('required: --repo --night --tsconfig --pkg --tsc');
  }
  const num = (key, fallback) => {
    const n = Number(a[key] ?? fallback);
    if (!(n > 0) && !(key === 'scan-retry-wait' && n === 0)) throw new Error(`--${key} must be a positive number`);
    return n;
  };
  if (a['pr-repo'] && !(process.env.SONAR_TOKEN && process.env.SONAR_PROJECT_KEY && process.env.SONAR_ORGANIZATION)) {
    throw new Error('--pr-repo needs SONAR_TOKEN, SONAR_PROJECT_KEY and SONAR_ORGANIZATION');
  }
  if (![undefined, '1', '2'].includes(a.parallel)) throw new Error('--parallel must be 1 or 2');
  if (a.skeptic && !existsSync(a.skeptic)) throw new Error(`--skeptic: no such folder: ${a.skeptic}`);
  const runDir = resolve(a.runs ?? join(HERE, '..', 'runs'), a.night);
  return {
    repo: resolve(a.repo),
    project: projectName(resolve(a.repo)), // names the lesson store (crew/memory.mjs)
    night: a.night,
    repoUrl: a['repo-url'], // for commit links in the report
    tsconfig: a.tsconfig,
    pkg: a.pkg,
    tscCmd: a.tsc,
    testCmd: a.test,
    coverage: a.coverage,
    // crew (default): the Verifier refuses changed lines no test runs. sonarqube: the lcov still goes to SonarQube, whose new-code coverage condition is then the only judge
    coverageJudge: a['coverage-judge'] ?? 'crew',
    testFilesAtOnce: num('test-files-at-once', 1),
    testLimit: num('test-limit', COMMAND_LIMIT / 1000) * 1000,
    parallel: num('parallel', 1),
    testPrivateDir: a['test-private-dir'],
    coverageFrom: (a['coverage-from'] ?? '').split(',').filter(Boolean).map((night) => resolve(a.runs ?? join(HERE, '..', 'runs'), night)),
    lintCmd: a.lint,
    scoutCmd: a.scout,
    editUnder: a['edit-under'],
    skeptic: a.skeptic ? resolve(a.skeptic) : null, // the project before the upgrade
    gate: a['pr-repo'] ? {
      prRepo: a['pr-repo'], prBase: a['pr-base'] ?? 'main', remote: a['push-remote'] ?? 'origin',
      token: process.env.SONAR_TOKEN, projectKey: process.env.SONAR_PROJECT_KEY, organization: process.env.SONAR_ORGANIZATION,
      hostUrl: process.env.SONAR_HOST_URL, pr: Number(a.pr) || null,
    } : null,
    // read-only SonarQube calls: before/after numbers for the report, rule texts for the prompt
    sonar: process.env.SONAR_TOKEN && process.env.SONAR_PROJECT_KEY ? {
      token: process.env.SONAR_TOKEN, projectKey: process.env.SONAR_PROJECT_KEY, organization: process.env.SONAR_ORGANIZATION, hostUrl: process.env.SONAR_HOST_URL,
    } : null,
    batchSize: num('batch-size', 5),
    tirionTimeout: num('tirion-timeout', 1800),
    tirionMaxRequests: num('tirion-max-requests', 12),
    maxNightRequests: num('max-night-requests', Infinity),
    maxCrashes: Math.min(num('max-crashes', 3), 10), // Omega allows at most 10 attempts per step
    retryBackoff: num('retry-backoff', 30),
    retryStall: num('retry-stall', 120),
    scanRetryWait: num('scan-retry-wait', 60),
    waitForQuota: a['wait-for-quota'] ?? false,
    routes: routesOf({ configSet: a['config-set'], models: (a.models ?? (a['config-set'] ? '' : 'gemini-3.5-flash')).split(',').filter(Boolean) }),
    runDir,
    nightTokens: nightTokens(), // LC_NIGHT_TOKENS: the most tokens this night may use, over every model
    stopAt: stopTime(), // LC_STOP_AT: after it no new batch is started; the one in flight finishes
    guide: JSON.parse(readFileSync(a.guide ?? join(HERE, 'migrations', `${a.pkg}.json`), 'utf8')).replacements,
  };
}

// ---------- small helpers ----------
// env for the target's test command: side by side when asked, otherwise nothing changes
export const testEnv = (cfg, nodeOptions = process.env.NODE_OPTIONS ?? '') => cfg.testFilesAtOnce > 1 ? {
  NODE_OPTIONS: `${nodeOptions} --require "${join(HERE, 'fast-tests.cjs').replaceAll('\\', '/')}"`.trim(), // NODE_OPTIONS reads a backslash as an escape
  TEST_FILES_AT_ONCE: String(cfg.testFilesAtOnce),
  ...(cfg.testPrivateDir ? { TEST_PRIVATE_DIR: cfg.testPrivateDir } : {}),
} : {};
// the target repo's own scripts never see our keys
const SECRET_ENV = /(_API_KEY|_TOKEN|_WEBHOOK_URL)$/;
const withoutSecrets = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !SECRET_ENV.test(k)));
// A hung test must not hang the night: seerr's whole suite takes minutes, so nothing honest needs this long.
const COMMAND_LIMIT = 45 * 60_000;
const PROOF_LIMIT = 10 * 60_000;
// Through crew/limit.mjs, so a stop at the limit ends what the command started too, not only its shell.
export const sh = (cmd, cwd, limit = COMMAND_LIMIT, env = {}) => {
  const r = runLimitedSync(cmd, cwd, limit, { ...withoutSecrets(), ...env });
  // out = stdout only (git file lists); all = stdout + stderr (tool output to scan); a command that could not start or died by a signal: 1
  return { code: r.stopped ? null : r.code ?? 1, out: r.out, all: r.all, stopped: r.stopped };
};
// The same as sh, without blocking: with --parallel, Tirion's lane must keep running while the tests do.
export const shAsync = (cmd, cwd, limit = COMMAND_LIMIT, env = {}) => runLimited(cmd, cwd, limit, { ...withoutSecrets(), ...env });
const shFor = (cfg) => (cfg.parallel > 1 ? shAsync : sh);
// A git that was cut off leaves index.lock behind, and then every git that writes the index fails.
const git = (cfg, args) => {
  const r = sh(`git ${args}`, cfg.repo);
  return r.code !== 0 && r.all.includes('index.lock') ? afterIndexLock(cfg, args, r) : r;
};
const STALE_LOCK_WAIT = 10_000;
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const lockStamp = (s) => s && `${s.ino} ${s.size} ${s.mtimeMs}`;
// Another git may really be running, so wait for its lock to go. A lock that stays the same for cfg.staleLockWait is stale:
// only that one file is deleted, which is safe as the night holds landing-crew.lock and runs one git at a time in this checkout.
function afterIndexLock(cfg, args, failed) {
  const wait = cfg.staleLockWait ?? STALE_LOCK_WAIT;
  const lock = resolve(cfg.repo, sh('git rev-parse --git-path index.lock', cfg.repo).out.trim()); // a worktree has its own
  let seen = lockStamp(statSync(lock, { throwIfNoEntry: false }));
  let since = Date.now();
  let r = failed;
  for (let tries = 0; tries < 100 && r.code !== 0 && r.all.includes('index.lock'); tries++) {
    pause(wait / 10);
    const now = lockStamp(statSync(lock, { throwIfNoEntry: false }));
    if (now && now === seen && Date.now() - since >= wait) return withoutStaleLock(cfg, args, lock);
    if (now !== seen) { seen = now; since = Date.now(); }
    r = sh(`git ${args}`, cfg.repo);
  }
  return r;
}
function withoutStaleLock(cfg, args, lock) {
  const ageSeconds = Math.round((Date.now() - statSync(lock).mtimeMs) / 1000);
  rmSync(lock);
  log(cfg, 'git.stale-lock', { lock, ageSeconds, command: `git ${args}` });
  return sh(`git ${args}`, cfg.repo);
}
// for a git whose failure must stop the night rather than leave the tree as it is
const must = (cfg, args) => {
  const r = git(cfg, args);
  if (r.code !== 0) throw new Error(`git ${args} failed: ${r.all.trim()}`);
  return r;
};
const list = (cfg, args) => git(cfg, args).out.split('\n').map((s) => s.trim()).filter(Boolean);
const untracked = (cfg) => list(cfg, 'ls-files --others --exclude-standard');
// Compared with HEAD, because Tirion sometimes stages its work. New files count, except those that were there before the night.
const newFiles = (cfg) => { const before = new Set(scout(cfg).untracked ?? []); return untracked(cfg).filter((f) => !before.has(f)); };
const changedFiles = (cfg) => [...list(cfg, 'diff HEAD --name-only'), ...newFiles(cfg)];
// Safe because a night only starts on a clean tree: every change since then is Tirion's.
export const rollback = (cfg) => {
  must(cfg, 'reset -q');
  must(cfg, 'checkout -- .');
  for (const f of newFiles(cfg)) rmSync(join(cfg.repo, f), { force: true });
};
const tail = (r) => `${r.error ?? ''}${r.all ?? `${r.stdout ?? ''}${r.stderr ?? ''}`}`.trim().slice(-300);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const writeJsonAtomic = (path, value) => {
  writeFileSync(`${path}.tmp`, JSON.stringify(value, null, 2));
  renameSync(`${path}.tmp`, path);
};
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);

// The one place the night writes its lines: log.jsonl, and stdout, which the shift copies into its text log.
// A key in a tool's output or a model's answer is masked here, both Omega's known shapes and the night's own keys.
export function log(cfg, event, data = {}) {
  const line = { ts: new Date().toISOString(), night: cfg.night, event, ...data };
  const text = event === 'handoff'
    ? `${line.ts} handoff ${data.from} -> ${data.to} ${data.batch}: ${data.text}`
    : `${line.ts} ${event} ${Object.entries(data).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' ')}`;
  const values = Object.entries(process.env).filter(([k]) => SECRET_ENV.test(k)).map(([, v]) => v);
  appendFileSync(join(cfg.runDir, 'log.jsonl'), `${redactSecretsInText(JSON.stringify(line), { values })}\n`);
  console.log(redactSecretsInText(text, { values }));
}

const journalPath = (cfg, id) => join(cfg.runDir, 'batches', `${id}.json`);
const readJournal = (cfg, id) => readJson(journalPath(cfg, id), { id, attempts: 0 });
const saveJournal = (cfg, j) => writeJsonAtomic(journalPath(cfg, j.id), j);
const mailbox = (cfg) => (cfg.mailbox ??= new Mailbox(cfg.runDir, cfg.night, (event, data) => log(cfg, event, data)));
const nightBudget = (cfg) => (cfg.nightTokens ? (cfg.budget ??= openBudget(cfg.runDir, cfg.nightTokens, (event, data) => log(cfg, event, data))) : null);
// asked before every Tirion worker; runBatch counts the attempt it starts as the next one
const budgetAdmits = (cfg, batchId, j) => nightBudget(cfg)?.admits(batchId, j.attempts + 1) ?? true;
// The order in which models are tried, by how their calls went this night (crew/model-health.mjs).
const modelHealth = (cfg) => (cfg.health ??= openModelHealth(cfg.runDir, cfg.routes, (event, data) => log(cfg, event, data)));
// What Tirion has changed so far, so one call can be told to have changed something or not.
// The commit id is in it because a Tirion that commits its own work leaves no diff.
export const workState = (cfg) => [git(cfg, 'rev-parse HEAD').out, git(cfg, 'diff HEAD').out, ...newFiles(cfg).map((f) => `${f}\n${readFileSync(join(cfg.repo, f), 'utf8')}`)].join('\n');

// ---------- Scout: plan the night once, reuse the plan on resume ----------
const runScout = (cfg, out) => (cfg.scoutCmd
  ? spawnSync(`${cfg.scoutCmd} "${cfg.repo}" "${out}"`, { shell: true, encoding: 'utf8', env: withoutSecrets(), timeout: COMMAND_LIMIT })
  : spawnSync(process.execPath, [join(HERE, 'scout-deprecations.mjs'), cfg.repo, cfg.tsconfig, cfg.pkg, out], { encoding: 'utf8', timeout: COMMAND_LIMIT }));

export function scout(cfg) {
  const planPath = join(cfg.runDir, 'plan.json');
  if (existsSync(planPath)) return readJson(planPath);
  const out = join(cfg.runDir, 'scout.json');
  const r = runScout(cfg, out);
  if (r.status !== 0) throw new Error(`scout failed: ${r.error?.message ?? ''} ${r.stderr}`);
  // a custom scout may say what its work is called: unit, intro (for the prompt), subject (for the commit)
  const { hits: all, needsHuman, unit, intro, subject } = readJson(out);
  const hits = all.filter((h) => h.problem || cfg.guide[h.symbol]);
  // Batches never split a file, so line numbers stay valid for every batch.
  const byFile = new Map();
  // Scenarios with one shared symptom stay together too, because one fix usually settles them all.
  for (const h of hits) byFile.set(h.group ?? h.file, [...(byFile.get(h.group ?? h.file) ?? []), h]);
  const batches = [];
  let cur = [];
  for (const fileHits of byFile.values()) {
    if (cur.length && cur.length + fileHits.length > cfg.batchSize) { batches.push(cur); cur = []; }
    cur.push(...fileHits);
  }
  if (cur.length) batches.push(cur);
  const plan = {
    createdAt: new Date().toISOString(),
    pkg: cfg.pkg,
    base: git(cfg, 'rev-parse HEAD').out.trim(), // the Skeptic's diff starts here
    total: hits.length,
    untracked: untracked(cfg),
    ...(needsHuman && { needsHuman }),
    unit,
    intro,
    subject,
    batches: batches.map((b, i) => ({ id: `b${String(i + 1).padStart(2, '0')}`, files: [...new Set(b.map((h) => h.file))], hits: b })),
  };
  writeJsonAtomic(planPath, plan);
  log(cfg, 'scout.planned', { deprecatedUses: plan.total, batches: plan.batches.length });
  return plan;
}

const batchOf = (cfg, id) => scout(cfg).batches.find((b) => b.id === id);

// Scout hands every batch to the Migrator, and hands a deferred one out again on a later pass.
export async function handOut(cfg) {
  const box = mailbox(cfg);
  const plan = scout(cfg);
  await box.open(`Finish the ${cfg.pkg} migration in ${plan.batches.length} batches`);
  for (const b of plan.batches) {
    const last = (await box.chain(b.id)).at(-1);
    const { landed, sonar } = readJournal(cfg, b.id);
    const again = last?.message.to.id === 'herald' && landed?.status === 'deferred';
    if (last ? !again : sonar || landed?.status === 'refused') continue;
    const uses = `${b.hits.length} ${plan.unit ?? 'deprecated use'}${b.hits.length === 1 ? '' : 's'} in ${b.files.length} file${b.files.length === 1 ? '' : 's'}`;
    await box.send('scout', 'migrator', b.id, again ? `try again: ${uses}` : uses, { job: 'migrate', files: b.files }, last);
  }
}

// Repairs a batch had since it landed, whoever asked for them: the Gate and the Verifier share MAX_REPAIRS.
async function repairsSinceLanding(cfg, batchId) {
  const chain = await mailbox(cfg).chain(batchId);
  const now = chain.slice(chain.findLastIndex((d) => d.message.from.id === 'scout'));
  const landed = now.findIndex((d) => d.message.from.id === 'lander' && d.message.to.id === 'gate');
  return landed < 0 ? 0 : now.slice(landed).filter((d) => d.message.to.id === 'migrator').length;
}

// How often a role already sent this batch back since Scout last handed it out.
async function roundsBy(cfg, batchId, role) {
  const chain = await mailbox(cfg).chain(batchId);
  return chain.slice(chain.findLastIndex((d) => d.message.from.id === 'scout')).filter((d) => d.message.from.id === role && d.message.to.id === 'migrator').length;
}

// ---------- Migrator: Tirion is the only thing that edits code ----------
// The test next to a batch's file: Tirion may add to it, or create it, to cover a line it changed.
const besideTests = (files) => files.filter((f) => !isTest(f)).map((f) => f.replace(/\.ts$/, '.test.ts'));
export const mayEdit = (cfg, batch, f) => batch.files.includes(f) || besideTests(batch.files).includes(f) || Boolean(cfg.editUnder && f.startsWith(cfg.editUnder));
const scope = (cfg, batch) => (cfg.editUnder
  ? `The cause may be in another file. You may edit any file under ${cfg.editUnder}, but only add to test files; make the smallest change that fixes the cause, in every place it occurs.`
  : [`Edit only these files: ${batch.files.join(', ')}.`, ...(besideTests(batch.files).length ? [`You may also add tests, without removing any, in: ${besideTests(batch.files).join(', ')}.`] : [])].join('\n'));

// The same scope as Omega's worktree lease, held by the batch's Tirion worker. Made once and kept in the batch's journal,
// so a restarted night finds it; our own guard (mayEdit) stays beside it.
export const leaseFor = (cfg, batch, baseRef) => createOmegaWorktreeLease({
  leaseId: `lease-${cfg.night}-${batch.id}`,
  owner: { id: `migrator/${batch.id}`, kind: 'subagent', name: 'Tirion' },
  paths: [...batch.files, ...besideTests(batch.files), ...(cfg.editUnder ? [cfg.editUnder] : [])],
  ...(baseRef && { baseRef }),
  metadata: { night: cfg.night, batch: batch.id },
});
function holdLease(cfg, j, batch) {
  if (j.lease) return;
  j.lease = leaseFor(cfg, batch, j.startSha);
  saveJournal(cfg, j);
  log(cfg, 'lease.held', { batch: batch.id, lease: j.lease.leaseId, paths: j.lease.paths });
}
// The files git says were changed, compared with the lease by Omega. Returns the files outside it.
export const outsideLease = (lease, changed, sessionId) => evaluateOmegaWorktreeScopeHandoff({
  writeScope: lease.paths, changedFiles: changed, workerId: lease.owner.id, ...(sessionId && { sessionId }), metadata: { leaseId: lease.leaseId },
}).outsideWriteScopeFiles;
// A batch in its final state gives its files back.
function releaseLease(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (!isFinal(j) || j.lease?.status !== 'active') return;
  j.lease = transitionOmegaWorktreeLease({ lease: j.lease, status: 'released', actorId: 'landing-crew/lander', reason: j.landed.status });
  saveJournal(cfg, j);
  log(cfg, 'lease.released', { batch: batchId, lease: j.lease.leaseId, status: j.landed.status });
}

// SonarQube's own text for the rules a batch breaks, fetched once per night (sonar-rules.json) so a resume asks again only for what failed.
const RULE_KEY = /^\w+:S\d+$/;
const rulesPath = (cfg) => join(cfg.runDir, 'sonar-rules.json');
async function fetchRules(cfg, batch) {
  if (!cfg.sonar) return;
  const rules = readJson(rulesPath(cfg), {});
  const missing = [...new Set(batch.hits.map((h) => h.symbol))].filter((k) => RULE_KEY.test(k) && !rules[k]);
  if (!missing.length) return;
  for (const key of missing) rules[key] = await sonarRule({ ...cfg.sonar, key });
  writeJsonAtomic(rulesPath(cfg), rules);
}

export function prompt(cfg, batch, lessons = '') {
  const lines = batch.hits.map((h) => `- ${h.file}:${h.line} \`${h.symbol}\`: ${h.problem ?? cfg.guide[h.symbol]}`);
  const rules = readJson(rulesPath(cfg), {});
  const known = [...new Set(batch.hits.map((h) => h.symbol))].filter((k) => rules[k]);
  return [
    cfg.scoutCmd ? `Landing Crew batch ${batch.id}. ${scout(cfg).intro ?? `${cfg.pkg} was just upgraded to a new major version in this repository. Fix what that broke:`}`
      : `Landing Crew batch ${batch.id}. Migrate these deprecated ${cfg.pkg} uses to their replacements:`,
    ...lines,
    ...(known.length ? ['What these SonarQube rules mean:', ...known.map((k) => `- ${k} (${rules[k].name}): ${rules[k].text}`)] : []),
    ...(lessons ? [lessons] : []),
    scope(cfg, batch),
    'Keep all other behaviour exactly the same. Never add eslint-disable, @ts-ignore, @ts-expect-error, NOSONAR or `any`, never set invalidWhereValuesBehavior to \'ignore\'; never skip, delete or weaken a test assertion.',
    'Do not run builds, tests or linters, and never run a git command that changes anything (add, commit, reset, checkout, restore, stash). The crew verifies and commits your change itself; if you did commit, it has already undone that commit and kept your edits.',
  ].join('\n');
}

// Lessons from earlier nights (crew/memory.mjs) only inform Tirion; a store that cannot be read leaves the prompt as it was.
const sayTo = (cfg) => (event, data) => log(cfg, event, data);
const lessonsFor = (cfg, batch) => safely(sayTo(cfg), 'recall', () => earlierNights(cfg, batch, sayTo(cfg)), '');

const SHORT_WAITS = 3;
const pastStop = (cfg) => cfg.stopAt !== null && Date.now() >= cfg.stopAt;

export async function migrate(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  // Landed as deferred means an earlier pass gave up on it: this pass starts the batch over.
  if (j.landed?.status === 'deferred') {
    for (const k of ['migrated', 'verified', 'landed', 'sessionId', 'crashes', 'lastExit', 'repairReasons', 'startSha', 'checked', 'patch', 'adopted', 'unstableRepairs']) delete j[k];
    saveJournal(cfg, j);
  }
  if (j.migrated) { log(cfg, 'migrate.skip', { batch: batchId, reason: 'already migrated' }); return j.migrated; }
  const finish = (migrated) => {
    j.migrated = { sessionId: j.sessionId ?? null, changedFiles: changedFiles(cfg), usage: j.usage ?? null, ...migrated };
    saveJournal(cfg, j);
    return j.migrated;
  };
  const defer = (reasons, retryAt) => {
    log(cfg, 'migrate.deferred', { batch: batchId, reasons, retryAt });
    return finish({ ...j.lastExit, stop: { status: 'deferred', reasons, retryAt } });
  };
  // a batch with a session is the one in flight: it goes on to its end
  if (pastStop(cfg) && !j.sessionId) return defer([TIME_UP]);
  const batch = batchOf(cfg, batchId);
  await fetchRules(cfg, batch);
  const providers = providerState(cfg.runDir);

  for (let waits = 0; ;) {
    const night = providers.requestsLeft(cfg.maxNightRequests);
    if (night.left <= 0) return defer(['night request cap'], night.retryAt);
    const { route, reasons, retryAt, short } = providers.pick(modelHealth(cfg).order(), cfg.tirionMaxRequests);
    if (!route) {
      if (!short || waits >= SHORT_WAITS) return defer(reasons, retryAt);
      waits += 1;
      log(cfg, 'migrate.waiting', { batch: batchId, reasons, until: retryAt });
      await sleep(Math.max(0, Date.parse(retryAt) - Date.now()));
      continue;
    }
    const maxRequests = Math.min(cfg.tirionMaxRequests, night.left);
    if (!budgetAdmits(cfg, batchId, j)) return finish({ ...j.lastExit, stop: { status: 'refused', reasons: [BUDGET_REACHED] } });
    const { r, res, outcome, waitMs, quotaModel } = await runBatch(cfg, batch, j, route, maxRequests, providers);
    const failure = { batch: batchId, model: route.model, outcome, exit: r.status, session: j.sessionId ?? null, stderr: `${r.error ?? ''}${r.stderr}`.slice(-600) };

    if (outcome === 'ok' || outcome === 'incomplete') {
      if (outcome === 'incomplete' && maxRequests < cfg.tirionMaxRequests) {
        log(cfg, 'migrate.retryable', failure);
        return defer(['night request cap'], providers.requestsLeft(cfg.maxNightRequests).retryAt);
      }
      const done = finish({ ...j.lastExit, outcome: res.outcome ?? null });
      log(cfg, 'migrate.done', { batch: batchId, model: route.model, exit: r.status, classification: done.classification, session: j.sessionId, changed: done.changedFiles, ...(r.status !== 0 ? { stderr: failure.stderr } : {}) });
      return done;
    }
    log(cfg, 'migrate.retryable', failure);
    if (outcome === 'connection' && await waitForNetwork((event, data) => log(cfg, event, data))) continue; // our line was down, not the model
    if (outcome === 'crash') {
      j.crashes = (j.crashes ?? 0) + 1;
      saveJournal(cfg, j);
      if (j.crashes >= cfg.maxCrashes) return finish({ ...j.lastExit, stop: { status: 'refused', reasons: ['tirion crashed'] } });
      throw new Error(`tirion crashed (exit ${r.status}) on ${batchId}; retrying`); // Omega's step retry resumes the session
    }
    if (r.status === 3 && j.sessionId) {
      startOver(cfg, j); // the saved session no longer exists
    } else if (outcome === 'setup') {
      throw new Error(`tirion could not start (exit ${r.status}): ${failure.stderr}`); // not the batch's fault: stop the night
    } else if (outcome === 'rejected' && r.resumed) {
      startOver(cfg, j); // the provider may be refusing this session's history, not the model
    } else {
      for (const model of new Set([route.model, quotaModel ?? route.model])) providers.markDown(model, outcome, waitMs);
    }
  }
}

function startOver(cfg, j) {
  delete j.sessionId;
  saveJournal(cfg, j);
}

// One Tirion process for this batch, with its requests, tokens and spend recorded.
async function runBatch(cfg, batch, j, route, maxRequests, providers, repairText) {
  // Tirion prints its session id as soon as it starts; we save it at once, so a kill
  // mid-call resumes that session (--resume) instead of paying for the batch again.
  const resumed = Boolean(j.sessionId);
  if (!resumed && !repairText) rollback(cfg);
  const before = workState(cfg);
  j.startSha ??= git(cfg, 'rev-parse HEAD').out.trim();
  holdLease(cfg, j, batch);
  j.attempts += 1;
  saveJournal(cfg, j);
  const resultFile = join(cfg.runDir, 'batches', `${batch.id}.tirion.json`);
  rmSync(resultFile, { force: true }); // a crash writes none, and must not be read as the previous run
  const reservation = route.paid ? reserve({ night: cfg.night, batch: batch.id, session: j.sessionId ?? null, model: route.model, maxRequests: cfg.tirionMaxRequests }) : null;
  log(cfg, 'migrate.started', { batch: batch.id, files: batch.files, uses: batch.hits.length, attempt: j.attempts, model: route.model, resume: j.sessionId ?? null });

  const [cmd, ...pre] = (process.env.TIRION_CMD ?? 'tirion').split('|');
  const args = [
    ...pre,
    '--prompt', repairText ?? prompt(cfg, batch, await lessonsFor(cfg, batch)),
    '--format', 'result-json',
    '--result-file', resultFile,
    '--prompt-permission-mode', 'auto-approve-ask',
    '--timeout', String(cfg.tirionTimeout),
    '--max-model-requests', String(maxRequests),
    // --max-model-requests does not count subagents, memory extraction or the router
    '--no-subagents', '--no-memory-auto-save',
    ...route.args,
    ...(resumed ? ['--resume', j.sessionId, '--no-resume-picker'] : []),
  ];
  const r = await superviseTirion(cfg, batch, cmd, args, { ...process.env, SONAR_TOKEN: undefined, TIRION_ROUTING_ENABLED: 'false', ...route.env }, (sessionId) => {
    if (j.sessionId === sessionId) return;
    j.sessionId = sessionId;
    saveJournal(cfg, j);
    log(cfg, 'migrate.session', { batch: batch.id, session: sessionId });
  }, j.sessionId);
  let res = {};
  try { res = readJson(resultFile, {}); } catch { /* cut off while writing: same as no result */ }
  j.sessionId = res.session_id ?? j.sessionId;
  const verdict = classify(r, res);
  modelHealth(cfg).record(route.model, verdict.outcome, () => workState(cfg) !== before);
  providers.addRequests(addUsage(j, res));
  nightBudget(cfg)?.settle(res.usage?.turn);
  j.lastExit = { exit: r.status, classification: res.exit_classification ?? null };
  (j.modelsTried ??= []).push({ model: route.model, outcome: verdict.outcome });
  if (j.migrated) j.migrated.usage = j.usage ?? null; // a repair adds to the batch's bill
  saveJournal(cfg, j);
  if (reservation) {
    const unpriced = settle(reservation, { status: r.status, error: r.error, res, session: j.sessionId });
    if (unpriced) providers.markDown(route.model, `no known price for ${unpriced}`, null);
  }
  return { r: { ...r, resumed }, res, ...verdict };
}

// Send a problem back to the Tirion session that made the change. Returns false when no model could take it.
// A model that fails on its provider's side hands the repair to the next one. Each model is asked once:
// a short markDown (a rate limit can say "retry in 0s") must not bring it back, so this always ends.
async function repair(cfg, batch, j, text) {
  const providers = providerState(cfg.runDir);
  const asked = new Set();
  for (;;) {
    const { left } = providers.requestsLeft(cfg.maxNightRequests);
    const routes = cfg.routes.filter((route) => !asked.has(route.model));
    const { route, reasons } = left > 0 ? providers.pick(modelHealth(cfg).order(routes), cfg.tirionMaxRequests) : { reasons: ['night request cap'] };
    if (!route) { log(cfg, 'repair.unavailable', { batch: batch.id, reasons: [...[...asked].map((m) => `${m}: already asked for this repair`), ...reasons] }); return false; }
    if (!budgetAdmits(cfg, batch.id, j)) { log(cfg, 'repair.unavailable', { batch: batch.id, reasons: [BUDGET_REACHED] }); return false; }
    const { outcome, down } = await repairWith(cfg, batch, j, text, providers, route, left);
    if (outcome === 'ok' || outcome === 'incomplete') return true;
    if (['crash', 'setup'].includes(outcome)) return false;
    for (const model of down) asked.add(model);
  }
}

// One try of a repair. down: the models it marked down, none when our own line was down.
async function repairWith(cfg, batch, j, text, providers, route, left) {
  const { r, outcome, waitMs, quotaModel } = await runBatch(cfg, batch, j, route, Math.min(cfg.tirionMaxRequests, left), providers, `Landing Crew batch ${batch.id}, repair.\n${text}`);
  log(cfg, 'repair.done', { batch: batch.id, model: route.model, outcome, exit: r.status });
  if (['ok', 'incomplete', 'crash', 'setup'].includes(outcome)) return { outcome, down: [] };
  if (outcome === 'connection' && await waitForNetwork((event, data) => log(cfg, event, data))) return { outcome, down: [] };
  const down = [...new Set([route.model, quotaModel ?? route.model])];
  for (const model of down) providers.markDown(model, outcome, waitMs);
  return { outcome, down };
}

// Tirion's usage.session is a running total over every resume of a session, so only the growth is added.
// Returns the model requests this run made; a run that reported nothing counts as one.
function addUsage(j, res) {
  const total = res.usage?.session;
  const seen = j.sessionUsage?.id === j.sessionId ? j.sessionUsage : { id: j.sessionId };
  const grown = {};
  for (const [key, field] of [['input', 'input_tokens'], ['output', 'output_tokens'], ['requests', 'provider_request_attempts']]) {
    if (!Number.isFinite(total?.[field])) continue;
    grown[key] = Math.max(0, total[field] - (seen[key] ?? 0));
    seen[key] = total[field];
    j.usage = { input: null, output: null, requests: null, ...j.usage };
    j.usage[key] += grown[key];
  }
  j.sessionUsage = seen;
  return grown.requests ?? 1;
}

// Tirion runs as a worker of Omega's SubagentSupervisor, which keeps a record of every call in tirion-workers.json
// and marks the one that was running when the night died. Omega's CommandSubagentRunner starts it in a LocalSandbox:
// stderr streams to us chunk by chunk (the session id is saved the moment it is printed), our signal stops a call that
// only repeats provider retries, and the sandbox passes only the env we hand it (Tirion's keys in, SONAR_TOKEN out).
const SPAWNED = Symbol.for('omega.sandbox.spawn-observer'); // Omega tells this callback the pid it started (sandbox.js:6227-6239)
class TirionSandbox extends LocalSandbox {
  constructor(cfg) {
    // shared: Tirion keeps the host's TMP/TEMP; timeoutMs: the local sandbox otherwise caps every command at 30 s
    super({ mode: 'local', root: cfg.repo, tempDirectory: 'shared', timeoutMs: (cfg.tirionTimeout + 120) * 1000 });
    this.cfg = cfg;
  }

  run(command) {
    return super.run({ ...command, [SPAWNED]: ({ pid }) => { this.pid = pid; writeFileSync(workerFile(this.cfg), JSON.stringify({ pid, at: new Date().toISOString() })); } });
  }
}

const workerFile = (cfg) => join(cfg.runDir, 'tirion-process.json');
async function superviseTirion(cfg, batch, cmd, args, env, onSession, sessionId) {
  const supervisorId = `landing-crew-${cfg.night}`;
  if (!cfg.supervisor) {
    cfg.supervisor = new SubagentSupervisor({ supervisorId, store: new FileSubagentSessionStore(join(cfg.runDir, 'tirion-workers.json')) });
    for (const w of await cfg.supervisor.sweepStaleSessions('the night stopped while this call was running')) log(cfg, 'tirion.interrupted', { batch: w.metadata.batch, worker: w.id });
  }
  const sandbox = new TirionSandbox(cfg);
  const stop = new AbortController();
  let stderr = '';
  let stalled = false;
  let stall;
  const worker = await cfg.supervisor.start({
    task: `${batch.id}: ${sessionId ? 'resume' : 'start'}`,
    stdin: '',
    sandbox,
    // Tirion ends itself at --timeout; this one is for a Tirion that hangs.
    timeoutMs: (cfg.tirionTimeout + 120) * 1000,
    env,
    signal: stop.signal,
    traceValueFree: true, // the trace names the program only, never the prompt in its args
    trace: cfg.trace?.sink,
    metadata: { batch: batch.id, resumed: sessionId ?? null },
    profile: { id: 'tirion', name: 'Tirion', runtime: 'code-agent', command: cmd, args, cwd: cfg.repo },
    onStderrChunk: (chunk) => {
      stderr += chunk;
      // Tirion announces a provider retry once, then keeps asking (58 times in 2 minutes) until --timeout.
      clearTimeout(stall);
      if (/provider retry \d+/.test(chunk)) stall = setTimeout(() => { stalled = true; stop.abort('only provider retries'); }, cfg.retryStall * 1000);
      const m = /tirion: session (sess_[A-Za-z0-9]+)/.exec(stderr);
      if (m) onSession(m[1]);
    },
  });
  const done = await cfg.supervisor.wait(worker.id);
  clearTimeout(stall);
  rmSync(workerFile(cfg), { force: true });
  const r = done.result;
  if (!r) throw new Error(`Omega did not start Tirion for ${batch.id}: ${done.error}`);
  // a killed Tirion has no exit status; one that never started has no pid and Omega's spawn error in its stderr
  if (!sandbox.pid && !r.cancelled) return { status: null, error: Object.assign(new Error(r.stderr), { syscall: `spawn ${cmd}` }), stderr, timedOut: false };
  return { status: r.cancelled || r.timedOut ? null : r.exitCode, stderr, stalled, timedOut: r.timedOut };
}

// A killed night can leave its Tirion running. It still holds the session and may still write files, so wait for it to end.
async function waitForOldTirion(cfg) {
  const old = readJson(workerFile(cfg), {});
  if (alive(old)) log(cfg, 'tirion.still-running', { pid: old.pid, reason: 'left over from the stopped run; waiting for it to end' });
  for (const until = Date.now() + (cfg.tirionTimeout + 120) * 1000; alive(old) && Date.now() < until;) await sleep(1000);
}

// The lines of a landed batch that no test runs, from the coverage file SonarQube was given.
function uncoveredLines(cfg, batchId, j) {
  const lcov = join(cfg.runDir, 'batches', `${batchId}.merged.lcov`);
  if (!existsSync(lcov)) return [];
  return changedLineCoverage(git(cfg, `diff -U0 ${j.baseSha} ${j.landed.sha}`).out, currentRecords(readFileSync(lcov, 'utf8'), (f) => !isTest(f))).uncovered;
}

// Which SonarQube MCP tools the session called since a moment. Tirion's result JSON only counts tool calls, so this reads
// the session export, where each call has a tool_started event with the real tool name.
function sonarMcpCalls(cfg, sessionId, since) {
  if (!sessionId) return { calls: [], reason: 'no Tirion session recorded' };
  const file = join(cfg.runDir, 'batches', `${sessionId}.export.json`);
  const [cmd, ...pre] = (process.env.TIRION_CMD ?? 'tirion').split('|');
  const r = spawnSync(cmd, [...pre, 'sessions', 'export', sessionId, '--json', '--output', file], { cwd: cfg.repo, encoding: 'utf8', timeout: 120_000, windowsHide: true });
  try {
    const why = (r.error?.message ?? '') + (r.stderr ?? '');
    if (r.status !== 0) return { calls: [], reason: `tirion sessions export failed: ${why.trim().slice(-300)}` };
    const tools = JSON.parse(readFileSync(file, 'utf8')).events
      .filter((e) => e.kind === 'tool_started' && e.ts_unix_ms >= since && e.payload?.tool?.startsWith(SONAR_MCP))
      .map((e) => e.payload.tool.slice(SONAR_MCP.length));
    const calls = [...Map.groupBy(tools, (t) => t)].map(([tool, list]) => ({ tool, count: list.length }));
    return { calls, reason: calls.length ? null : 'none in the session export' };
  } catch (e) {
    return { calls: [], reason: `the session export could not be read: ${e.message}` };
  } finally {
    rmSync(file, { force: true });
  }
}

// The Migrator's turn: a fresh batch from Scout, or something the Verifier or the Gate sent back.
export async function migrator(cfg, batchId, work, d) {
  const j = readJournal(cfg, batchId);
  if (work.job === 'migrate') {
    const m = await migrate(cfg, batchId);
    if (m.stop) return { to: 'lander', text: `${m.stop.status}: ${m.stop.reasons.join('; ')}`, reasons: m.stop.reasons, session: m.sessionId };
    return { to: 'verifier', text: `${m.changedFiles.length} file${m.changedFiles.length === 1 ? '' : 's'} changed`, files: m.changedFiles, session: m.sessionId };
  }
  const sender = d.message.from.id;
  const batch = batchOf(cfg, batchId);
  if (j.repaired?.id !== d.id) {
    const sonar = { projectKey: cfg.gate?.projectKey, pullRequest: work.pullRequest };
    const text = sender === 'gate' ? tirionFixPrompt(work.issues, [...new Set([...batch.files, ...work.issues.map((i) => i.file)])], work.conditions, besideTests(batch.files), uncoveredLines(cfg, batchId, j), sonar) : repairPrompt(cfg, work.reasons, batch);
    const since = Date.now();
    j.repaired = { id: d.id, ok: await repair(cfg, batch, j, text) };
    if (sender === 'gate') (j.gateRepairs ??= []).push({ round: work.round, sonarMcp: sonarMcpCalls(cfg, j.sessionId, since) });
    saveJournal(cfg, j);
  }
  if (j.repaired.ok) return { to: 'verifier', text: `repair ${work.round} done`, session: j.sessionId };
  if (sender === 'gate' || j.landed?.status === 'committed') return { to: 'gate', text: 'no model could take the repair', session: j.sessionId };
  return { to: 'lander', text: `refused: no model could take the repair of: ${work.reasons.join('; ')}`, reasons: work.reasons, session: j.sessionId };
}

// ---------- Verifier: code decides, never a model ----------
// The test files to run for a change: changed tests, plus every test that imports a changed file, directly or not.
export function relatedTests(cfg, changed) {
  let ts;
  try { ts = createRequire(join(cfg.repo, 'package.json'))('typescript'); } catch { ts = createRequire(import.meta.url)('typescript'); }
  const path = resolve(cfg.repo, cfg.tsconfig);
  const { config, error } = ts.readConfigFile(path, ts.sys.readFile);
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, dirname(path));
  const key = (f) => resolve(f).toLowerCase(); // Windows paths differ in case and slashes
  const cache = ts.createModuleResolutionCache(cfg.repo, (f) => f, options);
  const importers = new Map();
  for (const file of fileNames) {
    for (const { fileName } of ts.preProcessFile(ts.sys.readFile(file)).importedFiles) {
      const to = ts.resolveModuleName(fileName, file, options, ts.sys, cache).resolvedModule?.resolvedFileName;
      if (to) importers.set(key(to), [...(importers.get(key(to)) ?? []), file]);
    }
  }
  const seen = new Map(changed.map((f) => [key(join(cfg.repo, f)), join(cfg.repo, f)]));
  for (const k of seen.keys()) for (const f of importers.get(k) ?? []) if (!seen.has(key(f))) seen.set(key(f), f); // a Map visits keys added on the way
  return [...seen.values()].filter((f) => /\.(test|spec)\.tsx?$/.test(f)).map((f) => relative(cfg.repo, f).replaceAll('\\', '/')).sort((a, b) => a.localeCompare(b));
}

export async function verifier(cfg, batchId, work, d) {
  const repairing = readJournal(cfg, batchId).landed?.status === 'committed'; // a repair for the Gate, on top of the landed commit
  const { session } = work;
  const adopted = cfg.parallel > 1 && !repairing ? adopt(cfg, batchId) : null;
  if (adopted?.reasons) return { to: 'lander', text: `refused, ${adopted.reasons.join('; ')}`, reasons: adopted.reasons, session };
  const { ok, reasons, tests } = await check(cfg, batchId, d.id, { repairing });
  if (ok) return { to: 'lander', text: `checks passed${tests?.files.length ? `, ${tests.files.length} test file${tests.files.length === 1 ? '' : 's'} run` : ', no related tests'}`, ok, repair: repairing, session };
  const what = `${reasons.length} check${reasons.length === 1 ? '' : 's'} failed: ${reasons.join('; ')}`;
  // tests that did not finish say nothing about the change: no repair round is spent on them
  if (tests?.unfinished) return repairing ? { to: 'gate', text: `repair rejected, ${what}`, reasons, session } : { to: 'lander', text: `refused, ${what}`, reasons, session };
  if (repairing) {
    const repairs = await repairsSinceLanding(cfg, batchId);
    return repairs < MAX_REPAIRS
      ? { to: 'migrator', text: what, job: 'repair', round: repairs + 1, reasons, session }
      : { to: 'gate', text: `repair rejected, ${what}`, reasons, session };
  }
  const rounds = await roundsBy(cfg, batchId, 'verifier');
  if (rounds >= MAX_REPAIRS) return { to: 'lander', text: `refused after ${rounds} repairs, ${what}`, reasons, session };
  const j = readJournal(cfg, batchId);
  (j.repairReasons ??= [])[rounds] = reasons;
  saveJournal(cfg, j);
  return { to: 'migrator', text: what, job: 'repair', round: rounds + 1, reasons, session };
}

const repairPrompt = (cfg, reasons, batch) => refutedPrompt({
  role: 'Verifier',
  refusal: ['The crew checked your change and rejected it:', ...reasons.map((x) => `- ${x}`)],
  context: scope(cfg, batch),
  rules: [
    'Undo any change you made outside that scope. Fix the cause and keep behaviour exactly the same. Never add eslint-disable, @ts-ignore, @ts-expect-error, NOSONAR or `any`, never set invalidWhereValuesBehavior to \'ignore\'; never skip, delete or weaken a test assertion.',
    'Do not run builds or linters, and never run a git command that changes anything (add, commit, reset, checkout, restore, stash). The crew verifies and commits your change itself; if you did commit, it has already undone that commit and kept your edits.',
  ],
});

// A test that fails now and then must not send good work back: a failure is run once more on the same tree.
// If that passes the batch goes on, with the tests on record as unstable; coverage is then from the run that passed.
// A run stopped at the limit is no verdict on the change (a busy machine), so it is run once more too, and is not unstable.
async function testsTwiceIfFailed(cfg, batchId, files, cmd, env) {
  const run = () => shFor(cfg)(cmd, cfg.repo, cfg.testLimit, env);
  const first = await run();
  if (!testsFailed(first)) return first;
  const again = await run();
  if (testsFailed(again) || first.stopped) return again;
  log(cfg, 'verify.unstable-tests', { batch: batchId, files });
  return { ...again, unstable: { unstable: true, firstFailure: `exit ${first.code}: ${first.all.trim().slice(-1500)}` } };
}

// Tests that failed twice run once more on the code from before the batch, in a worktree of its own like the lane:
// Tirion's change in the working tree is never touched, so a kill at any moment cannot lose it or leave the old code in place.
async function failedBefore(cfg, sha, files) {
  const before = beforeOf(cfg);
  try { worktreeAt(cfg, before, sha); } catch (error) { return `; could not run them on the code from before this change: ${error.message}`; }
  const there = new Set(list(cfg, `ls-tree -r --name-only ${sha}`));
  const old = files.filter((f) => there.has(f)); // test files the batch made are not there
  if (!old.length) return '';
  const t = await shFor(cfg)(`${cfg.testCmd} ${old.map((f) => `"${f}"`).join(' ')}`, before.repo, cfg.testLimit, testEnv(cfg));
  rollback(before); // in case the tests rewrote a tracked file
  if (t.stopped) return `; on the code from before this change, at ${sha.slice(0, 8)}, they did not finish in time`;
  return testsFailed(t) ? `; ${old.join(', ')} already failed before this change, at ${sha.slice(0, 8)}` : '';
}

// The git tree a commit of these files would have, made in an index of its own.
function treeOf(cfg, files) {
  const env = { GIT_INDEX_FILE: join(cfg.runDir, 'check.index') };
  rmSync(env.GIT_INDEX_FILE, { force: true });
  sh('git read-tree HEAD', cfg.repo, COMMAND_LIMIT, env);
  if (files.length) sh(`git add -- ${files.map((f) => `"${f}"`).join(' ')}`, cfg.repo, COMMAND_LIMIT, env);
  return sh('git write-tree', cfg.repo, COMMAND_LIMIT, env).out.trim();
}

function packageReasons(cfg, file) {
  const before = git(cfg, `show "HEAD:${file}"`);
  if (before.code !== 0 || !existsSync(join(cfg.repo, file))) return [];
  try { return downgrades(before.out, readFileSync(join(cfg.repo, file), 'utf8')); } catch (error) { return [`cannot read ${file}: ${error.message}`]; }
}

// Do the batch's new or changed tests fail without its product change? They run in a worktree of their own (<repo>.landing-crew-proof)
// on the code from before the batch, so a kill can never leave the checked files half undone. A warning, never a refusal.
async function provesFix(cfg, changed, before) {
  const tests = changed.filter((f) => /\.(test|spec)\.tsx?$/.test(f) && existsSync(join(cfg.repo, f)));
  if (!tests.length) return 'not feasible: the batch changed no test';
  if (changed.every(isTest)) return 'not feasible: the batch changed only tests';
  const old = new Proxy(cfg, { get: (night, key) => (key === 'repo' ? `${night.repo}.landing-crew-proof` : night[key]) });
  try {
    worktreeAt(cfg, old, git(cfg, `rev-parse ${before}`).out.trim());
    for (const f of tests) {
      mkdirSync(dirname(join(old.repo, f)), { recursive: true });
      copyFileSync(join(cfg.repo, f), join(old.repo, f));
    }
    return proofVerdict(await shFor(cfg)(`${cfg.testCmd} ${tests.map((f) => `"${f}"`).join(' ')}`, old.repo, PROOF_LIMIT, testEnv(cfg)));
  } catch (error) {
    return `not feasible: ${error.message}`;
  }
}

async function check(cfg, batchId, deliveryId, { repairing }) {
  const j = readJournal(cfg, batchId);
  if (j.checked?.id === deliveryId) { log(cfg, 'verify.skip', { batch: batchId }); return j.checked.result; }
  const batch = batchOf(cfg, batchId);
  const reasons = [];

  // Tirion was told not to commit. If it did, take the commit apart and judge the change like any other.
  const head = git(cfg, 'rev-parse HEAD').out.trim();
  const start = repairing ? j.landed.sha : j.startSha; // a gate repair starts on the batch's own landed commit
  if (start && head !== start) must(cfg, `reset -q --soft ${start}`);
  // whatever Tirion staged is dropped from the index, so the Lander commits exactly the working tree that is checked here.
  must(cfg, 'reset -q');
  const changed = changedFiles(cfg);
  holdLease(cfg, j, batch); // a night started before leases
  const outside = outsideLease(j.lease, changed, j.sessionId);
  for (const f of newFiles(cfg)) must(cfg, `add -N -- "${f}"`); // so a new file shows up in the diffs below
  const diff = git(cfg, 'diff HEAD -U0').out;
  const tree = treeOf(cfg, changed); // what is judged from here on; the Lander compares its commit with it
  for (const f of changed.filter((x) => isTest(x) && !batch.files.includes(x))) {
    // a longer import list shows up as a removed line; that is not a removed test
    // in a gate repair, tests this batch added itself may still change
    const removed = list(cfg, `diff ${repairing ? j.baseSha : 'HEAD'} -U0 -- "${f}"`).filter((l) => l.startsWith('-') && !l.startsWith('---') && !/^-(import .*;)?$/.test(l));
    if (removed.length) reasons.push(`removed lines from an existing test file: ${f}; only add to it`);
  }
  if (!changed.length) reasons.push('Tirion changed nothing');
  reasons.push(...outside.map((f) => `edited a file outside the batch's lease ${j.lease.leaseId}: ${f}`));
  for (const f of changed) if (!mayEdit(cfg, batch, f) && !outside.includes(f)) reasons.push(`edited a file outside the batch: ${f}`);
  for (const f of list(cfg, 'diff HEAD --diff-filter=D --name-only')) {
    if (isTest(f)) reasons.push(`deleted a test file: ${f}`);
  }
  for (const line of diff.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++') && GUARD.test(line)) reasons.push(`diff guard: ${line.slice(1).trim().slice(0, 120)}`);
  }

  const textOf = (f) => (existsSync(join(cfg.repo, f)) ? readFileSync(join(cfg.repo, f), 'utf8') : undefined);
  reasons.push(...guardReasons(diff, batch.files, textOf), ...changed.filter((f) => /(^|\/)package\.json$/.test(f)).flatMap((f) => packageReasons(cfg, f)));

  const tsc = await shFor(cfg)(cfg.tscCmd, cfg.repo);
  let tscErrors = (tsc.all.match(/error TS\d+/g) ?? []).length;
  if (tscErrors === 0 && tsc.code !== 0) {
    tscErrors = null;
    reasons.push(`tsc check could not run (exit ${tsc.code}): ${tail(tsc)}`);
  } else if (tscErrors > 0) reasons.push(`tsc: ${tscErrors} errors: ${tsc.all.split('\n').filter((l) => /error TS\d+/.test(l)).slice(0, 8).join(' | ').slice(0, 1500)}`);

  if (cfg.lintCmd && changed.length) {
    const lint = await shFor(cfg)(`${cfg.lintCmd} ${changed.map((f) => `"${f}"`).join(' ')}`, cfg.repo);
    if (lint.code !== 0) reasons.push(`lint failed (exit ${lint.code}): ${lint.all.trim().slice(-1500)}`);
  }

  // the batch's deprecated uses must be gone
  const out = join(cfg.runDir, 'batches', `${batchId}.scout.json`);
  rmSync(out, { force: true });
  const sc = runScout(cfg, out);
  let left = null;
  if (sc.status === 0 && existsSync(out) && cfg.scoutCmd) {
    const now = new Map(readJson(out).hits.map((h) => [h.id, h]));
    const planned = new Set(scout(cfg).batches.flatMap((b) => b.hits.map((h) => h.id)));
    const open = [...now.values()].filter((h) => batch.hits.some((x) => x.id === h.id) || !planned.has(h.id));
    left = open.length;
    for (const h of open) reasons.push(`${planned.has(h.id) ? 'still broken' : 'newly broken'}: ${h.file}:${h.line} ${h.symbol}: ${h.problem}`);
    const seen = batch.hits.filter((h) => h.behaviour).map((h) => ({ ...h.behaviour, patched: now.get(h.id)?.behaviour.new ?? h.behaviour.old }));
    if (seen.length) j.behaviour = seen;
  } else if (sc.status === 0 && existsSync(out)) left = readJson(out).hits.filter((h) => batch.files.includes(h.file) && cfg.guide[h.symbol]).length;
  else reasons.push(`deprecated-use check could not run (exit ${sc.status}): ${tail(sc)}`);
  if (left > 0 && !cfg.scoutCmd) reasons.push(`${left} deprecated uses still in the batch files`);
  if (left !== null && !cfg.scoutCmd) {
    for (const h of readJson(out).hits.filter(onAddedLine(diff))) if (!batch.files.includes(h.file) && cfg.guide[h.symbol]) reasons.push(`you added a deprecated use: ${h.file}:${h.line} ${h.symbol}: ${cfg.guide[h.symbol]}`);
  }

  let tests = null;
  let proof;
  const warnings = [];
  if (cfg.testCmd && !reasons.length) { // an already failed batch is not worth minutes of tests
    try {
      const testFiles = relatedTests(cfg, changed);
      if (testFiles.length) {
        const lcov = join(cfg.runDir, 'batches', `${batchId}.lcov`);
        const coverage = cfg.coverage ? ` ${cfg.coverage.replaceAll('{file}', `"${lcov}"`)}` : '';
        // without source maps, Node reports coverage of TypeScript on the line numbers of the compiled JavaScript
        const maps = cfg.coverage ? { NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --enable-source-maps`.trim() } : {};
        const t = await testsTwiceIfFailed(cfg, batchId, testFiles, `${cfg.testCmd}${coverage} ${testFiles.map((f) => `"${f}"`).join(' ')}`, { ...maps, ...testEnv(cfg, maps.NODE_OPTIONS) });
        const failed = testsFailed(t); // a stop at the limit counts here too, so it gets no coverage or proof
        tests = { files: testFiles, exit: failed ? t.code || 1 : 0, ...t.unstable };
        if (!failed && cfg.coverage && existsSync(lcov)) {
          for (const f of onlyLoaded(readFileSync(lcov, 'utf8'), changed.filter((x) => !isTest(x)))) warnings.push(`${f}: no test calls a function in it; line hits may only come from loading the module`);
        }
        if (!failed && cfg.coverage && cfg.coverageJudge !== 'sonarqube') {
          // SonarQube asks for 80% on new code, so find untested changes now and not after they are committed
          const covered = changedLineCoverage(diff, currentRecords(readFileSync(lcov, 'utf8'), (f) => !isTest(f)));
          tests.changedLines = covered;
          if (covered.uncovered.length > covered.total * 0.2) {
            reasons.push(`no test runs these changed lines: ${covered.uncovered.join(', ')}. Add tests that run them and check the result, in ${besideTests([...new Set(covered.uncovered.map((x) => x.replace(/:\d+$/, '')))]).join(' and ')} (create it if it does not exist, follow the style of the tests there, remove nothing). For this you may run: ${cfg.testCmd} <test file>`);
          }
        }
        if (!failed && !reasons.length) proof = await provesFix(cfg, changed, repairing ? j.baseSha : 'HEAD');
        if (t.stopped) {
          tests.unfinished = true;
          reasons.push(`tests did not finish: stopped twice after ${Math.round(cfg.testLimit / 1000)} s: ${testFiles.join(', ')}. This says nothing about the change; the machine may have been too busy`);
        } else if (failed) reasons.push(`tests failed (exit ${t.code}): ${testFiles.join(', ')}${await failedBefore(cfg, repairing ? j.baseSha : headSha(cfg), testFiles)}\n${t.all.trim().slice(-1500)}`.trim());
      } else {
        tests = { files: [], exit: null, reason: 'no related tests' };
        log(cfg, 'verify.not-tested', { batch: batchId, reason: tests.reason });
      }
    } catch (error) {
      reasons.push(`related-test check could not run: ${error.message}`);
    }
  }

  return verdict(cfg, j, deliveryId, repairing, { ok: reasons.length === 0, reasons, tscErrors, deprecatedLeft: left, tests, warnings, proof, tree, files: changed });
}

function verdict(cfg, j, deliveryId, repairing, verified) {
  const { reasons, warnings, proof, tests } = verified;
  log(cfg, verified.ok ? 'verify.pass' : 'verify.fail', { batch: j.id, reasons, ...(warnings.length && { warnings }), ...(proof && { proof }) });
  j.checked = { id: deliveryId, result: verified };
  if (!repairing) j.verified = verified;
  else if (tests?.unstable) (j.unstableRepairs ??= []).push({ files: tests.files, firstFailure: tests.firstFailure }); // a later repair's check replaces j.checked
  saveJournal(cfg, j);
  return verified;
}

// ---------- Lander: commit a verified batch, or refuse it and roll back ----------
export async function lander(cfg, batchId, work, d) {
  const j = readJournal(cfg, batchId);
  if (work.repair) return landRepair(cfg, batchId, j, d);
  const landed = await land(cfg, batchId, j, d);
  const { session } = work;
  if (landed.status === 'committed') return { to: 'gate', text: `commit ${landed.sha.slice(0, 8)}`, sha: landed.sha, session };
  return { to: 'herald', text: `${landed.status}, nothing committed: ${landed.reasons.join('; ')}`, status: landed.status, reasons: landed.reasons, session };
}

// The delivery that asked for a commit is named in it, so a kill between the commit and the journal cannot make a second one.
const handoffMark = (d) => `Landing-Crew-Handoff: ${d.id}`;
const alreadyCommitted = (cfg, d) => git(cfg, 'log -1 --format=%B').out.split('\n').some((l) => l.trim() === handoffMark(d));
// The repo's own commit hook may reformat files after the check. Then the commit is not what was checked, and the report says so.
function notAsChecked(cfg, j) {
  const { tree } = j.checked?.result ?? {};
  if (!tree || git(cfg, 'log -1 --format=%T').out.trim() === tree) return {};
  const differs = list(cfg, `diff --name-only ${tree} HEAD`);
  log(cfg, 'land.differs-from-checked', { batch: j.id, files: differs });
  return { differs };
}
const headSha = (cfg) => git(cfg, 'rev-parse HEAD').out.trim();
const branchOf = (cfg) => git(cfg, 'branch --show-current').out.trim() || 'HEAD';

async function commitChange(cfg, batchId, d, lines) {
  if (alreadyCommitted(cfg, d)) {
    const [sha, parent, subject] = git(cfg, 'log -1 --format=%H%n%P%n%s').out.split('\n');
    log(cfg, 'land.reconciled', { batch: batchId, found: `commit ${sha.slice(0, 8)} on ${parent.slice(0, 8)} was already made: ${subject}`, sha });
    return sha;
  }
  return act(cfg, 'lander', 'commit', { batch: batchId, branch: branchOf(cfg) }, () => {
    // all inside the batch's scope, or it would not be verified; a file that a check left behind is not part of it
    must(cfg, `add -- ${(readJournal(cfg, batchId).checked?.result.files ?? changedFiles(cfg)).map((f) => `"${f}"`).join(' ')}`);
    const msgFile = join(cfg.runDir, 'batches', `${batchId}.msg`);
    writeFileSync(msgFile, [...lines, `Landing-Crew-Batch: ${cfg.night}/${batchId}`, handoffMark(d)].join('\n'));
    const c = git(cfg, `commit -q -F "${msgFile}"`);
    if (c.code !== 0) throw new Error(`commit failed for ${batchId}: ${c.all}`);
    return headSha(cfg);
  });
}

async function landRepair(cfg, batchId, j, d) {
  const round = (j.gateHistory ?? []).length;
  j.landed.sha = await commitChange(cfg, batchId, d, [`refactor(${cfg.pkg}): fix scan findings in ${batchId}, round ${round}`, '', `Tirion-Session: ${j.sessionId ?? 'unknown'}`]);
  await journalCommit(cfg, j, j.landed.sha);
  j.verified = j.checked.result;
  Object.assign(j.landed, { differs: undefined }, notAsChecked(cfg, j));
  saveJournal(cfg, j);
  log(cfg, 'land.committed', { batch: batchId, ...j.landed, repair: round });
  return { to: 'gate', text: `repair commit ${j.landed.sha.slice(0, 8)}`, sha: j.landed.sha, session: j.sessionId };
}

async function land(cfg, batchId, j, d) {
  if (j.landed) { log(cfg, 'land.skip', { batch: batchId }); return j.landed; }
  const batch = batchOf(cfg, batchId);
  if (j.verified?.ok && !j.migrated?.stop) {
    if (!alreadyCommitted(cfg, d)) j.baseSha = headSha(cfg); // what a failed gate goes back to
    saveJournal(cfg, j);
    const sha = await commitChange(cfg, batchId, d, [
      cfg.scoutCmd ? `${scout(cfg).subject ?? `fix(${cfg.pkg}): repair`} ${batch.hits.length} ${scout(cfg).unit ?? 'upgrade break'}s (${batchId})` : `refactor(${cfg.pkg}): migrate ${batch.hits.length} deprecated uses (${batchId})`,
      '',
      ...batch.hits.map((h) => `- ${h.file}:${h.line} ${h.symbol}`.slice(0, 100)), // commitlint's usual line limit
      '',
      `Tirion-Session: ${j.sessionId ?? 'unknown'}`,
    ]);
    await journalCommit(cfg, j, sha);
    j.landed = { status: 'committed', sha, ...notAsChecked(cfg, j) };
  } else {
    // refused or deferred: put the files back exactly as they were
    rollback(cfg);
    j.landed = j.migrated?.stop ?? { status: 'refused', reasons: j.verified?.reasons ?? ['not verified'] };
  }
  saveJournal(cfg, j);
  log(cfg, `land.${j.landed.status}`, { batch: batchId, ...j.landed });
  return j.landed;
}

const onAddedLine = (diff) => { const added = new Set(addedLines(diff).map((x) => `${x.file}:${x.line}`)); return (h) => added.has(`${h.file}:${h.line}`); };

// SonarQube judges everything in the pull request, so it needs the coverage of every landed batch, earlier nights on this branch included.
function mergedCoverage(cfg) {
  const tree = (sha) => new Map(list(cfg, `ls-tree -r ${sha}`).map((row) => { const [meta, file] = row.split('\t'); return [file, meta.split(' ')[2]]; }));
  const head = tree('HEAD');
  return [...cfg.coverageFrom, cfg.runDir].flatMap((dir) => readJson(join(dir, 'plan.json'), { batches: [] }).batches.map((b) => {
    const { landed } = readJson(join(dir, 'batches', `${b.id}.json`), {});
    const lcov = join(dir, 'batches', `${b.id}.lcov`);
    if (landed?.status !== 'committed' || !existsSync(lcov)) return '';
    const then = tree(landed.sha);
    return currentRecords(readFileSync(lcov, 'utf8'), (f) => head.has(f) && then.get(f) === head.get(f));
  })).join('');
}

// ---------- SonarQube gate: scan what landed, send findings back to Tirion, take the batch out if it still fails ----------
export async function gate(cfg, batchId, work, d) {
  const j = readJournal(cfg, batchId);
  const { session } = work;
  const save = (sonar, text) => {
    if (!j.sonar) { j.sonar = sonar; saveJournal(cfg, j); log(cfg, 'gate.done', { batch: batchId, status: sonar.status, reason: sonar.reason, issues: sonar.issues?.length, rounds: sonar.rounds }); }
    return { to: 'herald', text, status: j.landed.status, sha: j.landed.sha, session, issues: sonar.issues };
  };
  if (!cfg.gate) return save({ status: 'SKIPPED', reason: 'no --pr-repo: this batch was NOT scanned by SonarQube' }, 'landed, not scanned by SonarQube');
  const branch = git(cfg, 'branch --show-current').out.trim();
  rollback(cfg); // a repair that was rejected, or a revert killed before its commit, leaves uncommitted edits
  const rounds = await repairsSinceLanding(cfg, batchId);
  if (d.message.from.id === 'lander') {
    if (j.scan?.id !== d.id) {
      let sonar;
      // No batch passes without a SonarQube result; after three unfinished scans, the watchdog's next start scans again.
      for (let scan = 1; scan <= 3; scan += 1) {
        sonar = { ...await scanBatch(cfg, batchId, j, branch, rounds), rounds };
        const unfinished = sonar.status !== 'OK' && sonar.status !== 'SKIPPED' && !sonar.conditions.length;
        if (!unfinished) break;
        if (scan === 3) {
          log(cfg, 'gate.blocked', { batch: batchId, reason: sonar.reason });
          throw new Error(`SonarQube gave no result for ${batchId} after 3 scans: ${sonar.reason}`);
        }
        log(cfg, 'gate.rescan', { batch: batchId, scan: scan + 1, reason: sonar.reason });
        await new Promise((resolve) => setTimeout(resolve, cfg.scanRetryWait * 1000));
      }
      j.scan = { id: d.id, sonar };
      (j.gateHistory ??= []).push({ status: j.scan.sonar.status, reason: j.scan.sonar.reason, issues: j.scan.sonar.issues, analysisId: j.scan.sonar.analysisId, ...coverageOf(j.scan.sonar) });
      saveJournal(cfg, j);
    }
    const { status, issues } = j.scan.sonar;
    const conditions = j.scan.sonar.conditions.filter((c) => c.status === 'ERROR');
    const found = [`${issues.length} SonarQube issue${issues.length === 1 ? '' : 's'}`, ...issues.map((i) => `${i.rule} ${i.file}:${i.line}`), ...conditions.map((c) => `failed condition ${c.metricKey} ${c.actualValue} (limit ${c.errorThreshold})`)].join(', ');
    if (status === 'OK' && !issues.length) return save(j.scan.sonar, 'SonarQube gate passed, 0 issues');
    if ((issues.length || conditions.length) && mayRepairAgain(rounds, j.gateHistory)) return { to: 'migrator', text: found, job: 'repair', round: rounds + 1, issues, conditions, sha: j.landed.sha, pullRequest: j.scan.sonar.pullRequest, session };
  } // otherwise the repair did not hold up: judge the batch as it landed
  const sonar = { ...j.scan.sonar, rounds };
  if (!sonar.conditions.some((c) => c.status === 'ERROR')) return save(sonar, `landed, but SonarQube says: ${sonar.reason}, ${sonar.issues.length} issues`);
  if (j.landed.status === 'committed') {
    await takeOut(cfg, j, sonar.reason, branch);
    const push = await pushBranch(cfg, branch, batchId);
    if (push.code !== 0) throw new Error(`push of the revert failed for ${batchId}: ${tail(push)}`);
    j.landed = { status: 'refused', reasons: [`SonarQube ${sonar.reason}`], reverted: j.landed.sha }; // the receipt names the commit the gate judged
    saveJournal(cfg, j);
    log(cfg, 'gate.reverted', { batch: batchId, reason: sonar.reason });
  }
  return save(sonar, `taken out again: ${sonar.reason}`);
}

// ---------- the undo: each landed commit is a step of the batch's Omega epoch, with the commit as its rollback reference ----------
const undoJournal = (cfg) => (cfg.undoJournal ??= new FileOmegaDurableTaskJournalStore(join(cfg.runDir, 'undo-journal.jsonl')));
const undoPath = (cfg) => join(cfg.runDir, 'undo.json');
const epochOf = (cfg, j) => ({ taskId: `${cfg.night}/${j.id}`, epochId: 'landed', journal: undoJournal(cfg) });

// After the commit, as a kill between the two makes commitChange find the commit again and this journals it then.
// The epoch replays the commits it already has, and the night's lock means a started step is never someone else's.
async function journalCommit(cfg, j, sha) {
  if (!(j.commits ??= []).includes(sha)) {
    j.commits.push(sha);
    saveJournal(cfg, j);
  }
  const steps = j.commits.map((commit, i) => ({
    stepId: `commit-${i + 1}`, stepKind: 'activity', input: { commit },
    handler: () => ({ result: { commit }, rollbackRefs: { rollbackBundleId: commit } }),
  }));
  const epoch = await runOmegaDurableTaskEpoch({ ...epochOf(cfg, j), steps, takeOverStepIds: steps.map((s) => s.stepId) });
  if (epoch.status !== 'succeeded') throw new Error(`could not journal commit ${sha.slice(0, 8)} of ${j.id}: ${epoch.summary}`);
}

// The Gate decides, the Lander takes the batch out: Omega compensates its epoch, newest commit first, one revert each.
// undo.json keeps the receipt. A started night that was killed before it finds the reverts in git and the journal again.
async function takeOut(cfg, j, reason, branch) {
  const undo = readJson(undoPath(cfg), {});
  if (undo[j.id]) {
    log(cfg, 'gate.reconciled', { batch: j.id, found: `undo.json already names ${undo[j.id].commits.length} reverts` });
    return;
  }
  // a night started before the undo epoch has not journaled what it landed: Omega only compensates what it knows
  if (!j.commits?.includes(j.landed.sha)) await journalCommit(cfg, j, j.landed.sha);
  const receipt = await compensateOmegaDurableTaskEpoch({
    ...epochOf(cfg, j),
    compensate: ({ rollbackRefs }) => revertCommit(cfg, j, rollbackRefs.rollbackBundleId, reason, branch),
  });
  // a start killed after a step was compensated leaves it out of this receipt; the journal has every one
  const done = await undoJournal(cfg).list({ taskId: `${cfg.night}/${j.id}`, epochId: 'landed', status: 'compensated' });
  const commits = done.sort((a, b) => b.metadata.sequence - a.metadata.sequence).map((r) => r.metadata.compensationResult);
  const left = notReverted(cfg, j, commits);
  if (left.length) throw new Error(`${j.id} failed SonarQube but was not taken out: no revert of ${left.map((s) => s.slice(0, 8)).join(', ')}. Look at git log ${j.baseSha.slice(0, 8)}..HEAD and take the batch out by hand.`);
  undo[j.id] = { ...omegaDurableTaskCompensationReceiptToJson(receipt), commits };
  writeJsonAtomic(undoPath(cfg), undo);
  log(cfg, 'gate.undo', { batch: j.id, commits });
}

const hasLine = (cfg, sha, line) => git(cfg, `log -1 --format=%B ${sha}`).out.split('\n').some((l) => l.trim() === line);
// The batch's commits since its base, as git has them, that no compensation reverted.
const notReverted = (cfg, j, compensated) => list(cfg, `rev-list ${j.baseSha}..HEAD`)
  .filter((s) => hasLine(cfg, s, `Landing-Crew-Batch: ${cfg.night}/${j.id}`) && !compensated.some((c) => c?.commit === s && c.revert));

// One commit out, in a commit of its own. Its marks let a resumed gate find it, and a commit that is not the batch's own
// is never reverted.
async function revertCommit(cfg, j, sha, reason, branch) {
  const ours = [`Landing-Crew-Batch: ${cfg.night}/${j.id}`, `Landing-Crew-Revert: ${cfg.night}/${j.id}`];
  const mark = `Landing-Crew-Reverts: ${sha}`;
  const since = list(cfg, `rev-list ${j.baseSha}..HEAD`);
  const found = since.find((s) => hasLine(cfg, s, mark));
  if (found) {
    log(cfg, 'gate.reconciled', { batch: j.id, found: `revert ${found.slice(0, 8)} was already committed` });
    return { commit: sha, revert: found };
  }
  const others = since.filter((s) => !ours.some((line) => hasLine(cfg, s, line)));
  if (others.length) {
    throw new Error(`${j.id} failed SonarQube but was not reverted: after its base ${j.baseSha.slice(0, 8)} come commits that are not its own: ${others.map((s) => s.slice(0, 8)).join(', ')}. Look at git log ${j.baseSha.slice(0, 8)}..HEAD and take the batch out by hand.`);
  }
  await act(cfg, 'lander', 'revert', { batch: j.id, branch }, () => {
    const undo = git(cfg, `revert --no-commit ${sha}`);
    if (undo.code !== 0) throw new Error(`could not revert ${sha.slice(0, 8)} of ${j.id}: ${tail(undo)}`);
    const msgFile = join(cfg.runDir, 'batches', `${j.id}.revert.msg`);
    writeFileSync(msgFile, [`revert(${cfg.pkg}): take ${sha.slice(0, 8)} of ${j.id} out again`, '', `SonarQube ${reason}`, '', `Landing-Crew-Revert: ${cfg.night}/${j.id}`, mark].join('\n'));
    const c = git(cfg, `commit -q -F "${msgFile}"`);
    if (c.code !== 0) throw new Error(`could not commit the revert of ${sha.slice(0, 8)} of ${j.id}: ${tail(c)}`);
  });
  return { commit: sha, revert: headSha(cfg) };
}

// git push, again once the internet is back if that was the reason
function pushBranch(cfg, branch, batchId) {
  return act(cfg, 'gate', 'push', { batch: batchId, branch }, async () => {
    for (;;) {
      const push = git(cfg, `push -q ${cfg.gate.remote} HEAD:refs/heads/${branch}`);
      if (push.code === 0 || !await waitForNetwork((event, data) => log(cfg, event, data))) return push;
    }
  });
}

async function scanBatch(cfg, batchId, j, branch, round) {
  const push = await pushBranch(cfg, branch, batchId);
  if (push.code !== 0) throw new Error(`push failed for ${batchId}: ${tail(push)}`);
  const pullRequest = await pullRequestOf(cfg, branch, batchId);
  const external = join(cfg.runDir, 'batches', `${batchId}.sonar.json`);
  // only what this batch wrote: uses that were already in its files belong to other batches
  const left = readJson(join(cfg.runDir, 'batches', `${batchId}.scout.json`));
  const wrote = onAddedLine(git(cfg, `diff -U0 ${j.baseSha} HEAD`).out);
  writeFileSync(external, JSON.stringify(toSonar({ package: cfg.pkg, ...left, hits: left.hits.filter(wrote) })));
  const lcov = join(cfg.runDir, 'batches', `${batchId}.merged.lcov`);
  writeFileSync(lcov, mergedCoverage(cfg));
  log(cfg, 'gate.started', { batch: batchId, pullRequest, round });
  const { token, projectKey, organization, hostUrl } = cfg.gate;
  const sonar = await sonarGate({ repo: cfg.repo, projectKey, organization, token, hostUrl, branch, pullRequest, externalIssues: external, changedFiles: git(cfg, `diff --name-only ${j.baseSha} HEAD`).out.split('\n').map((f) => f.trim()).filter(Boolean), params: cfg.coverage ? { 'sonar.javascript.lcov.reportPaths': lcov } : {} });
  if (!sonar.conditions.length && sonar.status !== 'OK' && await waitForNetwork((event, data) => log(cfg, event, data))) return scanBatch(cfg, batchId, j, branch, round);
  return { ...sonar, pullRequest };
}

// The night's one PR, always inside --pr-repo. Opened after the first push, found again on later batches.
async function pullRequestOf(cfg, branch, batchId) {
  if (cfg.gate.pr) return cfg.gate.pr;
  const [exe, ...pre] = (process.env.GH_EXE ?? 'gh').split('|');
  const gh = (args) => { const r = spawnSync(exe, [...pre, ...args], { cwd: cfg.repo, encoding: 'utf8' }); return { ...r, all: `${r.stdout ?? ''}${r.stderr ?? ''}` }; };
  const { prRepo, prBase } = cfg.gate;
  const find = () => Number(gh(['pr', 'list', '--repo', prRepo, '--head', branch, '--base', prBase, '--state', 'open', '--json', 'number', '--jq', '.[0].number']).stdout?.trim());
  const found = find();
  // opened before this start, perhaps by a run killed before it could log the number: logged once per start
  if (found && cfg.pullRequestSeen !== found) log(cfg, 'gate.pull-request', { number: found, repo: prRepo, found: `already open for ${branch}` });
  cfg.pullRequestSeen = found;
  if (found) return found;
  const made = await act(cfg, 'gate', 'open', { batch: batchId, branch, resource: 'pull-request' }, () => gh(['pr', 'create', '--repo', prRepo, '--base', prBase, '--head', branch, '--title', `Landing Crew ${cfg.night}: ${cfg.pkg} migration`, '--body', `Opened by Landing Crew. One commit per verified batch; the morning report is in runs/${cfg.night}. Needs human review before merging.`]));
  const number = Number(/\/pull\/(\d+)/.exec(made.stdout ?? '')?.[1]) || find();
  if (!number) throw new Error(`could not open the pull request: ${tail(made)}`);
  log(cfg, 'gate.pull-request', { number, repo: prRepo });
  cfg.pullRequestSeen = number;
  return number;
}

// ---------- Proof receipts: one Omega receipt per batch that landed and was gated, or was refused ----------
export const receiptsPath = (runDir) => join(runDir, 'proof-receipts.json');
export const receiptId = (night, batchId) => `lc-${night}-${batchId}`;
const isFinal = (j) => Boolean(j.sonar) || j.landed?.status === 'refused';
const checkStatus = (ran, ok) => {
  if (!ran) return 'skipped';
  return ok ? 'passed' : 'failed';
};

function verifierChecks(v) {
  if (!v) return [{ id: 'verifier', status: 'skipped', assertions: ['the Verifier did not check this batch'] }];
  return [
    { id: 'tsc', status: checkStatus(Number.isInteger(v.tscErrors), v.tscErrors === 0), assertions: [`tsc errors: ${v.tscErrors ?? 'not counted'}`] },
    { id: 'deprecated-uses', status: checkStatus(Number.isInteger(v.deprecatedLeft), v.deprecatedLeft === 0), assertions: [`left in the batch: ${v.deprecatedLeft ?? 'not counted'}`] },
    { id: 'related-tests', status: checkStatus(Number.isInteger(v.tests?.exit), v.tests?.exit === 0), assertions: [v.tests ? `${v.tests.files.length} test files, exit ${v.tests.exit ?? 'none'}` : 'not run'] },
    { id: 'verifier', status: v.ok ? 'passed' : 'failed', assertions: v.reasons.length ? v.reasons : ['every check passed'] },
  ];
}

const SONAR_STATUS = { OK: 'passed', SKIPPED: 'skipped' };
function gateCheck(sonar) {
  if (!sonar) return { id: 'sonarqube', status: 'skipped', assertions: ['not scanned: refused before it landed'] };
  const failed = sonar.conditions?.some((c) => c.status === 'ERROR');
  return {
    id: 'sonarqube',
    status: SONAR_STATUS[sonar.status] ?? (failed ? 'failed' : 'warning'),
    assertions: [`quality gate ${sonar.status}${sonar.reason ? `: ${sonar.reason}` : ''}`],
    metadata: { issues: sonar.issues?.length ?? 0, rounds: sonar.rounds ?? 0 },
  };
}

function batchReceipt(cfg, j) {
  const commit = j.landed.sha ?? j.landed.reverted;
  return createOmegaEvidenceProofReceipt({
    surface: 'landing-crew-batch',
    subject: { kind: 'batch', id: `${cfg.night}/${j.id}`, ...(commit && { ref: commit }) },
    ...(j.landed.status === 'refused' && { status: 'failed' }),
    checks: [...verifierChecks(j.verified), gateCheck(j.sonar)],
    evidenceRefs: { journal: [`batches/${j.id}.json`] },
    metadata: { night: cfg.night, batch: j.id, session: j.sessionId ?? null, status: j.landed.status, reasons: j.landed.reasons ?? [] },
  });
}

// Saved once: a night killed after the save and started again finds the receipt and keeps it.
export async function storeReceipt(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (!isFinal(j)) return;
  const store = new FileOmegaProofReceiptStore(receiptsPath(cfg.runDir));
  const id = receiptId(cfg.night, batchId);
  if (await store.get(id)) return;
  const record = await store.save({ id, receipt: batchReceipt(cfg, j), source: `landing-crew ${cfg.night}` });
  log(cfg, 'receipt.saved', { batch: batchId, id, status: record.status });
}

// ---------- the whole test suite, once, on everything that landed ----------
const fullTestsPath = (cfg) => join(cfg.runDir, 'full-tests.json');
export function fullTests(cfg) {
  const head = git(cfg, 'rev-parse HEAD').out.trim();
  const saved = readJson(fullTestsPath(cfg), null);
  if (saved?.head === head && saved.status !== 'not run') { log(cfg, 'tests.full.skip', { head }); return saved; }
  const landed = scout(cfg).batches.some((b) => readJournal(cfg, b.id).landed?.status === 'committed');
  let result;
  if (!cfg.testCmd || !landed) result = { status: 'not run', head, exit: null, reason: landed ? 'no --test command' : 'nothing landed' };
  else {
    log(cfg, 'tests.full.started', { head });
    const t = sh(cfg.testCmd, cfg.repo, COMMAND_LIMIT, testEnv(cfg));
    const failed = testsFailed(t);
    result = { status: failed ? 'failed' : 'passed', head, exit: failed ? t.code || 1 : 0, ...(!failed ? {} : { output: tail(t) }) };
    rollback(cfg); // in case the tests rewrote a tracked file
  }
  writeJsonAtomic(fullTestsPath(cfg), result);
  log(cfg, 'tests.full', result);
  return result;
}

// ---------- Skeptic (--skeptic): a read-only Tirion session proposes requests; code compares the answers before and after ----------
const skepticPath = (cfg) => join(cfg.runDir, 'skeptic.json');
// skeptic.mjs takes only paths inside the folder it runs in
// The deepest folder that holds them all: '/' or 'C:\' when only the root is shared, an error across Windows drives.
export const commonDir = (first, ...rest) => {
  const { root } = parse(resolve(first));
  const parts = resolve(first).slice(root.length).split(sep).filter(Boolean);
  const shared = rest.reduce((n, dir) => {
    const full = resolve(dir);
    if (parse(full).root !== root) throw new Error(`${resolve(first)} and ${full} have no folder in common`);
    const other = full.slice(root.length).split(sep);
    let i = 0;
    while (i < n && parts[i] === other[i]) i++;
    return i;
  }, parts.length);
  return join(root, ...parts.slice(0, shared));
};

function askSkeptic(cfg, diff, model) {
  const out = join(cfg.runDir, 'skeptic.answer.json');
  rmSync(out, { force: true });
  const [cmd, ...pre] = (process.env.SKEPTIC_CMD ?? `${process.execPath}|${join(HERE, 'behaviour', 'skeptic.mjs')}`).split('|');
  const r = spawnSync(cmd, [...pre, cfg.skeptic, cfg.repo, diff, out, '--model', model], { cwd: commonDir(cfg.skeptic, cfg.repo, cfg.runDir), encoding: 'utf8', timeout: COMMAND_LIMIT, maxBuffer: 1 << 28 });
  if (r.status === 0 && existsSync(out)) return { ...readJson(out), status: 'done' };
  const outcome = /did not answer \(([a-z-]+)\)/.exec(r.stderr ?? '')?.[1];
  const error = (r.stderr ?? '').split('\n').find((l) => l.startsWith('Error: '))?.slice(7) ?? r.error?.message ?? tail(r);
  return { outcome, reason: `${model}: ${outcome ?? error}` };
}

function runSkeptic(cfg, head) {
  const plan = scout(cfg);
  if (!plan.batches.some((b) => readJournal(cfg, b.id).landed?.status === 'committed')) return { status: 'skipped', head, reason: 'nothing landed' };
  if (!plan.base) return { status: 'not run', head, reason: 'the plan has no base commit' };
  const diff = join(cfg.runDir, 'skeptic.diff');
  writeFileSync(diff, git(cfg, `diff ${plan.base} HEAD`).out);
  const tried = [];
  for (const { model } of cfg.routes.filter((r) => !r.paid)) {
    log(cfg, 'skeptic.started', { model, base: plan.base, head });
    const r = askSkeptic(cfg, diff, model);
    if (r.status === 'done') return { ...r, head, base: plan.base };
    tried.push(r.reason);
    if (!['quota', 'rate-limited'].includes(r.outcome)) break;
  }
  return { status: 'not run', head, base: plan.base, reason: tried.join('; ') || 'no free model in --models' };
}

const skepticText = (s) => (s.status === 'done'
  ? `${s.tried} attempts, ${s.counterexamples.length} answered differently, ${s.refusedBefore} refused before the change too`
  : `${s.status}: ${s.reason}`);

// A finished result for this HEAD is never asked for again, so a resumed night does not call the model twice.
export async function skeptic(cfg) {
  const head = headSha(cfg);
  const saved = readJson(skepticPath(cfg), null);
  const s = saved?.status === 'done' && saved.head === head ? saved : runSkeptic(cfg, head);
  if (s === saved) log(cfg, 'skeptic.skip', { head });
  else writeJsonAtomic(skepticPath(cfg), s);
  log(cfg, 'skeptic', { status: s.status, differences: s.counterexamples?.length ?? null, ...(s.reason && { reason: s.reason }) });
  // The result belongs to the whole night, not to a batch: like the herald's own handoff to a person, it gets a thread named after who receives it.
  const box = mailbox(cfg);
  const sent = await box.chain('herald');
  const step = (sent.findIndex((d) => d.message.content.sha === head && d.message.content.status === s.status) + 1) || sent.length + 1;
  await box.send('skeptic', 'herald', 'herald', skepticText(s), { status: s.status, sha: head, session: s.session }, undefined, step);
  return { status: s.status, differences: s.counterexamples?.length ?? null };
}

// ---------- SonarQube's numbers for the whole project: once when the night starts, again for the report ----------
const measuresPath = (cfg) => join(cfg.runDir, 'sonar-measures.json');
async function measureBefore(cfg) {
  // never measured again: on a resume the "before" would already include the night's work
  if (!cfg.sonar || existsSync(measuresPath(cfg))) return;
  const before = await sonarMeasures(cfg.sonar);
  writeJsonAtomic(measuresPath(cfg), { before });
  log(cfg, 'sonar.measured', { when: 'before', ok: Boolean(before) });
}
async function measureAfter(cfg, events) {
  const saved = readJson(measuresPath(cfg), {});
  if (!cfg.sonar) return saved;
  const pullRequest = cfg.gate?.pr ?? events.findLast((e) => e.pullRequest)?.pullRequest ?? null;
  saved.after = { main: await sonarMeasures(cfg.sonar), pullRequest, pr: pullRequest ? await sonarMeasures({ ...cfg.sonar, pullRequest }) : null };
  writeJsonAtomic(measuresPath(cfg), saved);
  log(cfg, 'sonar.measured', { when: 'after', ok: Boolean(saved.after.main), pullRequest });
  return saved;
}

// ---------- Herald: the morning report, from journals only ----------
export async function report(cfg) {
  const box = mailbox(cfg);
  const plan = scout(cfg);
  const inbox = [];
  for (const id of [...plan.batches.map((b) => b.id), 'herald']) { const d = await box.take(id, ['herald']); if (d) inbox.push(d); }
  const journals = plan.batches.map((b) => readJournal(cfg, b.id));
  const events = readFileSync(join(cfg.runDir, 'log.jsonl'), 'utf8').split('\n').filter(Boolean)
    .flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); // a kill can leave a half-written line
  const entries = ledgerEntries();
  const nightEntries = entries.filter((e) => e.night === cfg.night);
  const budget = nightBudget(cfg);
  const meta = {
    repoUrl: cfg.repoUrl, headSha: headSha(cfg), sonar: await measureAfter(cfg, events),
    ...(cfg.skeptic && { skeptic: readJson(skepticPath(cfg), undefined) }),
    ...(nightEntries.length ? nightCost(entries, cfg.night) : {}),
    ...(budget && { budget: { used: budget.used(), limit: budget.limit, notStarted: journals.filter((j) => j.landed?.reasons?.includes(BUDGET_REACHED)).length } }),
    modelHealth: modelHealth(cfg).summary(),
    ...(cfg.stopAt && { stopAt: new Date(cfg.stopAt).toISOString() }),
  };
  const impact = await impactFor(cfg.repo, cfg.pkg);
  const render = async () => renderReport({ night: cfg.night, plan, journals, events, meta, impact, handoffs: await box.timeline() });
  const { summary } = await render();
  // The step is the number of handoffs so far, so a repeated report does not hand the same night over twice.
  const step = (await box.all()).filter((d) => d.message.to.id !== 'human').length;
  await box.send('herald', 'human', 'human', `${summary.verdict}: ${summary.committed} of ${plan.batches.length} batches landed, ${summary.refused} refused, ${summary.deferred} deferred; read morning-report.md`, { verdict: summary.verdict, sha: meta.headSha }, undefined, step);
  for (const d of inbox) await box.finish(d, 'in the morning report');
  const finalReport = await render();
  writeFileSync(join(cfg.runDir, 'morning-report.md'), finalReport.markdown);
  writeFileSync(join(cfg.runDir, 'morning-comic.svg'), renderComic({ night: cfg.night, plan, journals, events, meta, handoffs: await box.timeline() }));
  log(cfg, 'report.written', summary);
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (webhook && !events.some((e) => e.event === 'report.sent' && e.sha === meta.headSha && e.verdict === summary.verdict)) {
    const ok = await sendToDiscord(webhook, discordMessage({ night: cfg.night, summary, boxes: finalReport.boxes }));
    if (ok) log(cfg, 'report.sent', { sha: meta.headSha, verdict: summary.verdict, ok: true });
    else log(cfg, 'report.not-sent', { sha: meta.headSha });
  }
  return summary;
}

// ---------- --parallel 2: Tirion works on the next batch in a second worktree, the lane ----------
// The lane is the same night with another checkout: everything but the repo is shared, and what Tirion sets (supervisor) lands on the night.
const laneOf = (cfg) => (cfg.lane ??= new Proxy(cfg, { get: (night, key) => (key === 'repo' ? `${night.repo}.landing-crew-lane` : night[key]) }));
// The same for the code from before a batch, where the Verifier runs tests that failed twice: separate, as the lane may be busy.
const beforeOf = (cfg) => (cfg.before ??= new Proxy(cfg, { get: (night, key) => (key === 'repo' ? `${night.repo}.landing-crew-before` : night[key]) }));

// Put the lane (or another worktree: before, proof) on a commit of the real branch, with nothing of an earlier batch left in it.
const laneAt = (cfg, sha) => worktreeAt(cfg, laneOf(cfg), sha);
function worktreeAt(cfg, lane, sha) {
  if (!existsSync(join(lane.repo, '.git'))) {
    git(cfg, 'worktree prune');
    const r = git(cfg, `worktree add -q --detach "${lane.repo}" ${sha}`);
    if (r.code !== 0) throw new Error(`could not make the lane worktree: ${tail(r)}`);
    // the lane shares the repo's installed packages; only if git ignores them there, so a rollback can never delete them
    const modules = join(cfg.repo, 'node_modules');
    if (existsSync(modules) && !existsSync(join(lane.repo, 'node_modules')) && git(lane, 'check-ignore -q node_modules').code === 0) symlinkSync(modules, join(lane.repo, 'node_modules'), 'junction');
  } else {
    const r = git(lane, `checkout -q -f --detach ${sha}`);
    if (r.code !== 0) throw new Error(`could not move the lane to ${sha}: ${tail(r)}`);
  }
  rollback(lane);
}

// Tirion's change in the lane, kept as a patch: the lane is free for the next batch, and the real branch takes it in turn.
function savePatch(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (!j.migrated || j.migrated.stop || j.patch) return;
  const lane = laneOf(cfg);
  for (const f of newFiles(lane)) git(lane, `add -N -- "${f}"`);
  const patch = join(cfg.runDir, 'batches', `${batchId}.patch`);
  writeFileSync(patch, git(lane, `diff --binary ${j.startSha}`).out);
  j.patch = patch;
  saveJournal(cfg, j);
}

// The Verifier's first move with --parallel: put the lane's change on the real branch, on top of every batch landed before it.
function adopt(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (j.adopted || !j.patch) return j.adopted;
  rollback(cfg); // a kill between applying and saving must not leave the change in twice
  const r = readFileSync(j.patch, 'utf8') ? sh(`git apply --whitespace=nowarn "${j.patch}"`, cfg.repo) : { code: 0 };
  j.adopted = { onto: headSha(cfg), ...(r.code !== 0 && { reasons: [`the change does not apply on top of the batches landed before it: ${tail(r)}`] }) };
  j.startSha = j.adopted.onto; // so the check does not take the landed batches apart as if Tirion had committed them
  if (j.adopted.reasons) j.verified = { ok: false, reasons: j.adopted.reasons };
  saveJournal(cfg, j);
  log(cfg, 'verify.adopted', { batch: batchId, onto: j.adopted.onto, ...(j.adopted.reasons && { reasons: j.adopted.reasons }) });
  return j.adopted;
}

// Files a batch may write: its own, the tests beside them, and with --edit-under anything there.
const footprint = (cfg, b) => (cfg.editUnder ? null : new Set([...b.files, ...besideTests(b.files)]));
const overlaps = (cfg, a, b) => { const fa = footprint(cfg, a); const fb = footprint(cfg, b); return !fa || !fb || [...fb].some((f) => fa.has(f)); };

// One Tirion at a time: it keeps one worker file and one spend reservation at a time, and providers.json is read then written.
const oneTirion = (cfg, fn) => { const run = (cfg.tirionTurn ?? Promise.resolve()).then(fn); cfg.tirionTurn = run.catch(() => {}); return run; };

// ---------- the Omega workflow ----------
const skepticSteps = (cfg) => (cfg.skeptic ? [toolStep('skeptic', 'skeptic', { arguments: {} })] : []);

export function nightWorkflow(cfg) {
  const plan = scout(cfg);
  if (cfg.parallel > 1) return pipelineWorkflow(cfg, plan);
  const steps = [inputStep(), toolStep('scout', 'scout', { arguments: {} })];
  for (const { id } of plan.batches) {
    steps.push(
      toolStep(`migrate_${id}`, 'migrate', { arguments: { batchId: id }, retry: { maxAttempts: cfg.maxCrashes, backoffMs: cfg.retryBackoff * 1000 } }),
      toolStep(`verify_${id}`, 'verify', { arguments: { batchId: id } }),
      toolStep(`land_${id}`, 'land', { arguments: { batchId: id } }),
      toolStep(`gate_${id}`, 'gate', { arguments: { batchId: id } }),
    );
  }
  steps.push(toolStep('full_tests', 'full_tests', { arguments: {} }), ...skepticSteps(cfg), toolStep('report', 'report', { arguments: {} }), outputStep('final', { inputFrom: 'nodes.report.content' }));
  return defineWorkflow({ id: `landing-crew-${cfg.night}`, name: `Landing Crew ${cfg.night}`, steps }).workflow;
}

// --parallel 2 as an Omega graph: a step runs once every step with an edge to it has finished, and the steps of one superstep
// run side by side. So batch N+1's Tirion step (in the lane) runs beside batch N's turn on the real branch (verify, land,
// gate), and turns follow each other in batch order. A batch that may touch the previous one's files waits for its turn to end.
function pipelineWorkflow(cfg, plan) {
  const retry = { maxAttempts: cfg.maxCrashes, backoffMs: cfg.retryBackoff * 1000 };
  const steps = [inputStep(), toolStep('scout', 'scout', { arguments: {} })];
  const edges = [workflowEdge('input', 'scout')];
  let last = 'scout';
  plan.batches.forEach((b, i) => {
    const prev = plan.batches[i - 1];
    steps.push(toolStep(`migrate_${b.id}`, 'migrate_in_lane', { arguments: { batchId: b.id }, retry }), toolStep(`land_${b.id}`, 'land_in_turn', { arguments: { batchId: b.id } }));
    edges.push(workflowEdge(prev ? `migrate_${prev.id}` : 'scout', `migrate_${b.id}`), workflowEdge(`migrate_${b.id}`, `land_${b.id}`));
    if (prev) edges.push(workflowEdge(`land_${prev.id}`, `land_${b.id}`));
    if (prev && overlaps(cfg, prev, b)) edges.push(workflowEdge(`land_${prev.id}`, `migrate_${b.id}`));
    last = `land_${b.id}`;
  });
  steps.push(toolStep('full_tests', 'full_tests', { arguments: {} }), ...skepticSteps(cfg), toolStep('report', 'report', { arguments: {} }), outputStep('final', { inputFrom: 'nodes.report.content' }));
  const toReport = cfg.skeptic ? [workflowEdge('full_tests', 'skeptic'), workflowEdge('skeptic', 'report')] : [workflowEdge('full_tests', 'report')];
  edges.push(workflowEdge(last, 'full_tests'), ...toReport, workflowEdge('report', 'final'));
  return defineWorkflow({ id: `landing-crew-${cfg.night}`, name: `Landing Crew ${cfg.night}`, steps, edges }).workflow;
}

export function createRunner(cfg) {
  cfg.trace ??= nightTrace(cfg.runDir);
  const tools = new ToolRegistry();
  // Every tool is idempotent per batch (each keeps its own journal under runs/<night>/batches),
  // so Omega may safely re-run one that was in flight when the night was killed.
  const reg = (name, description, inputSchema, fn, annotations = {}) =>
    tools.register(tool({ name, description, inputSchema, execute: fn, annotations: { idempotent: true, ...annotations } }));
  const long = (sec) => ({ timeoutMs: sec * 1000 });
  const crew = { migrator: cfg.parallel > 1 ? (...a) => oneTirion(cfg, () => migrator(...a)) : migrator, verifier, lander, gate };
  // One step of the night: these roles answer the batch's deliveries until the next one belongs to a later step.
  const turnIn = (where, ...names) => async ({ batchId }) => {
    await mailbox(cfg).work(batchId, Object.fromEntries(names.map((n) => [n, (work, d) => crew[n](where, batchId, work, d)])));
    await storeReceipt(cfg, batchId);
    await safely(sayTo(cfg), 'remember', () => remember(cfg, batchOf(cfg, batchId), readJournal(cfg, batchId), sayTo(cfg)));
    releaseLease(cfg, batchId);
    const j = readJournal(cfg, batchId);
    return { landed: j.landed ?? null, sonar: j.sonar?.status ?? null, handoffs: (await mailbox(cfg).chain(batchId)).length };
  };
  const turn = (...names) => turnIn(cfg, ...names);
  reg('scout', 'Plan the night from the deprecated call sites.', {}, () => { const p = scout(cfg); return { total: p.total, batches: p.batches.length }; });
  reg('migrate', 'Have Tirion migrate one batch.', { batchId: 'string' }, turn('migrator'), { idempotencyKeyArgument: 'batchId', ...long((cfg.tirionTimeout + 130) * (cfg.routes.length + 1) * (SHORT_WAITS + 1) + SHORT_WAITS * 300) });
  reg('verify', 'Verify one batch with code.', { batchId: 'string' }, turn('verifier', 'migrator'), { idempotencyKeyArgument: 'batchId', ...long((MAX_REPAIRS + 1) * 3 * 3600 + MAX_REPAIRS * (cfg.tirionTimeout + 130)) });
  reg('land', 'Commit or refuse one batch.', { batchId: 'string' }, turn('lander'), { idempotencyKeyArgument: 'batchId' });
  reg('gate', 'Scan one landed batch with SonarQube and have Tirion fix what it finds.', { batchId: 'string' }, turn('gate', 'migrator', 'verifier', 'lander'), { idempotencyKeyArgument: 'batchId', ...long((MAX_COVERAGE_REPAIRS + 1) * 3 * 3600 + MAX_COVERAGE_REPAIRS * (cfg.tirionTimeout + 130)) });
  if (cfg.parallel > 1) {
    const migrateTimeout = (cfg.tirionTimeout + 130) * (cfg.routes.length + 1) * (SHORT_WAITS + 1) + SHORT_WAITS * 300;
    reg('migrate_in_lane', 'Have Tirion migrate one batch in the lane worktree, beside the batch before it.', { batchId: 'string' }, async ({ batchId }) => {
      const j = readJournal(cfg, batchId);
      if (j.landed?.status === 'deferred' || (!j.migrated && !j.sessionId)) laneAt(cfg, headSha(cfg)); // a fresh start; a cut-off session resumes in the lane as it was
      const done = await turnIn(laneOf(cfg), 'migrator')({ batchId });
      savePatch(cfg, batchId);
      return done;
    }, { idempotencyKeyArgument: 'batchId', ...long(migrateTimeout * 2) }); // it may wait for the other lane's Tirion first
    reg('land_in_turn', 'Verify, land and gate one batch on the real branch, after every batch before it.', { batchId: 'string' }, turn('verifier', 'migrator', 'lander', 'gate'), { idempotencyKeyArgument: 'batchId', ...long(2 * ((MAX_COVERAGE_REPAIRS + 1) * 3 * 3600 + MAX_COVERAGE_REPAIRS * (cfg.tirionTimeout + 130)) + migrateTimeout) });
  }
  reg('full_tests', 'Run the whole test suite on the final commit.', {}, () => fullTests(cfg), long(3600));
  reg('skeptic', 'Have a read-only Tirion session propose requests that answer differently after the change.', {}, () => skeptic(cfg), long(3600 * (cfg.routes.length + 1)));
  reg('report', 'Write the morning report.', {}, () => report(cfg));

  const ckpt = join(cfg.runDir, 'checkpoint.json');
  const onEvent = async (event) => {
    if (event.kind !== 'workflow.checkpointed') return;
    writeJsonAtomic(ckpt, { workflowRunId: event.workflowRunId, checkpoint: event.checkpoint });
    log(cfg, 'checkpoint', { phase: event.checkpoint.phase, superstep: event.checkpoint.superstep, next: event.checkpoint.nextNodeIds });
  };
  // Omega's own durable tool journal: a restarted night replays succeeded tool steps
  // instead of re-running them (same runId across restarts).
  const journal = { runId: `landing-crew-${cfg.night}`, store: new FileOmegaDurableTaskJournalStore(join(cfg.runDir, 'tool-journal.json')) };
  const runtime = new OmegaRuntime({ tools, providers: new ProviderRegistry(), journal, trace: cfg.trace.sink });
  // the graph is a chain with no loops, so Omega's default guard of 64 supersteps would only stop a long night (16 batches need 69)
  return new AgentWorkflowRunner({ runtime, journal, agents: [], onEvent, maxSupersteps: 10_000 });
}

// What the night writes to trace.json goes through Omega's secret masking, with the night's own keys as well.
const redacted = (run) => withRedactedTrace(Object.entries(process.env).filter(([k]) => SECRET_ENV.test(k)).map(([, v]) => v), run);

const deferredBatches = (cfg) => scout(cfg).batches.map((b) => readJournal(cfg, b.id)).filter((j) => j.landed?.status === 'deferred');

export async function runNight(cfg) {
  mkdirSync(join(cfg.runDir, 'batches'), { recursive: true });
  cfg.audit ??= openAudit(cfg.runDir, cfg.night);
  if (cfg.audit.freed) log(cfg, 'audit.lock-freed', { ...cfg.audit.freed, reason: 'its writer was killed during a write; the log goes on' });
  const workflow = nightWorkflow(cfg);
  const runner = createRunner(cfg);
  const saved = readJson(join(cfg.runDir, 'checkpoint.json'), null);
  const finished = saved?.checkpoint.phase === 'finished';
  const open = deferredBatches(cfg);
  if (finished && !open.length) {
    log(cfg, 'night.already-finished');
    return { status: 'succeeded', output: readJson(join(cfg.runDir, 'checkpoint.json')).checkpoint.state?.output };
  }
  providerState(cfg.runDir).forgetRejected();
  await measureBefore(cfg);
  if (saved && !finished) {
    log(cfg, 'night.resumed', { skipping: saved.checkpoint.completedNodeIds, next: saved.checkpoint.nextNodeIds });
    await waitForOldTirion(cfg);
    await handOut(cfg);
    return redacted(() => runner.resume(workflow, { input: saved.checkpoint.state.input }, { checkpoint: saved.checkpoint }));
  }
  // A fresh Omega run, not a resume: resuming a finished run would replay the deferred steps' results.
  // Landed batches skip themselves through their own journals.
  const dirty = git(cfg, 'status --porcelain --untracked-files=no').out.trim();
  if (dirty) throw new Error(`commit or stash your changes first; the night rolls back tracked files:\n${dirty}`);
  if (finished) log(cfg, 'night.retrying-deferred', { batches: open.map((j) => j.id) });
  log(cfg, 'night.started', { repo: cfg.repo, head: git(cfg, 'rev-parse --short HEAD').out.trim() });
  await waitForOldTirion(cfg);
  await handOut(cfg);
  return redacted(() => runner.run(workflow, { input: { night: cfg.night } }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cfg = parseArgs(process.argv.slice(2));
  mkdirSync(cfg.runDir, { recursive: true });
  // per checkout, so two nights can never edit the same files
  takeLock(resolve(cfg.repo, git(cfg, 'rev-parse --git-dir').out.trim(), 'landing-crew.lock'), 'a night in this checkout');
  let run = await runNight(cfg);
  while (cfg.waitForQuota && run.status === 'succeeded') {
    const [retryAt] = deferredBatches(cfg).map((j) => j.landed.retryAt).filter(Boolean).sort();
    if (!retryAt) break;
    log(cfg, 'night.waiting', { until: retryAt });
    await sleep(Math.max(1000, Math.min(Date.parse(retryAt), cfg.stopAt ?? Infinity) - Date.now())); // never past the stop time
    run = await runNight(cfg);
  }
  const status = run.status === 'succeeded' && readJson(fullTestsPath(cfg), {}).status === 'failed' ? 'full test suite failed' : run.status;
  log(cfg, 'night.finished', { status, output: run.output });
  process.exit(status === 'succeeded' ? 0 : 1);
}
