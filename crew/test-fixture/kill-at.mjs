// Loaded with --import by the plug tests: kills the whole crew at chosen moments of Omega's mailbox and receipt store, each once.
// KILL_AT: JSON list of "<before|after>-<claim|answer> <role> <batch>" or "<before|after>-receipt <receipt id>". KILL_LOG: file with the kills that happened.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { FileOmegaProofReceiptStore } from '@future-agi/omega-core';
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
]) {
  const real = store[method];
  store[method] = async function killable(...args) {
    await dieAt(`before-${name} ${who(args[0])}`);
    const result = await real.apply(this, args);
    await dieAt(`after-${name} ${who(args[0])}`);
    return result;
  };
}
