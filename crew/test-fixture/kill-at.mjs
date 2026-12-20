// Loaded with --import by the plug tests: kills the whole crew at chosen moments of Omega's mailbox, each once.
// KILL_AT: JSON list of "<before|after>-<claim|answer> <role> <batch>". KILL_LOG: file with the kills that happened.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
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
for (const [method, name, who] of [
  ['claimNextDelivery', 'claim', (filter) => `${filter.toId} ${filter.threadId}`],
  ['appendDelivery', 'answer', ({ message }) => `${message.from.id} ${message.taskId}`],
]) {
  const real = box[method];
  box[method] = async function killable(...args) {
    await dieAt(`before-${name} ${who(args[0])}`);
    const result = await real.apply(this, args);
    await dieAt(`after-${name} ${who(args[0])}`);
    return result;
  };
}
