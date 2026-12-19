// Landing Crew: one night = one durable Omega workflow.
//
//   scout -> [migrate -> verify -> land] per batch -> full test suite -> report
//
// Every finished step is checkpointed to disk (tmp + rename) before the next one
// starts. Run the same command again after a crash or kill -9 and it resumes from
// the last checkpoint: finished steps are skipped, nothing is paid for twice.
//
// Usage:
//   node crew/night.mjs --repo <dir> --night night0 --tsconfig server/tsconfig.json \
//     --pkg typeorm --tsc "pnpm -s typecheck:server" [--test "node server/test/index.mts"] \
//     [--runs runs] [--guide crew/migrations/<pkg>.json] [--batch-size 5] [--tirion-timeout 1800] [--tirion-max-requests 12] \
//     [--models gemini-a-flash,gemini-b-flash] [--config-set luna] [--wait-for-quota] [--max-night-requests N] \
//     [--repo-url https://github.com/<you>/<fork>] [--max-crashes 3] [--retry-backoff 30] [--retry-stall 120]
// --models: free models, tried in order. --config-set: a paid Tirion config set, tried before them, under the
// project's spend cap; on its own it has no free fallback.
// If no model is available the batch is deferred: run the same command again later to pick it up.
// Env: TIRION_CMD (default "tirion"; "|" separates a program from its leading args),
//      LANDING_CREW_SPEND_FILE (default ~/.landing-crew-spend.json)
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AgentWorkflowRunner,
  FileOmegaDurableTaskJournalStore,
  OmegaRuntime,
  ProviderRegistry,
  ToolRegistry,
  defineWorkflow,
  inputStep,
  outputStep,
  tool,
  toolStep,
} from '@future-agi/omega-core';
import { classify, providerState, reserve, routesOf, settle } from './providers.mjs';
import { renderReport } from './report.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const GUARD = /eslint-disable|@ts-ignore|@ts-expect-error|NOSONAR|:\s*any\b|\bas any\b|\.skip\(|\.only\(/;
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
    if (!(n > 0)) throw new Error(`--${key} must be a positive number`);
    return n;
  };
  const runDir = resolve(a.runs ?? join(HERE, '..', 'runs'), a.night);
  return {
    repo: resolve(a.repo),
    night: a.night,
    repoUrl: a['repo-url'], // for commit links in the report
    tsconfig: a.tsconfig,
    pkg: a.pkg,
    tscCmd: a.tsc,
    testCmd: a.test,
    batchSize: num('batch-size', 5),
    tirionTimeout: num('tirion-timeout', 1800),
    tirionMaxRequests: num('tirion-max-requests', 12),
    maxNightRequests: num('max-night-requests', Infinity),
    maxCrashes: Math.min(num('max-crashes', 3), 10), // Omega allows at most 10 attempts per step
    retryBackoff: num('retry-backoff', 30),
    retryStall: num('retry-stall', 120),
    waitForQuota: a['wait-for-quota'] ?? false,
    routes: routesOf({ configSet: a['config-set'], models: (a.models ?? (a['config-set'] ? '' : 'gemini-3.5-flash')).split(',').filter(Boolean) }),
    runDir,
    guide: JSON.parse(readFileSync(a.guide ?? join(HERE, 'migrations', `${a.pkg}.json`), 'utf8')).replacements,
  };
}

