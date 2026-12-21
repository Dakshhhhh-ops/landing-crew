// One page that follows each batch of a night end to end: the work Scout found, every Tirion call, every Omega
// mailbox delivery, the commit and the SonarQube gate, with a sequence diagram per batch. Read-only: it never writes
// into the run folder.
// Usage: node crew/journey.mjs <run dir> [batch] [--out <file.md>] [--repo-url https://github.com/<owner>/<repo>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { Mailbox } from './handoffs.mjs';
import paths from './paths.cjs';

// ---------- text ----------
const plain = (v) => stripVTControlCharacters(typeof v === 'string' ? v : JSON.stringify(v) ?? '').replace(/[\p{Cc}\s]+/gu, ' ').trim();
// Anything a tool or a repo wrote goes in a code span; a pipe is escaped so it cannot split a table cell.
const code = (v, max = 160) => {
  const s = plain(v).replaceAll('`', "'");
  return `\`${((s.length > max ? `${s.slice(0, max)}...` : s) || '(empty)').replaceAll('|', '\\|')}\``;
};
const link = (label, url) => {
  if (!URL.canParse(url ?? '')) return label;
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) return label;
  u.username = u.password = '';
  return `[${label}](<${u.href}>)`;
};
const when = (ts) => (ts ? `${ts.slice(5, 19).replace('T', ' ')}` : '-');
const took = (from, to) => {
  if (!from || !to) return '-';
  const s = Math.round((Date.parse(to) - Date.parse(from)) / 1000);
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('ch') ? 'es' : 's'}`;

// Run folders hold tool output and test fixtures: keep e-mail addresses and anything key-shaped off the page.
const SECRET = /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|sq[pau]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|xox[abp]-[A-Za-z0-9-]{10,})\b/g;
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}/g; // lengths capped at what an address may have, so a long line stays fast
export function scrub(text) {
  let found = 0;
  const out = text.replace(SECRET, () => { found += 1; return '<redacted>'; }).replace(EMAIL, () => { found += 1; return '<email>'; });
  return { text: out, found };
}

// ---------- facts ----------
const isSonarRule = (s) => /^[a-z]+:S\d+$/.test(s ?? '');

function workItem(h, guide, sonarHost) {
  const at = code(`${h.file}:${h.line}`);
  if (h.behaviour) return `behaviour scenario ${code(h.id)} at ${code(h.behaviour.seerrSource ?? `${h.file}:${h.line}`)}: before the upgrade ${code(h.behaviour.old, 120)}, after it ${code(h.behaviour.new, 120)}`;
  if (isSonarRule(h.symbol)) {
    const key = sonarHost ? link(code(h.id), `${sonarHost.origin}/project/issues?id=${encodeURIComponent(sonarHost.project)}&open=${encodeURIComponent(h.id)}`) : code(h.id);
    return `SonarQube issue ${key}, rule ${code(h.symbol)} at ${at}: ${code(h.problem)}`;
  }
  if (/^TS\d+$/.test(h.symbol ?? '')) return `compile error ${code(h.symbol)} at ${at}: ${code(h.problem)}`;
  return `deprecated use ${code(h.symbol)} at ${at}: ${code(guide[h.symbol] ?? h.problem ?? 'no guide entry', 200)}`;
}

// Every Tirion process of a batch, from the night's log. A call still open when the night stopped or resumed was cut off.
export function tirionCalls(events, batchId) {
  const calls = [];
  let open;
  for (const e of events) {
    if (open && ['night.started', 'night.resumed'].includes(e.event)) { open.outcome = `cut off: the night stopped during this call (next start ${when(e.ts)} UTC)`; open = undefined; continue; }
    if (e.batch !== batchId) continue;
    if (e.event === 'migrate.started') {
      open = { start: e.ts, attempt: e.attempt, model: e.model, session: e.resume ?? null, resumed: Boolean(e.resume), what: e.resume ? 'resume' : 'new session' };
      calls.push(open);
    } else if (e.event === 'migrate.deferred' && !open) {
      calls.push({ start: e.ts, end: e.ts, what: 'no call', outcome: `deferred: ${(e.reasons ?? []).join('; ')}` });
    } else if (open && e.event === 'migrate.session') open.session = e.session;
    else if (e.event === 'tirion.interrupted') {
      const cut = calls.findLast((c) => c.outcome?.startsWith('cut off'));
      if (cut) cut.outcome += `; on resume Omega's SubagentSupervisor marked worker ${e.worker} interrupted`;
    }
    else if (open && ['migrate.done', 'repair.done', 'migrate.retryable'].includes(e.event)) {
      const outcome = e.event === 'migrate.done' ? `${e.classification ?? 'done'}, exit ${e.exit}` : `${e.outcome}, exit ${e.exit}`;
      Object.assign(open, { end: e.ts, outcome: e.event === 'migrate.retryable' ? `${outcome}, tried again` : outcome, session: open.session ?? e.session ?? null });
      if (e.event === 'repair.done') open.what = 'repair';
      open = undefined;
    }
  }
  if (open) open.outcome = 'no end recorded yet (running, or the log stops here)';
  return calls;
}

