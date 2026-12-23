// Checks afterwards, from a night's records alone, that the night was whole. Nothing is run and nothing is sent.
// One proof comes from our own records, not from Omega's: a step a kill cut off keeps only its `started` record in
// Omega's journal even after the restarted night finishes it, so such a step agrees only when our batch journal and
// log.jsonl show it finished after a `night.resumed` that picked it up again.
// Omega rebuilds the night's receipt from its tool journal, and each batch's steps are compared with what the night
// reported in checkpoint.json. A batch's first and last Tirion worker session are replayed and compared.
// With --spans <file>, the night's trace is written there as standard OpenTelemetry spans.
// --journal-only compares public steps and checkpoints without opening the private worker store.
// Usage: npm run replay -- runs/<night> [--journal-only] [--spans <file>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import {
  FileOmegaDurableTaskJournalStore,
  FileSubagentSessionStore,
  compareSubagentSessionReplays,
  createSubagentSessionReplay,
  replayOmegaDurableTaskEpoch,
  toOtelSpans,
} from '@future-agi/omega-core';

// replays carry this instead of the clock, so the same records always read the same
const AT = '1970-01-01T00:00:00.000Z';
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Every step of the journal as Omega replays it, by workflow node; a node journaled again (a later run) keeps its last record.
async function journalSteps(runDir) {
  const file = join(runDir, 'tool-journal.json');
  if (!existsSync(file)) return null;
  const journal = new FileOmegaDurableTaskJournalStore(file);
  const epochs = new Map((await journal.list()).map((r) => [`${r.taskId}/${r.epochId}`, r]));
  const steps = new Map();
  for (const { taskId, epochId } of epochs.values()) {
    const receipt = await replayOmegaDurableTaskEpoch({ taskId, epochId, journal, at: AT });
    for (const step of receipt.steps) steps.set(step.metadata?.workflowNodeId ?? step.stepId, step);
  }
  return steps;
}

// What the night said about its steps: the checkpoint it resumed from and reported from.
function reportedSteps(runDir) {
  const { checkpoint } = readJson(join(runDir, 'checkpoint.json'), { checkpoint: {} });
  const done = new Set(checkpoint.completedNodeIds ?? []);
  const nodes = checkpoint.state?.nodes ?? {};
  return { nodes, isDone: (node) => done.has(node) && nodes[node]?.ok !== false };
}

// What each step leaves in our batch journal, and the log events that end it.
const FINISHED = {
  migrate: ['migrated', ['migrate.done']],
  verify: ['verified', ['verify.pass', 'verify.fail']],
  land: ['landed', ['land.committed', 'land.refused', 'land.deferred']],
  gate: ['sonar', ['gate.done']],
};

// Our own records: the batch journals and the night's log.
function ourRecords(runDir) {
  const file = join(runDir, 'log.jsonl');
  const log = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  return { log, batch: (id) => readJson(join(runDir, 'batches', `${id}.json`), {}) };
}

// A step a kill cut off, finished after the restart: a `night.resumed` picked the step up again, a later log line ends it,
// and the batch journal holds what it writes.
function finishedAfterRestart(records, id, name) {
  const [field, ends] = FINISHED[name] ?? [];
  if (!field || records.batch(id)[field] === undefined) return false;
  const resumed = records.log.findIndex((e) => e.event === 'night.resumed' && e.next?.includes(`${name}_${id}`));
  return resumed >= 0 && records.log.slice(resumed + 1).some((e) => e.batch === id && ends.includes(e.event));
}

function failedCheck(name, step, done, proven) {
  const interrupted = step.error?.includes('(interrupted)');
  if (interrupted && done && proven()) return { note: `${name} cut off by a kill, finished after the restart` };
  const what = interrupted ? `${name} began and never finished` : `${name} failed: ${step.error}`;
  return done ? { differs: `${what}, the night says done` } : { note: what };
}

// One step: a problem when the journal and the report disagree, a note when they agree on something unfinished.
function stepCheck(name, step, reported, done, proven) {
  if (!step) return done ? { differs: `${name}: no journal record, the night says done` } : { note: `${name}: not reached` };
  if (step.status === 'failed') return failedCheck(name, step, done, proven);
  if (!done) return { differs: `${name} finished in the journal, the night does not say so` };
  if (!isDeepStrictEqual(step.result, reported?.content)) return { differs: `${name}: the journal's result is not the one the night reported` };
  return {};
}

// newer nights put the batch's state in every step's result, older ones only the land step's own status
const landedOf = (node, content) => content?.landed?.status ?? (node.startsWith('land_') ? content?.status : undefined);

