// Landing Crew: one night = one durable Omega workflow.
//
//   scout -> [migrate -> verify -> land] per batch -> report
//
// Every finished step is checkpointed to disk (tmp + rename) before the next one
// starts. Run the same command again after a crash or kill -9 and it resumes from
// the last checkpoint: finished steps are skipped, nothing is paid for twice.
//
// Usage:
//   node crew/night.mjs --repo <dir> --night night0 --tsconfig server/tsconfig.json \
//     --pkg typeorm --tsc "pnpm -s typecheck:server" [--test "node server/test/index.mts"] \
//     [--runs runs] [--guide crew/migrations/<pkg>.json] [--batch-size 5] [--tirion-timeout 1800] [--tirion-max-requests 12]
// Env: TIRION_CMD (default "tirion"; "|" separates a program from its leading args)
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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

const HERE = fileURLToPath(new URL('.', import.meta.url));
const GUARD = /eslint-disable|@ts-ignore|@ts-expect-error|NOSONAR|:\s*any\b|\bas any\b|\.skip\(|\.only\(/;
const isTest = (f) => /\.(test|spec)\.ts$|\/test\//.test(f);

export function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1];
  if (!a.repo || !a.night || !a.tsconfig || !a.pkg || !a.tsc) {
    throw new Error('required: --repo --night --tsconfig --pkg --tsc');
  }
  const runDir = resolve(a.runs ?? join(HERE, '..', 'runs'), a.night);
  return {
    repo: resolve(a.repo),
    night: a.night,
    tsconfig: a.tsconfig,
    pkg: a.pkg,
    tscCmd: a.tsc,
    testCmd: a.test,
    batchSize: Number(a['batch-size'] ?? 5),
    tirionTimeout: Number(a['tirion-timeout'] ?? 1800),
    tirionMaxRequests: Number(a['tirion-max-requests'] ?? 12),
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

export async function migrate(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (j.migrated) { log(cfg, 'migrate.skip', { batch: batchId, reason: 'already migrated' }); return j.migrated; }
  const batch = batchOf(cfg, batchId);
  // Tirion prints its session id as soon as it starts; we save it at once, so a kill
  // mid-call resumes that session (--resume) instead of paying for the batch again.
  if (!j.sessionId) git(cfg, `checkout -- ${batch.files.map((f) => `"${f}"`).join(' ')}`);
  j.attempts += 1;
  saveJournal(cfg, j);
  log(cfg, 'migrate.started', { batch: batchId, files: batch.files, uses: batch.hits.length, attempt: j.attempts, resume: j.sessionId ?? null });

  const resultFile = join(cfg.runDir, 'batches', `${batchId}.tirion.json`);
  const [cmd, ...pre] = (process.env.TIRION_CMD ?? 'tirion').split('|');
  const args = [
    ...pre,
    '--prompt', prompt(cfg, batch),
    '--format', 'result-json',
    '--result-file', resultFile,
    '--prompt-permission-mode', 'auto-approve-ask',
    '--timeout', String(cfg.tirionTimeout),
    '--max-model-requests', String(cfg.tirionMaxRequests),
    ...(j.sessionId ? ['--resume', j.sessionId] : []),
  ];
  const r = await runTirion(cmd, args, cfg.repo, (sessionId) => {
    if (j.sessionId === sessionId) return;
    j.sessionId = sessionId;
    saveJournal(cfg, j);
    log(cfg, 'migrate.session', { batch: batchId, session: sessionId });
  });
  const res = readJson(resultFile, {});
  j.sessionId = res.session_id ?? j.sessionId;
  saveJournal(cfg, j);
  // 75 = provider connection lost; anything outside 0/1/143 = Tirion itself crashed.
  // Both are safe to retry: Omega's step retry resumes the same Tirion session.
  if (r.status === 75 || ![0, 1, 143].includes(r.status)) {
    log(cfg, 'migrate.retryable', { batch: batchId, exit: r.status, session: j.sessionId, stderr: `${r.error ?? ''}${r.stderr ?? ''}`.slice(-400) });
    throw new Error(`tirion exited ${r.status} on ${batchId}; retrying`);
  }

  j.migrated = {
    sessionId: j.sessionId ?? null,
    exit: r.status,
    classification: res.exit_classification ?? null,
    outcome: res.outcome ?? null,
    changedFiles: git(cfg, 'diff --name-only').out.split('\n').map((s) => s.trim()).filter(Boolean),
    usage: res.usage?.turn ? { input: res.usage.turn.input_tokens, output: res.usage.turn.output_tokens } : null,
  };
  saveJournal(cfg, j);
  log(cfg, 'migrate.done', { batch: batchId, exit: r.status, classification: j.migrated.classification, session: j.sessionId, changed: j.migrated.changedFiles, ...(r.status !== 0 ? { stderr: `${r.error ?? ''}${r.stderr ?? ''}`.slice(-600) } : {}) });
  return j.migrated;
}


// Run Tirion, streaming stderr so the session id is captured the moment it is printed.
function runTirion(cmd, args, cwd, onSession) {
  return new Promise((resolveRun) => {
    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      const m = /tirion: session (sess_[A-Za-z0-9]+)/.exec(stderr);
      if (m) onSession(m[1]);
    });
    child.on('error', (error) => resolveRun({ status: null, error, stderr }));
    child.on('close', (status) => resolveRun({ status, stderr }));
  });
}