// ---------- small helpers ----------
const sh = (cmd, cwd) => {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  // out = stdout only (git file lists); all = stdout + stderr (tool output to scan)
  return { code: r.status, out: r.stdout ?? '', all: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const git = (cfg, args) => sh(`git ${args}`, cfg.repo);
const changedFiles = (cfg) => git(cfg, 'diff --name-only').out.split('\n').map((s) => s.trim()).filter(Boolean);
// Safe because a night only starts on a clean tree: every tracked change is Tirion's.
const rollback = (cfg) => git(cfg, 'checkout -- .');
const tail = (r) => `${r.error ?? ''}${r.all ?? `${r.stdout ?? ''}${r.stderr ?? ''}`}`.trim().slice(-300);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const writeJsonAtomic = (path, value) => {
  writeFileSync(`${path}.tmp`, JSON.stringify(value, null, 2));
  renameSync(`${path}.tmp`, path);
};
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);

function log(cfg, event, data = {}) {
  const line = { ts: new Date().toISOString(), night: cfg.night, event, ...data };
  appendFileSync(join(cfg.runDir, 'log.jsonl'), `${JSON.stringify(line)}\n`);
  console.log(`${line.ts} ${event} ${Object.entries(data).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' ')}`);
}

const journalPath = (cfg, id) => join(cfg.runDir, 'batches', `${id}.json`);
const readJournal = (cfg, id) => readJson(journalPath(cfg, id), { id, attempts: 0 });
const saveJournal = (cfg, j) => writeJsonAtomic(journalPath(cfg, j.id), j);

// ---------- Scout: plan the night once, reuse the plan on resume ----------
export function scout(cfg) {
  const planPath = join(cfg.runDir, 'plan.json');
  if (existsSync(planPath)) return readJson(planPath);
  const out = join(cfg.runDir, 'scout.json');
  const r = spawnSync(process.execPath, [join(HERE, 'scout-deprecations.mjs'), cfg.repo, cfg.tsconfig, cfg.pkg, out], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`scout failed: ${r.stderr}`);
  const hits = readJson(out).hits.filter((h) => cfg.guide[h.symbol]);
  // Batches never split a file, so line numbers stay valid for every batch.
  const byFile = new Map();
  for (const h of hits) byFile.set(h.file, [...(byFile.get(h.file) ?? []), h]);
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
    total: hits.length,
    batches: batches.map((b, i) => ({ id: `b${String(i + 1).padStart(2, '0')}`, files: [...new Set(b.map((h) => h.file))], hits: b })),
  };
  writeJsonAtomic(planPath, plan);
  log(cfg, 'scout.planned', { deprecatedUses: plan.total, batches: plan.batches.length });
  return plan;
}

const batchOf = (cfg, id) => scout(cfg).batches.find((b) => b.id === id);

// ---------- Migrator: Tirion is the only thing that edits code ----------
function prompt(cfg, batch) {
  const lines = batch.hits.map((h) => `- ${h.file}:${h.line} \`${h.symbol}\`: ${cfg.guide[h.symbol]}`);
  return [
    `Landing Crew batch ${batch.id}. Migrate these deprecated ${cfg.pkg} uses to their replacements:`,
    ...lines,
    `Edit only these files: ${batch.files.join(', ')}.`,
    'Keep behaviour exactly the same. Never add eslint-disable, @ts-ignore, @ts-expect-error, NOSONAR or `any`; never skip, delete or weaken a test assertion.',
    'Do not run builds, tests or linters; the crew verifies your change itself.',
  ].join('\n');
}

const SHORT_WAITS = 3;

