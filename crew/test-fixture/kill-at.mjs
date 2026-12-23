// Loaded with --import by the plug tests: kills the whole crew at chosen moments of Omega's mailbox and receipt store, each once.
// KILL_AT: JSON list of "<before|after>-<claim|answer> <role> <batch>", "<before|after>-receipt <receipt id>", "<before|after>-anchor <audit entries>"
// or "<before|after>-journal <status> <task> <step>" (a durable-task journal save), "<before|after>-lesson <night>/<batch>" (crew/memory.mjs),
// "after-health <calls>" (crew/model-health.mjs, the calls of every model together). KILL_LOG: file with the kills that happened.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { FileMemoryStore, FileOmegaAuditLogStore, FileOmegaDurableTaskJournalStore, FileOmegaProofReceiptStore, FileToolHealthStore } from '@future-agi/omega-core';
import { FileAgentMailboxStore } from '@future-agi/omega-core/agent-mailbox';

const plan = JSON.parse(process.env.KILL_AT);
const log = process.env.KILL_LOG;
const dieAt = async (moment) => {
  const happened = existsSync(log) ? readFileSync(log, 'utf8').split('\n') : [];
  if (!plan.includes(moment) || happened.includes(moment)) return;
  appendFileSync(log, `${moment}\n`);
  process.kill(process.pid, 'SIGKILL');
  await new Promise(() => {});
};
const box = FileAgentMailboxStore.prototype;
for (const [store, method, name, who] of [
  [box, 'claimNextDelivery', 'claim', (filter) => `${filter.toId} ${filter.threadId}`],
  [box, 'appendDelivery', 'answer', ({ message }) => `${message.from.id} ${message.taskId}`],
  [FileOmegaProofReceiptStore.prototype, 'save', 'receipt', ({ id }) => id],
  // inside an audit write: the ledger is in place, its lock held, its height anchor not yet written
  [FileOmegaAuditLogStore.prototype, 'commitHeight', 'anchor', (entries) => String(entries.length)],
  [FileOmegaDurableTaskJournalStore.prototype, 'save', 'journal', ({ status, taskId, stepId }) => `${status} ${taskId} ${stepId}`],
  [FileMemoryStore.prototype, 'put', 'lesson', ({ metadata }) => metadata.key],
]) {
  const real = store[method];
  store[method] = async function killable(...args) {
    await dieAt(`before-${name} ${who(args[0])}`);
    const result = await real.apply(this, args);
    await dieAt(`after-${name} ${who(args[0])}`);
    return result;
  };
}
// The health store saves synchronously: the kill comes right after the file is written.
const saveHealth = FileToolHealthStore.prototype.save;
FileToolHealthStore.prototype.save = function killable(records) {
  saveHealth.call(this, records);
  void dieAt(`after-health ${records.reduce((n, r) => n + r.calls, 0)}`);
};