// ---------- Verifier: code decides, never a model ----------
export function verify(cfg, batchId) {
  const j = readJournal(cfg, batchId);
  if (j.verified) { log(cfg, 'verify.skip', { batch: batchId }); return j.verified; }
  const batch = batchOf(cfg, batchId);
  const reasons = [];

  const changed = git(cfg, 'diff --name-only').out.split('\n').map((s) => s.trim()).filter(Boolean);
  if (!changed.length) reasons.push('Tirion changed nothing');
  for (const f of changed) if (!batch.files.includes(f)) reasons.push(`edited a file outside the batch: ${f}`);
  for (const f of git(cfg, 'diff --diff-filter=D --name-only').out.split('\n').filter(Boolean)) {
    if (isTest(f)) reasons.push(`deleted a test file: ${f}`);
  }
  for (const line of git(cfg, 'diff -U0').out.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++') && GUARD.test(line)) reasons.push(`diff guard: ${line.slice(1).trim().slice(0, 120)}`);
  }

  const tsc = sh(cfg.tscCmd, cfg.repo);
  const tscErrors = (tsc.all.match(/error TS\d+/g) ?? []).length;
  if (tscErrors > 0) reasons.push(`tsc: ${tscErrors} errors`);

  // the batch's deprecated uses must be gone
  const out = join(cfg.runDir, 'batches', `${batchId}.scout.json`);
  spawnSync(process.execPath, [join(HERE, 'scout-deprecations.mjs'), cfg.repo, cfg.tsconfig, cfg.pkg, out], { encoding: 'utf8' });
  const left = readJson(out, { hits: [] }).hits.filter((h) => batch.files.includes(h.file) && cfg.guide[h.symbol]).length;
  if (left > 0) reasons.push(`${left} deprecated uses still in the batch files`);

  let tests = null;
  const testFiles = changed.filter(isTest);
  if (cfg.testCmd && testFiles.length) {
    const t = sh(`${cfg.testCmd} ${testFiles.map((f) => `"${f}"`).join(' ')}`, cfg.repo);
    tests = { files: testFiles, exit: t.code };
    if (t.code !== 0) reasons.push(`tests failed: ${testFiles.join(', ')}`);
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
    // refused: put the files back exactly as they were
    git(cfg, `checkout -- ${files}`);
    j.landed = { status: 'refused', reasons: j.verified?.reasons ?? ['not verified'] };
  }
  saveJournal(cfg, j);
  log(cfg, j.landed.status === 'committed' ? 'land.committed' : 'land.refused', { batch: batchId, ...j.landed });
  return j.landed;
}