export async function migrate(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  // Landed as deferred means an earlier pass gave up on it: this pass starts the batch over.
  if (j.landed?.status === 'deferred') {
    for (const k of ['migrated', 'verified', 'landed', 'sessionId', 'crashes', 'lastExit']) delete j[k];
    saveJournal(cfg, j);
  }
  if (j.migrated) { log(cfg, 'migrate.skip', { batch: batchId, reason: 'already migrated' }); return j.migrated; }
  const batch = batchOf(cfg, batchId);
  const providers = providerState(cfg.runDir);
  const finish = (migrated) => {
    j.migrated = { sessionId: j.sessionId ?? null, changedFiles: changedFiles(cfg), usage: j.usage ?? null, ...migrated };
    saveJournal(cfg, j);
    return j.migrated;
  };
  const defer = (reasons, retryAt) => {
    log(cfg, 'migrate.deferred', { batch: batchId, reasons, retryAt });
    return finish({ ...j.lastExit, stop: { status: 'deferred', reasons, retryAt } });
  };

  for (let waits = 0; ;) {
    const night = providers.requestsLeft(cfg.maxNightRequests);
    if (night.left <= 0) return defer(['night request cap'], night.retryAt);
    const { route, reasons, retryAt, short } = providers.pick(cfg.routes, cfg.tirionMaxRequests);
    if (!route) {
      if (!short || waits >= SHORT_WAITS) return defer(reasons, retryAt);
      waits += 1;
      log(cfg, 'migrate.waiting', { batch: batchId, reasons, until: retryAt });
      await sleep(Math.max(0, Date.parse(retryAt) - Date.now()));
      continue;
    }
    const maxRequests = Math.min(cfg.tirionMaxRequests, night.left);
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
async function runBatch(cfg, batch, j, route, maxRequests, providers) {
  // Tirion prints its session id as soon as it starts; we save it at once, so a kill
  // mid-call resumes that session (--resume) instead of paying for the batch again.
  const resumed = Boolean(j.sessionId);
  if (!resumed) rollback(cfg);
  j.attempts += 1;
  saveJournal(cfg, j);
  const resultFile = join(cfg.runDir, 'batches', `${batch.id}.tirion.json`);
  rmSync(resultFile, { force: true }); // a crash writes none, and must not be read as the previous run
  const reservation = route.paid ? reserve({ night: cfg.night, batch: batch.id, session: j.sessionId ?? null, model: route.model, maxRequests: cfg.tirionMaxRequests }) : null;
  log(cfg, 'migrate.started', { batch: batch.id, files: batch.files, uses: batch.hits.length, attempt: j.attempts, model: route.model, resume: j.sessionId ?? null });

  const [cmd, ...pre] = (process.env.TIRION_CMD ?? 'tirion').split('|');
  const args = [
    ...pre,
    '--prompt', prompt(cfg, batch),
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
  const r = await runTirion(cfg, cmd, args, { ...process.env, TIRION_ROUTING_ENABLED: 'false', ...route.env }, (sessionId) => {
    if (j.sessionId === sessionId) return;
    j.sessionId = sessionId;
    saveJournal(cfg, j);
    log(cfg, 'migrate.session', { batch: batch.id, session: sessionId });
  });
  let res = {};
  try { res = readJson(resultFile, {}); } catch { /* cut off while writing: same as no result */ }
  j.sessionId = res.session_id ?? j.sessionId;
  const verdict = classify(r, res);
  providers.addRequests(addUsage(j, res));
  j.lastExit = { exit: r.status, classification: res.exit_classification ?? null };
  (j.modelsTried ??= []).push({ model: route.model, outcome: verdict.outcome });
  saveJournal(cfg, j);
  if (reservation) {
    const unpriced = settle(reservation, { status: r.status, error: r.error, res, session: j.sessionId });
    if (unpriced) providers.markDown(route.model, `no known price for ${unpriced}`, null);
  }
  return { r: { ...r, resumed }, res, ...verdict };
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

// Run Tirion, streaming stderr so the session id is captured the moment it is printed.
function runTirion(cfg, cmd, args, env, onSession) {
  return new Promise((resolveRun) => {
    // Tirion ends itself at --timeout; the timeout here is for one that hangs.
    const child = spawn(cmd, args, { cwd: cfg.repo, env, stdio: ['ignore', 'ignore', 'pipe'], timeout: (cfg.tirionTimeout + 120) * 1000 });
    let stderr = '';
    let stalled = false;
    let stall;
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      // Tirion announces a provider retry once, then keeps asking (58 times in 2 minutes) until --timeout.
      clearTimeout(stall);
      if (/provider retry \d+/.test(chunk)) stall = setTimeout(() => { stalled = true; child.kill(); }, cfg.retryStall * 1000);
      const m = /tirion: session (sess_[A-Za-z0-9]+)/.exec(stderr);
      if (m) onSession(m[1]);
    });
    child.on('error', (error) => { clearTimeout(stall); resolveRun({ status: null, error, stderr }); });
    child.on('close', (status) => { clearTimeout(stall); resolveRun({ status, stderr, stalled }); });
  });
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
  return [...seen.values()].filter((f) => /\.(test|spec)\.tsx?$/.test(f)).map((f) => relative(cfg.repo, f).replaceAll('\\', '/')).sort();
}

export function verify(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (j.verified) { log(cfg, 'verify.skip', { batch: batchId }); return j.verified; }
  if (j.migrated?.stop) return { ok: false, reasons: j.migrated.stop.reasons };
  const batch = batchOf(cfg, batchId);
  const reasons = [];

  const changed = changedFiles(cfg);
  if (!changed.length) reasons.push('Tirion changed nothing');
  for (const f of changed) if (!batch.files.includes(f)) reasons.push(`edited a file outside the batch: ${f}`);
  for (const f of git(cfg, 'diff --diff-filter=D --name-only').out.split('\n').filter(Boolean)) {
    if (isTest(f)) reasons.push(`deleted a test file: ${f}`);
  }
  for (const line of git(cfg, 'diff -U0').out.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++') && GUARD.test(line)) reasons.push(`diff guard: ${line.slice(1).trim().slice(0, 120)}`);
  }

  const tsc = sh(cfg.tscCmd, cfg.repo);
  let tscErrors = (tsc.all.match(/error TS\d+/g) ?? []).length;
  if (tscErrors === 0 && tsc.code !== 0) {
    tscErrors = null;
    reasons.push(`tsc check could not run (exit ${tsc.code}): ${tail(tsc)}`);
  } else if (tscErrors > 0) reasons.push(`tsc: ${tscErrors} errors`);

  // the batch's deprecated uses must be gone
  const out = join(cfg.runDir, 'batches', `${batchId}.scout.json`);
  rmSync(out, { force: true });
  const sc = spawnSync(process.execPath, [join(HERE, 'scout-deprecations.mjs'), cfg.repo, cfg.tsconfig, cfg.pkg, out], { encoding: 'utf8' });
  let left = null;
  if (sc.status === 0 && existsSync(out)) left = readJson(out).hits.filter((h) => batch.files.includes(h.file) && cfg.guide[h.symbol]).length;
  else reasons.push(`deprecated-use check could not run (exit ${sc.status}): ${tail(sc)}`);
  if (left > 0) reasons.push(`${left} deprecated uses still in the batch files`);

  let tests = null;
  if (cfg.testCmd && !reasons.length) { // an already failed batch is not worth minutes of tests
    try {
      const testFiles = relatedTests(cfg, changed);
      if (testFiles.length) {
        const t = sh(`${cfg.testCmd} ${testFiles.map((f) => `"${f}"`).join(' ')}`, cfg.repo);
        tests = { files: testFiles, exit: t.code };
        if (t.code !== 0) reasons.push(`tests failed (exit ${t.code}): ${testFiles.join(', ')}`);
      } else {
        tests = { files: [], exit: null, reason: 'no related tests' };
        log(cfg, 'verify.not-tested', { batch: batchId, reason: tests.reason });
      }
    } catch (error) {
      reasons.push(`related-test check could not run: ${error.message}`);
    }
  }

  j.verified = { ok: reasons.length === 0, reasons, tscErrors, deprecatedLeft: left, tests };
  saveJournal(cfg, j);
  log(cfg, j.verified.ok ? 'verify.pass' : 'verify.fail', { batch: batchId, reasons });
  return j.verified;
}

// ---------- Lander: commit a verified batch, or refuse it and roll back ----------
export function land(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (j.landed) { log(cfg, 'land.skip', { batch: batchId }); return j.landed; }
  const batch = batchOf(cfg, batchId);
  const marker = `Landing-Crew-Batch: ${cfg.night}/${batchId}`;
  const files = batch.files.map((f) => `"${f}"`).join(' ');

  // a kill between commit and journal write: the commit is already there, don't make another
  if (git(cfg, 'log -1 --format=%B').out.includes(marker)) {
    j.landed = { status: 'committed', sha: git(cfg, 'rev-parse HEAD').out.trim() };
  } else if (j.verified?.ok) {
    git(cfg, `add -- ${files}`);
    const msg = [
      `landing-crew(${cfg.night}): migrate ${batch.hits.length} deprecated ${cfg.pkg} uses (${batchId})`,
      '',
      ...batch.hits.map((h) => `- ${h.file}:${h.line} ${h.symbol}`),
      '',
      `Tirion-Session: ${j.sessionId ?? 'unknown'}`,
      marker,
    ].join('\n');
    const msgFile = join(cfg.runDir, 'batches', `${batchId}.msg`);
    writeFileSync(msgFile, msg);
    const c = git(cfg, `commit -q -F "${msgFile}"`);
    if (c.code !== 0) throw new Error(`commit failed for ${batchId}: ${c.all}`);
    j.landed = { status: 'committed', sha: git(cfg, 'rev-parse HEAD').out.trim() };
  } else {
    // refused or deferred: put the files back exactly as they were
    rollback(cfg);
    j.landed = j.migrated?.stop ?? { status: 'refused', reasons: j.verified?.reasons ?? ['not verified'] };
  }
  saveJournal(cfg, j);
  log(cfg, `land.${j.landed.status}`, { batch: batchId, ...j.landed });
  return j.landed;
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
    const t = sh(cfg.testCmd, cfg.repo);
    result = { status: t.code === 0 ? 'passed' : 'failed', head, exit: t.code, ...(t.code === 0 ? {} : { output: tail(t) }) };
    rollback(cfg); // in case the tests rewrote a tracked file
  }
  writeJsonAtomic(fullTestsPath(cfg), result);
  log(cfg, 'tests.full', result);
  return result;
}

// ---------- Herald: the morning report, from journals only ----------
export function report(cfg) {
  const plan = scout(cfg);
  const journals = plan.batches.map((b) => readJournal(cfg, b.id));
  const events = readFileSync(join(cfg.runDir, 'log.jsonl'), 'utf8').split('\n').filter(Boolean)
    .flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); // a kill can leave a half-written line
  const meta = { repoUrl: cfg.repoUrl, headSha: git(cfg, 'rev-parse HEAD').out.trim() };
  const { markdown, summary } = renderReport({ night: cfg.night, plan, journals, events, meta });
  writeFileSync(join(cfg.runDir, 'morning-report.md'), markdown);
  log(cfg, 'report.written', summary);
  return summary;
}