function stepsLine(id, steps, report, records) {
  const suffix = `_${id}`;
  const nodes = [...new Set([...steps.keys(), ...Object.keys(report.nodes)])].filter((n) => n.endsWith(suffix));
  if (!nodes.length) return { differs: false, text: 'not reached' };
  const checks = nodes.map((n) => {
    const name = n.slice(0, -suffix.length);
    return stepCheck(name, steps.get(n), report.nodes[n], report.isDone(n), () => finishedAfterRestart(records, id, name));
  });
  const problems = checks.filter((c) => c.differs).map((c) => c.differs);
  const notes = checks.filter((c) => c.note).map((c) => c.note);
  const landed = nodes.map((n) => landedOf(n, report.nodes[n]?.content)).filter(Boolean).at(-1);
  const said = [`${plural(checks.length - problems.length - notes.length, 'step')} as reported`, ...notes, `landed: ${landed ?? 'not recorded'}`];
  return { differs: problems.length > 0, text: problems.length ? problems.join('; ') : said.join(', ') };
}

const exitOf = (s) => (s.result ? `exit ${s.result.exitCode}` : 'exit not recorded');

// A batch's Tirion sessions: Omega replays the first and the last and says what changed between them.
function workersLine(sessions, id) {
  const mine = (sessions ?? []).filter((s) => s.metadata?.batch === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (!mine.length) return 'workers not recorded';
  if (mine.length === 1) return `workers: 1 session, ${mine[0].status} (${exitOf(mine[0])}), files not recorded`;
  const first = mine[0];
  const last = mine.at(-1);
  const replay = (s) => createSubagentSessionReplay(s, { generatedAt: AT });
  const { baseline, candidate } = compareSubagentSessionReplays(replay(first), replay(last), { generatedAt: AT });
  // a session record names no files, so none are claimed
  return `workers: ${mine.length} sessions, ${baseline.status} (${exitOf(first)}) at first, ${candidate.status} (${exitOf(last)}) at last, files not recorded`;
}

async function workerSessions(runDir) {
  const file = join(runDir, 'tirion-workers.json');
  return existsSync(file) ? new FileSubagentSessionStore(file).list() : null;
}

function writeSpans(runDir, out) {
  const trace = join(runDir, 'trace.json');
  if (!existsSync(trace)) return 'spans: no trace recorded, nothing written';
  const spans = toOtelSpans(readJson(trace, []));
  writeFileSync(out, JSON.stringify(spans, null, 2));
  return `spans: ${spans.length} written to ${out}`;
}

async function readJournal(runDir) {
  // Omega refuses a journal whose records no longer match their fingerprints
  try { return { steps: await journalSteps(runDir) }; } catch (error) { return { error: `the journal cannot be read: ${error.message}` }; }
}

/** One line per batch and a total; `differs` when a record disagrees with what the night reported. */
export async function replayNight(runDir, { spans, journalOnly = false } = {}) {
  const plan = readJson(join(runDir, 'plan.json'), null);
  if (!plan) throw new Error(`no plan.json in ${runDir}: not a night's run folder`);
  const journal = await readJournal(runDir);
  if (journalOnly && !journal.error && !journal.steps?.size) throw new Error('No recorded journal steps to replay');
  if (journalOnly && !existsSync(join(runDir, 'checkpoint.json'))) throw new Error('Missing checkpoint.json');
  const report = reportedSteps(runDir);
  const records = ourRecords(runDir);
  const sessions = journalOnly ? null : await workerSessions(runDir);
  const batches = plan.batches.map(({ id }) => {
    if (journal.error) return { id, differs: true, text: journal.error };
    if (!journal.steps) return { id, differs: false, text: 'journal not recorded' };
    return { id, ...stepsLine(id, journal.steps, report, records) };
  });
  const lines = batches.map((b) => {
    const workers = journalOnly ? '' : `; ${workersLine(sessions, b.id)}`;
    return `${b.id.padEnd(4)} ${b.differs ? 'DIFFERS' : 'agrees '} ${b.text}${workers}`;
  });
  if (journalOnly) lines.unshift('Public journal vs checkpoint. Private Tirion worker sessions excluded.');
  const differ = batches.filter((b) => b.differs).length;
  lines.push(`total: ${plural(batches.length, 'batch', 'batches')}, ${plural(batches.length - differ, 'agrees', 'agree')}, ${differ} differ`);
  if (spans) lines.push(writeSpans(runDir, resolve(spans)));
  return { lines, differs: differ > 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [runDir, ...rest] = process.argv.slice(2);
  if (!runDir) throw new Error('usage: node evaluation/replay.mjs runs/<night> [--journal-only] [--spans <file>]');
  const at = rest.indexOf('--spans');
  const { lines, differs } = await replayNight(resolve(runDir), { spans: at < 0 ? undefined : rest[at + 1], journalOnly: rest.includes('--journal-only') });
  for (const line of lines) console.log(line);
  if (differs) process.exitCode = 1;
}