// Omega's durable tool journal: the last record of each step of this batch, in the order they started.
function stepRecords(steps, batchId) {
  const last = new Map();
  for (const r of steps) if (r.input?.nodeId?.endsWith(`_${batchId}`)) last.set(r.recordId, r);
  return [...last.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// The full text is further down the batch; a heading only names it.
const short = (v, max = 140) => { const s = plain(v); return s.length > max ? `${s.slice(0, max)}...` : s; };

function status(j, chain) {
  const { landed, sonar } = j;
  if (landed?.status === 'committed') {
    if (!sonar) return 'landed; the SonarQube gate has not finished';
    if (sonar.status === 'SKIPPED') return 'landed; NOT scanned by SonarQube';
    return sonar.status === 'OK' && !sonar.issues?.length ? 'landed; SonarQube gate passed' : `landed; SonarQube says ${short(sonar.reason)}`;
  }
  if (landed) return `${landed.status}: ${short((landed.reasons ?? []).join('; '))}${landed.retryAt ? ` (retry after ${landed.retryAt})` : ''}`;
  const last = chain.at(-1);
  return last ? `still open: the last handoff is ${last.message.from.id} -> ${last.message.to.id}, ${last.acknowledgement?.status ?? last.status}` : 'not started';
}

const P = { scout: 'S', migrator: 'M', verifier: 'V', lander: 'L', gate: 'G', herald: 'H' };
const mm = (v) => plain(v).replace(/[;#<>{}]/g, ' ').slice(0, 80);

function diagram(chain, calls, events, open) {
  const items = [
    ...chain.filter((d) => P[d.message.from.id] && P[d.message.to.id]).map((d) => ({ at: d.createdAt, line: `  ${P[d.message.from.id]}->>${P[d.message.to.id]}: ${mm(d.message.contentSummary)}` })),
    ...calls.filter((c) => c.what !== 'no call').map((c) => ({ at: c.end ?? c.start, line: `  Note over M: Tirion ${mm(c.session ?? 'no session id')} ${mm(c.model ?? '')}: ${mm(c.outcome ?? '')}` })),
    ...events.filter((e) => e.event === 'gate.done').map((e) => ({ at: e.ts, line: `  Note over G: SonarQube ${mm(e.status)}, ${e.issues ?? 0} issues` })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return [
    '```mermaid',
    'sequenceDiagram',
    '  participant S as Scout',
    '  participant M as Migrator/Tirion',
    '  participant V as Verifier',
    '  participant L as Lander',
    '  participant G as Gate/SonarQube',
    '  participant H as Herald',
    ...items.map((x) => x.line),
    ...(open ? ['  Note over S,H: still open'] : []),
    '```',
  ];
}

function batchPage(b, j, { plan, events, deliveries, steps, repoUrl, guide, sonarHost, firstHandoff }) {
  const chain = deliveries.filter((d) => d.threadId === b.id).sort((x, y) => x.sequence - y.sequence);
  const mine = events.filter((e) => e.batch === b.id);
  const calls = tirionCalls(events, b.id);
  const records = stepRecords(steps, b.id);
  const repo = repoUrl?.replace(/\/$/, '').replace(/\.git$/, '');
  const sha = (s) => (repo && /^[0-9a-f]{7,64}$/.test(s ?? '') ? link(code(s.slice(0, 8)), `${repo}/commit/${s}`) : code((s ?? '').slice(0, 8)));
  const open = !j.landed || (j.landed.status === 'committed' && !j.sonar);
  const out = [`## ${b.id}: ${status(j, chain)}`, ''];

  out.push(`### The work (${plural(b.hits.length, plan.unit ?? 'deprecated use')} in ${plural(b.files.length, 'file')})`, '');
  out.push(...b.hits.slice(0, 12).map((h) => `- ${workItem(h, guide, sonarHost)}`));
  if (b.hits.length > 12) out.push(`- and ${b.hits.length - 12} more of the same kind`);

  out.push('', '### Tirion calls', '');
  if (!calls.length) out.push('None recorded.');
  else {
    out.push('| # | started (UTC) | took | attempt | session | model | kind | outcome |', '|---|---|---|---|---|---|---|---|');
    calls.forEach((c, i) => out.push(`| ${i + 1} | ${when(c.start)} | ${took(c.start, c.end)} | ${c.attempt ?? '-'} | ${code(c.session ?? 'none')} | ${code(c.model ?? '-')} | ${c.what} | ${code(c.outcome ?? '-', 260)} |`));
  }
  if (j.usage) out.push('', `Tokens for this batch: ${(j.usage.input ?? 0).toLocaleString('en-US')} in, ${(j.usage.output ?? 0).toLocaleString('en-US')} out, ${j.usage.requests ?? '?'} model requests.`);

  out.push('', '### Omega mailbox deliveries', '');
  if (!chain.length) {
    out.push(firstHandoff && mine.at(-1) && mine.at(-1).ts < firstHandoff
      ? `None: this batch finished before the night moved its roles onto the Omega mailbox (first handoff at ${when(firstHandoff)} UTC, after a resume). Its steps are in the tool journal below.`
      : 'None recorded.');
  } else {
    out.push('| # | delivery | from -> to | says | sent | claimed | acknowledged |', '|---|---|---|---|---|---|---|');
    for (const d of chain) {
      const ack = d.acknowledgement ? `${d.acknowledgement.status} ${when(d.acknowledgement.at)}` : `not yet (${d.status})`;
      out.push(`| ${d.sequence} | ${code(d.id)} | ${d.message.from.id} -> ${d.message.to.id} | ${code(d.message.contentSummary)} | ${when(d.createdAt)} | ${when(d.claimedAt)} | ${ack} |`);
    }
  }

  out.push('', '### Commit', '');
  const commits = mine.filter((e) => e.event === 'land.committed');
  if (commits.length) out.push(...commits.map((e) => `- ${sha(e.sha)} at ${when(e.ts)} UTC, ${e.repair ? `repair for gate round ${e.repair}` : 'the batch'}`));
  else out.push(j.landed?.status === 'committed' ? `- ${sha(j.landed.sha)}` : `Nothing committed${j.landed ? `: ${j.landed.status}` : ' yet'}.`);
  for (const e of mine.filter((x) => x.event === 'gate.reverted')) out.push(`- reverted at ${when(e.ts)} UTC: ${code(e.reason)}`);

  out.push('', '### SonarQube gate', '');
  const history = j.gateHistory ?? [];
  history.forEach((g, i) => out.push(`- round ${i}: ${code(g.status)}, ${code(g.reason)}, ${plural(g.issues?.length ?? 0, 'issue')}${g.issues?.length ? `: ${g.issues.slice(0, 5).map((x) => code(`${x.rule} ${x.file}:${x.line}`)).join(', ')}` : ''}`));
  if (j.sonar) out.push(`- result: ${code(j.sonar.status)}, ${code(j.sonar.reason)}, rounds sent back to Tirion: ${j.sonar.rounds ?? 0}${j.sonar.dashboardUrl ? `, ${link('dashboard', j.sonar.dashboardUrl)}` : ''}`);
  else if (!history.length) out.push(j.landed?.status === 'committed' ? 'Not finished yet.' : 'Not reached: nothing was committed.');

  out.push('', '### Steps (Omega tool journal)', '');
  if (!records.length) out.push('None recorded.');
  else {
    out.push('| step | attempt | status | started (UTC) | took |', '|---|---|---|---|---|');
    for (const r of records) out.push(`| ${r.input.nodeId} | ${r.input.attempt ?? '-'} | ${r.status !== 'started' ? r.status : records.some((x) => x.createdAt > r.createdAt) ? 'started; no end in the journal: the night stopped here and a resume finished it' : 'started, no end recorded yet'} | ${when(r.createdAt)} | ${r.status === 'started' ? '-' : took(r.createdAt, r.updatedAt)} |`);
  }

  out.push('', '### Sequence', '', ...diagram(chain, calls, mine, open), '');
  return out;
}

export function renderJourney({ night, plan, journals, events = [], deliveries = [], steps = [], repoUrl, guide = {}, only }) {
  const byId = new Map(journals.map((j) => [j.id, j]));
  const dash = journals.map((j) => j.sonar?.dashboardUrl).find((u) => URL.canParse(u ?? ''));
  const sonarHost = dash ? { origin: new URL(dash).origin, project: new URL(dash).searchParams.get('id') } : null;
  const firstHandoff = events.find((e) => e.event === 'handoff')?.ts;
  const human = deliveries.find((d) => d.message.to.id === 'human');
  const batches = plan.batches.filter((b) => !only || b.id === only);
  if (!batches.length) throw new Error(`no batch ${only} in this night`);
  const out = [
    `# Journey of ${night}`,
    '',
    `${plural(plan.batches.length, 'batch')}, ${plural(plan.total, plan.unit ?? 'deprecated use')} (${plan.pkg} upgrade). Log from ${when(events[0]?.ts)} to ${when(events.at(-1)?.ts)} UTC.`,
    human ? `Herald's handoff to a person: ${code(human.message.contentSummary)} (${human.acknowledgement ? `${human.acknowledgement.status}` : 'not yet accepted'}).` : 'No handoff to a person yet: the night has not written its report.',
    '',
    'Scout, Verifier, Lander, Gate and Herald are plain code; only the Migrator is a model, run by Tirion under Omega\'s SubagentSupervisor. Every arrow below is a delivery in the durable Omega mailbox (`mailbox.json`); every step is a record in Omega\'s tool journal (`tool-journal.json`).',
    '',
  ];
  for (const b of batches) out.push(...batchPage(b, byId.get(b.id) ?? { id: b.id }, { plan, events, deliveries, steps, repoUrl, guide, sonarHost, firstHandoff }));
  return scrub(out.join('\n'));
}

// ---------- reading a run folder ----------
const json = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);
// a kill can leave a half-written line
const jsonLines = (path) => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);

export async function loadRun(dir, repoUrl) {
  const night = basename(dir);
  const plan = json(join(dir, 'plan.json'), null);
  if (!plan) throw new Error(`no plan.json in ${dir}`);
  const events = jsonLines(join(dir, 'log.jsonl'));
  // The run does not store --repo-url; the morning report's commit links and the PR the gate opened do.
  const report = existsSync(join(dir, 'morning-report.md')) ? readFileSync(join(dir, 'morning-report.md'), 'utf8') : '';
  const prRepo = events.find((e) => e.event === 'gate.pull-request')?.repo;
  return {
    night,
    plan,
    journals: plan.batches.map((b) => json(join(dir, 'batches', `${b.id}.json`), { id: b.id })),
    events,
    deliveries: existsSync(join(dir, 'mailbox.json')) ? await new Mailbox(dir, night).all() : [],
    steps: jsonLines(join(dir, 'tool-journal.json')),
    repoUrl: repoUrl ?? /(https:\/\/github\.com\/[\w.-]+\/[\w.-]+)\/commit\//.exec(report)?.[1] ?? (prRepo && `https://github.com/${prRepo}`),
    guide: json(fileURLToPath(new URL(`migrations/${plan.pkg}.json`, import.meta.url)), {}).replacements ?? {},
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const outFile = flag('--out');
  const repoUrl = flag('--repo-url');
  const [folder, only] = args;
  if (!folder) { console.error('usage: node crew/journey.mjs <run dir> [batch] [--out <file.md>] [--repo-url <url>]'); process.exit(2); }
  const { text, found } = renderJourney({ ...await loadRun(paths.insideProject(folder), repoUrl), only });
  if (found) console.error(`left out ${found} e-mail address${found === 1 ? '' : 'es'} or key-shaped strings`);
  if (outFile) { writeFileSync(paths.insideProject(outFile), `${text}\n`); console.error(`wrote ${outFile}`); } else console.log(text);
}