// ---------- the Omega workflow ----------
export function nightWorkflow(cfg) {
  const plan = scout(cfg);
  const steps = [inputStep(), toolStep('scout', 'scout', { arguments: {} })];
  for (const { id } of plan.batches) {
    steps.push(
      toolStep(`migrate_${id}`, 'migrate', { arguments: { batchId: id }, retry: { maxAttempts: cfg.maxCrashes, backoffMs: cfg.retryBackoff * 1000 } }),
      toolStep(`verify_${id}`, 'verify', { arguments: { batchId: id } }),
      toolStep(`land_${id}`, 'land', { arguments: { batchId: id } }),
    );
  }
  steps.push(toolStep('full_tests', 'full_tests', { arguments: {} }), toolStep('report', 'report', { arguments: {} }), outputStep('final', { inputFrom: 'nodes.report.content' }));
  return defineWorkflow({ id: `landing-crew-${cfg.night}`, name: `Landing Crew ${cfg.night}`, steps }).workflow;
}

function createRunner(cfg) {
  const tools = new ToolRegistry();
  // Every tool is idempotent per batch (each keeps its own journal under runs/<night>/batches),
  // so Omega may safely re-run one that was in flight when the night was killed.
  const reg = (name, description, inputSchema, fn, annotations = {}) =>
    tools.register(tool({ name, description, inputSchema, execute: fn, annotations: { idempotent: true, ...annotations } }));
  const long = (sec) => ({ timeoutMs: sec * 1000 });
  reg('scout', 'Plan the night from the deprecated call sites.', {}, () => { const p = scout(cfg); return { total: p.total, batches: p.batches.length }; });
  reg('migrate', 'Have Tirion migrate one batch.', { batchId: 'string' }, async ({ batchId }) => migrate(cfg, batchId), { idempotencyKeyArgument: 'batchId', ...long((cfg.tirionTimeout + 130) * (cfg.routes.length + 1) * (SHORT_WAITS + 1) + SHORT_WAITS * 300) });
  reg('verify', 'Verify one batch with code.', { batchId: 'string' }, ({ batchId }) => verify(cfg, batchId), { idempotencyKeyArgument: 'batchId', ...long(3600) });
  reg('land', 'Commit or refuse one batch.', { batchId: 'string' }, ({ batchId }) => land(cfg, batchId), { idempotencyKeyArgument: 'batchId' });
  reg('full_tests', 'Run the whole test suite on the final commit.', {}, () => fullTests(cfg), long(3600));
  reg('report', 'Write the morning report.', {}, () => report(cfg));

  const ckpt = join(cfg.runDir, 'checkpoint.json');
  const onEvent = (event) => {
    if (event.kind !== 'workflow.checkpointed') return;
    writeJsonAtomic(ckpt, { workflowRunId: event.workflowRunId, checkpoint: event.checkpoint });
    log(cfg, 'checkpoint', { phase: event.checkpoint.phase, superstep: event.checkpoint.superstep, next: event.checkpoint.nextNodeIds });
  };
  // Omega's own durable tool journal: a restarted night replays succeeded tool steps
  // instead of re-running them (same runId across restarts).
  const journal = { runId: `landing-crew-${cfg.night}`, store: new FileOmegaDurableTaskJournalStore(join(cfg.runDir, 'tool-journal.json')) };
  const runtime = new OmegaRuntime({ tools, providers: new ProviderRegistry(), journal });
  return new AgentWorkflowRunner({ runtime, journal, agents: [], onEvent });
}