// ---------- Herald: the morning report, from journals only ----------
export function report(cfg) {
  const plan = scout(cfg);
  const js = plan.batches.map((b) => ({ b, j: readJournal(cfg, b.id) }));
  const committed = js.filter(({ j }) => j.landed?.status === 'committed');
  const refused = js.filter(({ j }) => j.landed?.status === 'refused');
  const usesFixed = committed.reduce((n, { b }) => n + b.hits.length, 0);
  const tokens = js.reduce((n, { j }) => n + (j.migrated?.usage?.input ?? 0) + (j.migrated?.usage?.output ?? 0), 0);
  const md = [
    `# Landing Crew morning report: ${cfg.night}`,
    '',
    `- Deprecated ${cfg.pkg} uses planned: ${plan.total} in ${plan.batches.length} batches`,
    `- Fixed and committed: ${usesFixed} uses in ${committed.length} batches`,
    `- Refused: ${refused.length} batches (rolled back, nothing committed)`,
    `- Tirion tokens: ${tokens}`,
    '',
    '## Refused, and why',
    ...(refused.length ? refused.map(({ b, j }) => `- ${b.id} (${b.files.join(', ')}): ${j.landed.reasons.join('; ')}`) : ['- none']),
    '',
    '## Committed',
    ...(committed.length ? committed.map(({ b, j }) => `- ${b.id} ${j.landed.sha.slice(0, 8)}: ${b.hits.length} uses in ${b.files.join(', ')} (Tirion session ${j.sessionId ?? 'unknown'})`) : ['- none']),
    '',
  ].join('\n');
  writeFileSync(join(cfg.runDir, 'morning-report.md'), md);
  log(cfg, 'report.written', { fixed: usesFixed, committed: committed.length, refused: refused.length });
  return { fixed: usesFixed, committed: committed.length, refused: refused.length };
}

// ---------- the Omega workflow ----------
export function nightWorkflow(cfg) {
  const plan = scout(cfg);
  const steps = [inputStep(), toolStep('scout', 'scout', { arguments: {} })];
  for (const { id } of plan.batches) {
    steps.push(
      toolStep(`migrate_${id}`, 'migrate', { arguments: { batchId: id }, retry: { maxAttempts: 3, backoffMs: 30_000 } }),
      toolStep(`verify_${id}`, 'verify', { arguments: { batchId: id } }),
      toolStep(`land_${id}`, 'land', { arguments: { batchId: id } }),
    );
  }
  steps.push(toolStep('report', 'report', { arguments: {} }), outputStep('final', { inputFrom: 'nodes.report.content' }));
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
  reg('migrate', 'Have Tirion migrate one batch.', { batchId: 'string' }, async ({ batchId }) => migrate(cfg, batchId), { idempotencyKeyArgument: 'batchId', ...long(cfg.tirionTimeout + 300) });
  reg('verify', 'Verify one batch with code.', { batchId: 'string' }, ({ batchId }) => verify(cfg, batchId), { idempotencyKeyArgument: 'batchId', ...long(3600) });
  reg('land', 'Commit or refuse one batch.', { batchId: 'string' }, ({ batchId }) => land(cfg, batchId), { idempotencyKeyArgument: 'batchId' });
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

export async function runNight(cfg) {
  mkdirSync(join(cfg.runDir, 'batches'), { recursive: true });
  const workflow = nightWorkflow(cfg);
  const runner = createRunner(cfg);
  const saved = readJson(join(cfg.runDir, 'checkpoint.json'), null);
  if (saved?.checkpoint.phase === 'finished') {
    log(cfg, 'night.already-finished');
    return { status: 'succeeded', output: readJson(join(cfg.runDir, 'checkpoint.json')).checkpoint.state?.output };
  }
  if (saved) {
    log(cfg, 'night.resumed', { skipping: saved.checkpoint.completedNodeIds, next: saved.checkpoint.nextNodeIds });
    return runner.resume(workflow, { input: saved.checkpoint.state.input }, { checkpoint: saved.checkpoint });
  }
  log(cfg, 'night.started', { repo: cfg.repo, head: git(cfg, 'rev-parse --short HEAD').out.trim() });
  return runner.run(workflow, { input: { night: cfg.night } });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cfg = parseArgs(process.argv.slice(2));
  mkdirSync(cfg.runDir, { recursive: true });
  const run = await runNight(cfg);
  log(cfg, 'night.finished', { status: run.status, output: run.output });
  process.exit(run.status === 'succeeded' ? 0 : 1);
}
