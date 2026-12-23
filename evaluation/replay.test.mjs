import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileOmegaDurableTaskJournalStore, FileSubagentSessionStore, toOpenTelemetryGenAIExport, traceEvent } from '@future-agi/omega-core';
import { replayNight } from './replay.mjs';

// A night of one batch, written the way the crew writes it: Omega's tool journal, the checkpoint it reported from,
// and optionally its Tirion worker sessions and trace. `cut` names a step that began and never finished.
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const STEPS = ['migrate_b01', 'verify_b01', 'land_b01', 'gate_b01'];
const result = (node) => ({ landed: node === 'land_b01' ? { status: 'committed', sha: 'abc' } : null, handoffs: STEPS.indexOf(node) + 1 });

async function night({ cut, reported = STEPS, resumed = false } = {}) {
  const runDir = join(mkdtempSync(join(tmpdir(), 'landing-crew-replay-')), 'night0');
  dirs.push(runDir);
  mkdirSync(runDir, { recursive: true });
  writeFileSync(join(runDir, 'plan.json'), JSON.stringify({ batches: [{ id: 'b01' }] }));
  const journal = new FileOmegaDurableTaskJournalStore(join(runDir, 'tool-journal.json'));
  for (const node of STEPS.slice(0, cut && !resumed ? STEPS.indexOf(cut) + 1 : STEPS.length)) {
    const record = { taskId: 'landing-crew-night0', epochId: 'runtime', stepId: `tool-node-${node}`, idempotencyKey: `key-${node}`, stepKind: 'activity', input: { nodeId: node }, metadata: { workflowNodeId: node } };
    await journal.save({ ...record, status: 'started' });
    if (node !== cut) await journal.save({ ...record, status: 'succeeded', result: result(node) });
  }
  const nodes = Object.fromEntries(reported.map((node) => [node, { ok: true, content: result(node) }]));
  writeFileSync(join(runDir, 'checkpoint.json'), JSON.stringify({ checkpoint: { completedNodeIds: reported, state: { nodes } } }));
  return runDir;
}

test('a night whose records match what it reported reads as whole', async () => {
  const { lines, differs } = await replayNight(await night());
  assert.equal(differs, false);
  assert.match(lines[0], /^b01 +agrees +4 steps as reported, landed: committed; workers not recorded$/);
  assert.equal(lines.at(-1), 'total: 1 batch, 1 agrees, 0 differ');
});

test('public replay ignores private sessions but still catches a changed checkpoint', async () => {
  const dir = await night();
  writeFileSync(join(dir, 'tirion-workers.json'), 'unreadable worker data');
  const result = await replayNight(dir, { journalOnly: true });
  assert.match(result.lines[0], /worker sessions excluded/);
  assert.match(result.lines[1], /4 steps as reported/);
  assert.equal(result.differs, false);
  const file = join(dir, 'checkpoint.json');
  writeFileSync(file, readFileSync(file, 'utf8').replace('"sha":"abc"', '"sha":"def"'));
  assert.equal((await replayNight(dir, { journalOnly: true })).differs, true);
});

test('public replay cannot pass without a journal and checkpoint', async () => {
  const dir = await night();
  rmSync(join(dir, 'checkpoint.json'));
  await assert.rejects(replayNight(dir, { journalOnly: true }), /Missing checkpoint/);
  rmSync(join(dir, 'tool-journal.json'));
  await assert.rejects(replayNight(dir, { journalOnly: true }), /No recorded journal steps/);
});

test('a step cut off mid-way reads as interrupted, never as done', async () => {
  const quiet = await replayNight(await night({ cut: 'verify_b01', reported: ['migrate_b01'] }));
  assert.equal(quiet.differs, false, 'the night itself did not claim the step');
  assert.match(quiet.lines[0], /verify began and never finished/);

  const claimed = await replayNight(await night({ cut: 'verify_b01' }));
  assert.equal(claimed.differs, true);
  assert.match(claimed.lines[0], /^b01 +DIFFERS +verify began and never finished, the night says done; land: no journal record, the night says done; gate: no journal record, the night says done/);
});