const deferredBatches = (cfg) => scout(cfg).batches.map((b) => readJournal(cfg, b.id)).filter((j) => j.landed?.status === 'deferred');

export async function runNight(cfg) {
  mkdirSync(join(cfg.runDir, 'batches'), { recursive: true });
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
  if (saved && !finished) {
    log(cfg, 'night.resumed', { skipping: saved.checkpoint.completedNodeIds, next: saved.checkpoint.nextNodeIds });
    return runner.resume(workflow, { input: saved.checkpoint.state.input }, { checkpoint: saved.checkpoint });
  }
  // A fresh Omega run, not a resume: resuming a finished run would replay the deferred steps' results.
  // Landed batches skip themselves through their own journals.
  const dirty = git(cfg, 'status --porcelain --untracked-files=no').out.trim();
  if (dirty) throw new Error(`commit or stash your changes first; the night rolls back tracked files:\n${dirty}`);
  if (finished) log(cfg, 'night.retrying-deferred', { batches: open.map((j) => j.id) });
  log(cfg, 'night.started', { repo: cfg.repo, head: git(cfg, 'rev-parse --short HEAD').out.trim() });
  return runner.run(workflow, { input: { night: cfg.night } });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cfg = parseArgs(process.argv.slice(2));
  mkdirSync(cfg.runDir, { recursive: true });
  let run = await runNight(cfg);
  while (cfg.waitForQuota && run.status === 'succeeded') {
    const [retryAt] = deferredBatches(cfg).map((j) => j.landed.retryAt).filter(Boolean).sort();
    if (!retryAt) break;
    log(cfg, 'night.waiting', { until: retryAt });
    await sleep(Math.max(1000, Date.parse(retryAt) - Date.now()));
    run = await runNight(cfg);
  }
  const status = run.status === 'succeeded' && readJson(fullTestsPath(cfg), {}).status === 'failed' ? 'full test suite failed' : run.status;
  log(cfg, 'night.finished', { status, output: run.output });
  process.exit(status === 'succeeded' ? 0 : 1);
}
