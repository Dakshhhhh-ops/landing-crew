// The crew's mailbox: every transfer of work is a delivery in one durable Omega mailbox session (runs/<night>/mailbox.json).
//
// A role only ever works on a delivery that is addressed to it: it claims it, acknowledges it as received, does the
// work, sends the answer to the next role, and acknowledges the delivery as handled. The deliveries of a batch form one
// chain and the id of an answer is the id of its question plus one, so a restarted night can tell what happened:
//   not claimed yet                -> claim it now
//   claimed or received, no answer -> the same role picks the same delivery up again
//   the answer is already there    -> the work was done; only the last acknowledgement was lost
// Usage: node crew/handoffs.mjs accept <run dir>   (you take over the night: acknowledges the handoff addressed to a human)
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileAgentMailboxStore } from '@future-agi/omega-core/agent-mailbox';
import paths from './paths.cjs';

// Only the Migrator and the Skeptic are models (Tirion runs them). The others are plain code, and the session says so.
const CREW = {
  scout: { kind: 'workflow_node', role: 'main', runs: 'code', capabilities: ['plans the batches'] },
  migrator: { kind: 'subagent', role: 'worker', runs: 'Tirion', capabilities: ['edits code', 'repairs what was sent back'] },
  verifier: { kind: 'workflow_node', role: 'reviewer', runs: 'code', capabilities: ['type check', 'lint', 'related tests', 'coverage', 'diff guard'] },
  lander: { kind: 'workflow_node', role: 'integrator', runs: 'code', capabilities: ['commits or rolls back'] },
  gate: { kind: 'workflow_node', role: 'reviewer', runs: 'code', capabilities: ['SonarQube quality gate'] },
  skeptic: { kind: 'subagent', role: 'reviewer', runs: 'Tirion, read-only', capabilities: ['proposes requests that could prove the change wrong'] },
  herald: { kind: 'workflow_node', role: 'observer', runs: 'code', capabilities: ['morning report'] },
  human: { kind: 'human', role: 'human', runs: 'a person', capabilities: ['reviews and merges'] },
};
const ref = (id) => ({ id, kind: CREW[id].kind, name: id });
const oneLine = (text, max = 160) => { const s = String(text).replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max)}...` : s; };
const handled = (d) => d.acknowledgement?.status === 'handled';

// OneDrive and virus scanners hold a file for a moment on Windows. Every call here is safe to repeat.
async function steady(call) {
  for (let tries = 1; ; tries += 1) {
    try { return await call(); } catch (error) {
      if (tries === 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error;
      await new Promise((r) => setTimeout(r, 200 * tries));
    }
  }
}

export class Mailbox {
  constructor(runDir, night, log = () => {}) {
    this.store = new FileAgentMailboxStore(join(runDir, 'mailbox.json'));
    this.night = night;
    this.sessionId = `landing-crew-${night}`;
    this.log = log;
  }

  async open(objective) {
    if (await this.store.getSession(this.sessionId)) return;
    const participants = Object.entries(CREW).map(([id, { role, runs, capabilities }]) => ({ endpoint: ref(id), role, capabilities, metadata: { runs } }));
    await steady(() => this.store.saveSession({ id: this.sessionId, objective, participants, policy: { requireAcknowledgement: true } }));
  }

  all(filter = {}) { return this.store.listDeliveries({ sessionId: this.sessionId, ...filter }); }

  chain(batch) { return this.all({ threadId: batch }); }

  static step(d) { return Number(d.id.slice(d.id.lastIndexOf('/') + 1)); }

  // before: the delivery this one answers. data: batch evidence for the next role (session, sha, reasons, issues).
  async send(from, to, batch, text, data = {}, before = undefined, step = before ? Mailbox.step(before) + 1 : 1) {
    const id = `${this.night}/${batch}/${step}`;
    const there = await this.store.getDelivery(id);
    if (there) return there;
    const { sha, session, issues = [], reasons = [] } = data;
    const evidenceRefs = [sha && `commit:${sha}`, session && `tirion:${session}`, ...issues.map((i) => `sonarqube:${i.key}`), ...reasons.map((r) => `check:${oneLine(r, 80)}`)].filter(Boolean);
    const summary = oneLine(text);
    const delivery = await steady(() => this.store.appendDelivery({
      id, sessionId: this.sessionId, threadId: batch, parentDeliveryId: before?.id, evidenceRefs,
      message: { from: ref(from), to: ref(to), intent: 'handoff', taskId: batch, content: { batch, ...data }, contentSummary: summary },
    }));
    this.log('handoff', { from, to, batch, text: summary, id, evidence: evidenceRefs });
    return delivery;
  }

  // The open delivery of this batch for one of these roles, claimed and received.
  async take(batch, roles) {
    const d = (await this.chain(batch)).find((x) => roles.includes(x.message.to.id) && !handled(x));
    if (!d) return undefined;
    const role = ref(d.message.to.id);
    if (d.status === 'queued') await steady(() => this.store.claimNextDelivery({ sessionId: this.sessionId, threadId: batch, toId: role.id }, role));
    else this.log('handoff.resumed', { role: role.id, batch, id: d.id });
    if (!d.acknowledgement) await steady(() => this.store.acknowledgeDelivery(d.id, { status: 'received', by: role }));
    return this.store.getDelivery(d.id);
  }

  async finish(d, summary) {
    await steady(() => this.store.acknowledgeDelivery(d.id, { status: 'handled', by: d.message.to, ...(summary && { summary }) }));
  }

  // Let these roles work until nothing in this batch is addressed to them. A role gets its delivery and returns the next one: { to, text, ...data }.
  async work(batch, roles) {
    for (let d; (d = await this.take(batch, Object.keys(roles)));) {
      const step = Mailbox.step(d) + 1;
      let answer = await this.store.getDelivery(`${this.night}/${batch}/${step}`);
      if (!answer) {
        const { to, text, ...data } = await roles[d.message.to.id](d.message.content, d);
        answer = await this.send(d.message.to.id, to, batch, text, data, d);
      }
      await this.finish(d, `answered by ${answer.id}`);
    }
  }

  async timeline() {
    return (await this.all()).map((d) => ({ at: d.createdAt, from: d.message.from.id, to: d.message.to.id, batch: d.message.taskId, text: d.message.contentSummary, handled: handled(d), attempts: d.attempts }));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, folder] = process.argv.slice(2);
  if (command !== 'accept' || !folder) { console.error('usage: node crew/handoffs.mjs accept <run dir>'); process.exit(2); }
  const runDir = paths.insideProject(folder);
  const [session] = await new FileAgentMailboxStore(join(runDir, 'mailbox.json')).listSessions();
  if (!session) { console.error('no mailbox in that folder'); process.exit(1); }
  const box = new Mailbox(runDir, session.id.replace(/^landing-crew-/, ''));
  for (let d; (d = await box.take('human', ['human']));) {
    await box.finish(d, 'accepted by a person');
    console.log(`accepted: ${d.message.contentSummary}`);
  }
}