// The night was killed in migrate_b01 and resumed: Omega's journal keeps only `started` for it, the checkpoint says done.
async function killedNight({ proof }) {
  const runDir = await night({ cut: 'migrate_b01', resumed: true });
  mkdirSync(join(runDir, 'batches'));
  writeFileSync(join(runDir, 'batches', 'b01.json'), JSON.stringify({ id: 'b01', migrated: { changedFiles: ['src/app.ts'] } }));
  const log = [
    { event: 'migrate.started', batch: 'b01' },
    { event: 'night.resumed', next: ['migrate_b01'] },
    ...(proof ? [{ event: 'migrate.done', batch: 'b01', exit: 0 }] : []),
  ];
  writeFileSync(join(runDir, 'log.jsonl'), log.map((l) => `${JSON.stringify(l)}\n`).join(''));
  return runDir;
}

test('a step cut off by a kill and proven finished after the restart agrees', async () => {
  const { lines, differs } = await replayNight(await killedNight({ proof: true }));
  assert.equal(differs, false);
  assert.match(lines[0], /^b01 +agrees +3 steps as reported, migrate cut off by a kill, finished after the restart, /);
});

test('a step cut off by a kill without that proof still differs', async () => {
  const { lines, differs } = await replayNight(await killedNight({ proof: false }));
  assert.equal(differs, true);
  assert.match(lines[0], /^b01 +DIFFERS +migrate began and never finished, the night says done/);
});

test('a journal changed after the night is reported as different', async () => {
  const runDir = await night();
  const file = join(runDir, 'tool-journal.json');
  writeFileSync(file, readFileSync(file, 'utf8').replace('"sha":"abc"', '"sha":"def"'));
  const { lines, differs } = await replayNight(runDir);
  assert.equal(differs, true);
  assert.match(lines[0], /^b01 +DIFFERS +land: the journal's result is not the one the night reported;/);
});

test('the first and the last worker session of a batch are compared in plain words', async () => {
  const runDir = await night();
  const store = new FileSubagentSessionStore(join(runDir, 'tirion-workers.json'));
  const session = (n, status, exitCode) => {
    const at = `2026-01-01T00:0${n}:00.000Z`;
    const run = {
      id: `run${n}`, profileId: 'tirion', profileName: 'Tirion', runtime: 'custom', status, command: 'tirion', args: [], cwd: '.', startedAt: at, endedAt: at,
      durationMs: 1000, exitCode, stdout: '', stderr: '', timedOut: false, cancelled: status === 'cancelled', timeoutMs: 60_000, summary: status,
      evidence: { commandLine: ['tirion'], sandboxMode: 'none', taskPreview: 'b01', stdoutPreview: '', stderrPreview: '', stdoutBytes: 0, stderrBytes: 0 },
    };
    return {
      id: `session${n}`, task: 'b01: start', profileId: 'tirion', profileName: 'Tirion', runtime: 'custom', status, createdAt: at, updatedAt: at,
      startedAt: at, endedAt: at, budget: { maxDurationMs: 60_000 }, result: run, metadata: { batch: 'b01' },
    };
  };
  await store.save(session(1, 'cancelled', 130));
  await store.save(session(2, 'succeeded', 0));
  const { lines } = await replayNight(runDir);
  assert.match(lines[0], /workers: 2 sessions, cancelled \(exit 130\) at first, succeeded \(exit 0\) at last, files not recorded$/);
});

test('the spans written are as many as the trace has mappable events', async () => {
  const runDir = await night();
  const events = [
    traceEvent('t1', 'r1', 'workflow.started', { workflowId: 'landing-crew-night0' }),
    traceEvent('t1', 'r1', 'tool.started', { toolName: 'migrate', toolCallId: 'c1' }),
    traceEvent('t1', 'r1', 'tool.finished', { toolName: 'migrate', toolCallId: 'c1', ok: true }),
    traceEvent('t1', 'r1', 'workflow.finished', { workflowId: 'landing-crew-night0', status: 'succeeded' }),
  ];
  writeFileSync(join(runDir, 'trace.json'), JSON.stringify(events));
  const out = join(runDir, 'spans.json');
  const { lines } = await replayNight(runDir, { spans: out });
  const spans = JSON.parse(readFileSync(out, 'utf8'));
  const mappable = toOpenTelemetryGenAIExport(events).spans.length;
  assert.ok(mappable > 0);
  assert.equal(spans.length, mappable);
  assert.equal(lines.at(-1), `spans: ${mappable} written to ${out}`);
});
