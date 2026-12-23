// The morning report: pure rendering from one night's plan, journals and events.
// Usage: node crew/report.mjs <runDir> [reproduce folder]   (writes <runDir>/morning-report.md and morning-comic.svg;
// decisions link to the files crew/reproduce.mjs wrote, by default in <runDir>/reproduce)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';
import { nightCost } from './costs.mjs';
import { ledgerEntries } from './providers.mjs';
import { Mailbox } from './handoffs.mjs';
import { impactOfRepo } from './impact.mjs';
import { isDeepStrictEqual } from 'node:util';
import { NM, GAP_MS, plain, code, link, count, ids, fold, utc, duration } from './report-text.mjs';
import { timeline } from './report-timeline.mjs';
import { notLandedParts, opening, doFirst, singleBatchLines } from './report-first.mjs';
import { TIME_UP } from './stop-time.mjs';

// ---------- text ----------
// Whether the Tirion session of each SonarQube repair read the rules and issues itself, through SonarQube's MCP server.
const mcpWords = ({ calls = [], reason } = {}) => (calls.length
  ? `Tirion read the rule and issue through SonarQube's MCP server: ${calls.map((c) => `${plain(c.tool)} x${c.count}`).join(', ')}`
  : `did not use SonarQube's MCP server${reason ? ` (${code(reason)})` : ''}`);
const repairWords = (repairs = []) => repairs.map((r) => `; repair ${r.round ?? NM}: ${mcpWords(r.sonarMcp)}`).join('');

// ---------- facts ----------
// Why Tirion itself failed, from its last exit. The journal only knows that nothing changed.
function tirionFailure(id, j, events) {
  const e = events.findLast((x) => x.batch === id && (x.event === 'migrate.started' || 'exit' in x));
  const exit = e ? e.exit : j.migrated?.exit;
  if (exit === undefined || exit === 0) return null;
  const err = plain(e?.stderr ?? '');
  if (/quota|rate.?limit|RESOURCE_EXHAUSTED|\b429\b/i.test(err)) {
    const model = /model: ([\w.:/-]+)/.exec(err)?.[1];
    const limit = /limit: (\d+)/.exec(err)?.[1];
    const what = `${/per day|daily/i.test(err) ? 'daily quota' : 'rate limit'} ran out`;
    return { quota: true, short: `the model's ${what}`, text: `the model's ${what}${model ? ` (${code(model)}${limit ? `, limit ${limit} requests` : ''})` : ''}` };
  }
  if (/overflowed its stack/.test(err) || exit === 0xc00000fd) return { short: 'Tirion crashed', text: 'Tirion crashed with a stack overflow' };
  if (exit === 143) return { short: 'Tirion was stopped', text: 'Tirion was stopped or hit its time limit (exit 143)' };
  if (exit === 75) return { short: 'the model connection dropped', text: 'Tirion lost its connection to the model (exit 75)' };
  const how = exit === null ? 'Tirion did not exit normally' : `Tirion failed with exit ${exit}`;
  return { short: how, text: `${how}${err ? `: ${code(err.slice(-160))}` : ', no error text recorded'}` };
}

const PLAIN = [
  [/^Tirion changed nothing$/, () => 'Tirion finished but changed nothing'],
  [/^(\d+) deprecated uses still in the batch files$/, (m) => `${count(+m[1], 'deprecated use')} still in its files`],
  [/^tsc: (\d+) errors$/, (m) => `the code had ${count(+m[1], 'TypeScript error')}`],
  [/^diff guard: (.*)$/s, (m) => `it added a banned shortcut: ${code(m[1])}`],
];
const inWords = (reason) => {
  for (const [re, say] of PLAIN) { const m = re.exec(reason); if (m) return say(m); }
  return code(reason);
};
function why(b) {
  let reasons = b.j.landed?.reasons ?? b.j.verified?.reasons ?? [];
  // If Tirion failed before editing, "changed nothing" and "uses left" are only its consequences.
  if (b.failure && reasons.includes('Tirion changed nothing')) reasons = reasons.filter((r) => !PLAIN[0][0].test(r) && !PLAIN[1][0].test(r));
  return [b.failure?.text, ...reasons.map(inWords)].filter(Boolean).join('; ') || 'no reason recorded';
}

export function stateOf(j) {
  if (['committed', 'refused', 'deferred'].includes(j.landed?.status)) return j.landed.status;
  return j.attempts > 0 || j.migrated ? 'unfinished' : 'not started';
}

function nightTime(events) {
  const t = { activeMs: 0, gapMs: 0, gaps: 0, resumes: 0, kills: 0, finished: null };
  let prev; let life; let idle = false;
  for (const e of events) {
    const at = Date.parse(e.ts);
    if (Number.isNaN(at)) continue;
    t.start ??= at;
    const restarted = /^night\.(started|resumed|already-finished)$/.test(e.event) && life;
    if (prev !== undefined) {
      const ms = Math.max(0, at - prev);
      if (restarted || idle || ms > GAP_MS) { t.gapMs += ms; t.gaps += 1; } else t.activeMs += ms;
    }
    if (restarted && e.event !== 'night.already-finished') {
      t.resumes += 1;
      if (life !== 'night.finished') t.kills += 1;
    }
    if (String(e.event).startsWith('night.')) { life = e.event; t.finished = e.event === 'night.finished' ? e.status ?? 'status not recorded' : null; }
    prev = at;
    idle = ['network.down', 'night.waiting', 'migrate.waiting'].includes(e.event); // waiting for the internet or a quota is not work
  }
  t.end = prev;
  return t;
}

export const behaviourState = (s) => {
  if (s.old === undefined || s.new === undefined) return 'incomplete';
  if (isDeepStrictEqual(s.old, s.new)) return 'same';
  return s.patched !== undefined && isDeepStrictEqual(s.old, s.patched) ? 'fixed' : 'open';
};

// The Skeptic (--skeptic). It only shows what it tried: an attempt that answered the same proves nothing about the rest.
const asked = (requests) => requests.map((q) => `${q.method} ${q.url} (user ${q.user})`).join(', then ');
function skepticParts(s) {
  const none = { lines: [], blockers: [], decisions: [], notProven: [] };
  if (!s) return none;
  if (s.status === 'skipped') return { ...none, lines: [`Skipped: ${plain(s.reason ?? 'no reason recorded')}.`] };
  if (s.status !== 'done') {
    const reason = code(s.reason ?? 'no reason recorded', 300);
    return { ...none, lines: [`Not run: ${reason}.`], notProven: [`- The Skeptic did not run: ${reason}`] };
  }
  const found = s.counterexamples ?? [];
  return {
    lines: [
      `${count(s.tried ?? 0, 'attempt')} by ${code(s.model ?? 'model not recorded')}, ${s.refusedBefore ?? NM} refused by the app before the change too, ${found.length} answered differently. Requests it did not try are not covered.`,
      ...found.map((c) => `- ${code(c.id)} ${code(asked(c.requests), 300)}: ${code(c.why)}<br>before ${code(c.before)}, after ${code(c.after)}`),
    ],
    blockers: found.length ? [`${count(found.length, 'Skeptic difference')} unexplained`] : [],
    decisions: found.map((c) => `Skeptic ${code(c.id)}: ${code(asked(c.requests), 300)} answered ${code(c.before)} before and ${code(c.after)} after. Is that intended?`),
    notProven: [],
  };
}

// Routes a changed file reaches, on the import path crew/impact.mjs found for each route, that no scenario checks.
// hops: imports between the route's file and the changed file.
function uncheckedReach(reached, landed) {
  const changed = landed.flatMap((b) => b.files.map((file) => ({ batch: b.id, file })));
  return reached.filter((r) => r.checkedBy.length === 0)
    .flatMap((route) => changed.map((c) => ({ ...c, route, hops: route.reach.chain.indexOf(c.file) })))
    .filter((u) => u.hops >= 0).toSorted((a, b) => a.hops - b.hops);
}

const routeName = (r) => `${r.method.toUpperCase()} ${r.path}`;
const firstOfEach = (list, key) => [...Map.groupBy(list, key).values()].map((group) => ({ ...group[0], others: group.length - 1 }));

// impact: the checkRoutes result for this night's repo, or { error } when it could not be made; no section without it
// note: said instead when the map was not made again for this report
function notChecked(impact, landed, note) {
  if (note) return { lines: [note], decisions: [] };
  if (!impact) return { lines: [], decisions: [] };
  if (impact.error) return { lines: [`The impact map could not be made for this repository: ${code(impact.error)}.`], decisions: [] };
  const pairs = uncheckedReach(impact.reached, landed);
  const routes = firstOfEach(pairs, (u) => u.route);
  const where = (u) => (u.hops ? `${count(u.hops, 'import')} from` : 'in');
  const lines = routes.slice(0, 10).map((u) => `- ${code(routeName(u.route))} ${code(`${u.route.file}:${u.route.line}`)}, ${where(u)} ${code(u.file)} (${u.batch})`);
  if (routes.length > 10) lines.push(`- and ${routes.length - 10} more`);
  const intro = routes.length ? 'Routes the changed files reach through imports that no behaviour scenario sends a request to, closest first.' : 'Every route the changed files reach is checked by a behaviour scenario.';
  const others = (u) => (u.others ? ` or ${count(u.others, 'other route')} it reaches` : '');
  const perFile = firstOfEach(pairs, (u) => `${u.batch} ${u.file}`);
  const fileLines = perFile.map((u) => `- ${code(u.file)} (${u.batch}): ${count(u.others + 1, 'route')}`);
  return {
    lines: routes.length ? [intro, '', ...fileLines, '', '<details><summary>The routes, closest first</summary>', '', ...lines, '', '</details>'] : [intro],
    decisions: perFile.map((u) =>
      `${u.batch} changed ${code(u.file)}; nobody checked ${code(routeName(u.route))}${others(u)} after the upgrade. Try it once before merging.`),
  };
}

// ---------- the report ----------
// What Omega's resume saved, counted from the log and the mailbox rather than claimed. Every handoff to the Migrator
// asks for one Tirion call. A call started with no new request after one that succeeded is repeated work; a call
// started while the last one never ended is a cut-off call being resumed (a failed call may be retried).
export function resumeStats(events, handoffs = []) {
  const resumes = events.filter((e) => e.event === 'night.resumed');
  const batch = new Map();
  let resumedCalls = 0;
  let repeatedCalls = 0;
  for (const e of events) {
    const b = batch.get(e.batch) ?? batch.set(e.batch, {}).get(e.batch);
    if ((e.event === 'handoff' && e.to === 'migrator') || e.event === 'verify.repair' || e.event === 'gate.repair') b.asked = true; // older nights logged send-backs only as *.repair
    if (e.event === 'migrate.done' || e.event === 'repair.done') b.call = e.classification === 'success' || e.outcome === 'ok' ? 'succeeded' : 'failed';
    if (e.event !== 'migrate.started') continue;
    if (b.call === 'running') resumedCalls++;
    else if (b.call === 'succeeded' && !b.asked) repeatedCalls++;
    Object.assign(b, { call: 'running', asked: false });
  }
  // a repair SonarQube asked for is a commit of its own; only the same commit again is repeated work
  const commits = Map.groupBy(events.filter((e) => e.event === 'land.committed' && e.status === 'committed'), (e) => `${e.batch}/${e.repair ?? 0}`);
  return {
    resumes: resumes.length,
    skippedSteps: resumes.reduce((n, e) => n + (e.skipping ?? []).filter((s) => s !== 'input').length, 0),
    resumedCalls,
    repeatedCalls,
    doubleCommits: [...commits.values()].filter((c) => c.length > 1).length,
    handoffsTakenAgain: handoffs.filter((h) => h.attempts > 1).length,
  };
}

// reproductions: scenario id -> path of its crew/reproduce.mjs file, relative to the report
// comic: path of the comic, relative to the report, or null for none; notCheckedNote: said under "Not checked" instead of the impact map
export function renderReport({ night, plan, journals = [], events = [], meta = {}, handoffs = [], reproductions = {}, impact, comic = 'morning-comic.svg', notCheckedNote }) {
  const byId = new Map(journals.map((j) => [j.id, j]));
  const planned = plan?.batches ?? [];
  const extra = journals.filter((j) => !planned.some((b) => b.id === j.id)).map((j) => ({ id: j.id }));
  const batches = [...planned, ...extra].map((b) => {
    const j = byId.get(b.id) ?? { id: b.id };
    return { id: b.id, files: b.files ?? [], uses: b.hits?.length, j, state: stateOf(j), failure: tirionFailure(b.id, j, events) };
  });
  const is = (s) => batches.filter((b) => b.state === s);
  const [landed, refused, deferred, unfinished, notStarted] = ['committed', 'refused', 'deferred', 'unfinished', 'not started'].map(is);
  const notLanded = batches.filter((b) => b.state !== 'committed');
  const notReached = deferred.filter((b) => b.j.landed.reasons?.includes(TIME_UP));
  const otherDeferred = deferred.filter((b) => !notReached.includes(b));
  const unit = plan?.unit ?? 'deprecated use';
  const uses = (list) => (list.every((b) => b.uses !== undefined) ? count(list.reduce((n, b) => n + b.uses, 0), unit) : `uses ${NM}`);
  const scenarios = batches.flatMap((b) => (b.j.behaviour ?? []).map((s) => ({ ...s, batch: b, state: behaviourState(s) })));
  for (const s of plan?.needsHuman ?? []) scenarios.push({ ...s, batch: { id: 'plan' }, state: 'open' });
  const differences = scenarios.filter((s) => s.state !== 'same');
  const openDifferences = differences.filter((s) => s.state !== 'fixed');
  const time = nightTime(events);
  const sk = skepticParts(meta?.skeptic);

  // Only a full run made after the last commit says anything about what landed.
  const lastCommit = events.findLastIndex((e) => e.event === 'land.committed');
  const suite = events.findLast((e, i) => e.event === 'tests.full' && i > lastCommit) ?? { status: 'not run', reason: 'no result recorded' };
  const tested = ({ j }) => Number.isInteger(j.verified?.tests?.exit);

  // 1. verdict
  const unproven = landed.filter(({ j }) => j.verified?.ok !== true || !j.landed.sha || (tested({ j }) && j.verified.tests.exit !== 0));
  const gate = (status) => landed.filter(({ j }) => (j.sonar?.status ?? null) === status);
  const gateFailed = gate('ERROR');
  const gateNotRun = landed.filter((b) => !['OK', 'ERROR'].includes(b.j.sonar?.status));
  const blockers = [
    !batches.length && 'no batches were planned',
    unfinished.length + notStarted.length && `${unfinished.length + notStarted.length} of ${count(batches.length, 'batch')} did not finish`,
    notReached.length && `${notReached.length} of ${count(batches.length, 'batch')} not reached before the stop time`,
    otherDeferred.length && `${count(otherDeferred.length, 'batch')} deferred`,
    refused.length && `${count(refused.length, 'batch')} refused`,
    unproven.length && `no passing verification on record for ${ids(unproven)}`,
    landed.length && suite.status === 'failed' && 'the full test suite failed',
    gateFailed.length && `the SonarQube gate failed for ${ids(gateFailed)}`,
    gateNotRun.length && `the SonarQube gate did not run for ${ids(gateNotRun)}`,
    openDifferences.length && `${count(openDifferences.length, 'behaviour difference')} unresolved`,
    ...sk.blockers,
  ].filter(Boolean);
  const verdict = !landed.length ? 'NOTHING LANDED' : blockers.length ? 'NOT READY' : 'READY FOR REVIEW';
  const failures = [...Map.groupBy(notLanded.filter((b) => b.failure), (b) => b.failure.short)].sort((a, b) => b[1].length - a[1].length);
  const reasons = verdict === 'READY FOR REVIEW' ? [`all ${count(landed.length, 'batch')} landed, verified and passed the SonarQube gate`]
    : verdict === 'NOTHING LANDED' && failures.length ? [`${failures[0][0]} (${failures[0][1].length} of ${count(batches.length, 'batch')})`, ...blockers] : blockers;

  // 2. decisions
  const quota = notLanded.filter((b) => b.failure?.quota && b.state !== 'deferred');
  const byHand = refused.filter((b) => !b.failure?.quota && !b.j.verified?.tests?.unfinished);
  const stopped = [...unfinished, ...notStarted].filter((b) => !b.failure?.quota);
  const untested = landed.filter((b) => !tested(b));
  const uncompared = landed.filter((b) => !b.j.behaviour?.length);
  const unchecked = notChecked(impact, landed, notCheckedNote);
  // passed only when run again, in the check or in a SonarQube repair: listed for a person, never counted as proof
  const unstableFiles = ({ j }) => [...new Set([...(j.verified?.tests?.unstable ? j.verified.tests.files : []), ...(j.unstableRepairs ?? []).flatMap((r) => r.files)])];
  const unstable = landed.filter((b) => unstableFiles(b).length);
  // stopped at the time limit twice: refused, but that says nothing about the change
  const unfinishedTests = refused.filter((b) => b.j.verified?.tests?.unfinished);
  const howToCheck = (s) => (Object.hasOwn(reproductions, s.id) ? ` How to check it: [${plain(s.id)}.md](<${reproductions[s.id]}>)` : '');
  const decisions = [
    ...openDifferences.map((s) => (s.state === 'incomplete' ? `${s.batch.id}: the behaviour check ${code(s.id)} has no full old/new result. Rerun it or accept the risk?`
      : s.decision ? `${code(s.id)} (${code(s.seerrSource)}): ${plain(s.decision)}` : `${s.batch.id}: is the new behaviour of ${code(s.id)} acceptable?`) + howToCheck(s)),
    ...sk.decisions,
    unproven.length && `${ids(unproven)}: committed without a passing verification on record. Verify again or revert?`,
    gateFailed.length && `${ids(gateFailed)}: fix the SonarQube issues or accept them?`,
    gateNotRun.length && `${ids(gateNotRun)}: run the SonarQube gate before review.`,
    quota.length && `${ids(quota)}: wait for the model quota to reset, or use another model?`,
    byHand.length && `${ids(byHand)}: try again, or migrate by hand?`,
    notReached.length && `${ids(notReached)}: not reached before the stop time. Run the same command again with more hours?`,
    ...otherDeferred.map((b) => `${b.id}: let it retry${b.j.landed.retryAt ? ` at ${code(b.j.landed.retryAt)}` : ' (no retry time recorded)'}, or take it over?`),
    stopped.length && `${ids(stopped)}: resume the night to finish?`,
    landed.length && suite.status === 'failed' && `the full test suite failed (exit ${suite.exit ?? 'not recorded'}) on the final commit. Find the batch that broke it before merging.`,
    landed.length && !['passed', 'failed'].includes(suite.status) && `the full test suite was not run (${code(suite.reason ?? 'no reason recorded')}). Run it before merging.`,
    unfinishedTests.length && `${ids(unfinishedTests)}: the related tests did not finish in time, twice, so the change was never judged. Run the night again when the machine is less busy, or give it a longer --test-limit?`,
    ...unstable.map((b) => `${b.id}: ${unstableFiles(b).map((f) => code(f)).join(', ')} failed once and passed when run again. Is the test unstable, or is it the change?`),
    untested.length && `${ids(untested)}: landed without a test run${untested.every((b) => b.j.verified?.tests) ? ' (no related tests)' : ''}. Review these by hand.`,
    uncompared.length && `${ids(uncompared)}: landed without an old/new behaviour comparison. Is that enough for these files?`,
    ...unchecked.decisions,
  ].filter(Boolean).map((d) => `- [ ] ${d}`);

  // 3. landed
  const commit = (sha) => {
    const label = code(String(sha ?? 'sha not recorded').slice(0, 16)).replace(/^`([0-9a-f]{8})[0-9a-f]+`$/, '`$1`');
    return /^[0-9a-f]{7,64}$/.test(sha ?? '') && meta.repoUrl ? link(label, `${meta.repoUrl.replace(/\/$/, '').replace(/\.git$/, '')}/commit/${sha}`) : label;
  };
  const sonarWords = (s) => ({ OK: 'passed', ERROR: '**failed**', SKIPPED: '**skipped**' })[s?.status] ?? NM;
  const evidence = ({ j }) => [
    `TypeScript errors: ${j.verified?.tscErrors ?? NM}`,
    `${unit}s left: ${j.verified?.deprecatedLeft ?? NM}`,
    `tests: ${j.verified?.tests && !tested({ j }) ? `**not tested** (${code(j.verified.tests.reason ?? 'no reason recorded')})` : j.verified?.tests ? `${j.verified.tests.exit === 0 ? 'passed' : '**failed**'}${j.verified.tests.files ? ` (${count(j.verified.tests.files.length, 'file')})` : ''}` : NM}`,
    ...(j.verified?.proof ? [`regression test: ${plain(j.verified.proof)}`] : []),
    `SonarQube: ${sonarWords(j.sonar)}`,
    `behaviour: ${j.behaviour?.length ? count(j.behaviour.length, 'check') : NM}`,
  ].join(', ');
  const landedLines = landed.map((b) => `- **${b.id}** ${commit(b.j.landed.sha)}: ${uses([b])} in ${b.files.map((f) => code(f)).join(', ') || 'files not recorded'}. Tirion session ${code(b.j.sessionId ?? 'not recorded')}.<br>${evidence(b)}`);

  // 4. not landed, grouped by the real reason
  const stage = ({ j }) => (!j.migrated ? 'during migration' : !j.verified ? 'before verification' : 'before landing');
  const explain = (b) => {
    if (b.state === 'not started') return 'the night stopped before reaching it';
    if (b.state === 'unfinished') return `the night stopped ${stage(b)}${b.failure || b.j.verified?.reasons?.length ? `; ${why(b)}` : ''}`;
    if (notReached.includes(b)) return 'not reached before the stop time';
    return why(b) + (b.state === 'deferred' ? `; retry ${b.j.landed.retryAt ? `at ${code(b.j.landed.retryAt)}` : 'time not recorded'}` : '');
  };
  const groups = [...Map.groupBy(notLanded, (b) => `**${b.state[0].toUpperCase()}${b.state.slice(1)}**|${explain(b)}`)];
  const { lines: notLandedLines, files: notLandedFiles } = notLandedParts(groups, uses);

  // 5. behaviour
  const behaviourLines = differences.map((s) => `- ${s.batch.id} ${code(s.id)}${s.kind ? ` (${code(s.kind)})` : ''}${s.seerrSource ? `, used in ${code(s.seerrSource)}` : ''}: ${
    { fixed: 'fixed', open: '**not fixed**', incomplete: '**incomplete check**' }[s.state]}<br>old ${code(s.old)}, upgraded ${code(s.new)}, patched ${code(s.patched)}`);

  // 6. quality gate
  const issues = (s) => (s.status === 'SKIPPED' ? NM : Array.isArray(s.issues) ? s.issues.length : s.issues);
  const gateLines = batches.filter((b) => b.j.sonar || b.state === 'committed').map(({ id, j: { sonar: s, gateRepairs } }) =>
    `- ${id}: ${sonarWords(s)}${s ? `, issues: ${issues(s) ?? NM}, rounds: ${s.rounds ?? NM}${s.reason ? `, ${code(s.reason)}` : ''}${s.dashboardUrl ? `, ${link('dashboard', s.dashboardUrl)}` : ''}` : ''}${repairWords(gateRepairs)}`);

  // 7. numbers
  const usesKnown = plan?.total !== undefined && landed.every((b) => b.uses !== undefined && b.j.verified?.deprecatedLeft !== undefined);
  const fixed = usesKnown ? landed.reduce((n, b) => n + b.uses - b.j.verified.deprecatedLeft, 0) : null;
  const lastLandedId = events.findLast((e) => e.event === 'land.committed')?.batch;
  const lastLanded = landed.find((b) => b.id === lastLandedId) ?? landed.at(-1);

  // 8. the night
  const tried = batches.filter((b) => b.j.attempts > 0);
  const counted = tried.filter(({ j }) => Number.isFinite(j.migrated?.usage?.input) && Number.isFinite(j.migrated?.usage?.output));
  const tokens = counted.reduce((n, { j }) => n + j.migrated.usage.input + j.migrated.usage.output, 0);
  const withModels = tried.filter((b) => b.j.modelsTried?.length);
  const switches = withModels.reduce((n, { j }) => n + j.modelsTried.filter((m, i, a) => i && m.model !== a[i - 1].model).length, 0);
  const modelLines = withModels.filter((b) => b.j.modelsTried.length > 1).map((b) => `- ${b.id}: ${b.j.modelsTried.map((m) => `${code(m.model)} (${code(m.outcome)})`).join(', then ')}`);
  const coverage = (list) => (list.length < tried.length ? ` (recorded for ${list.length} of ${tried.length} batches tried)` : '');
  const nightLines = time.start === undefined ? [`- Start, end, hours, kills and resumes: ${NM} (no events)`] : [
    `- Start: ${utc(time.start)}. Last event: ${utc(time.end)}${time.finished ? ` (finished, ${code(time.finished)})` : notLanded.some((b) => ['unfinished', 'not started'].includes(b.state)) ? ' (the log stops there, with no finish event)' : ''}.`,
    `- Unattended work: **${duration(time.activeMs)}** active. Not counted: ${time.gaps ? `${duration(time.gapMs)} in ${count(time.gaps, 'gap')}` : 'no gaps found'}.`,
    `- Resumes: ${time.resumes}${time.resumes ? ` (${time.kills} after a kill or crash, with no finish event before it)` : ''}. Failed Tirion calls retried: ${events.filter((e) => e.event === 'migrate.retryable').length}.`,
  ];

  // SonarQube on the whole project: main when the night started, then main and the night's PR at report time
  const sq = meta.sonar ?? {};
  const num = (v) => (/^-?\d+(\.\d+)?$/.test(v ?? '') ? v : NM);
  const sonarRows = [['violations', 'SonarQube open issues'], ['bugs', 'SonarQube bugs'], ['vulnerabilities', 'SonarQube vulnerabilities'], ['code_smells', 'SonarQube code smells'],
    ['coverage', 'Coverage % (SonarQube)'], ['duplicated_lines_density', 'Duplicated lines % (SonarQube)']].map(([k, label]) =>
    `| ${label} | main: ${num(sq.before?.[k])} | main: ${num(sq.after?.main?.[k])}${sq.after?.pullRequest ? `; PR #${sq.after.pullRequest}: ${num(sq.after.pr?.[k])}` : ''} |`);

  const base = meta.baseSha ?? events.find((e) => e.event === 'night.started')?.head;
  const r = resumeStats(events, handoffs);
  const resumeLine = r.resumes ? `Omega resumed this night ${count(r.resumes, 'time')} and skipped ${count(r.skippedSteps, 'finished step')}. Repeated work: ${count(r.repeatedCalls, 'finished Tirion call')} run again, ${count(r.doubleCommits, 'batch')} committed twice. ${count(r.resumedCalls, 'Tirion call')} cut off by a stop resumed in ${r.resumedCalls === 1 ? 'its' : 'their'} own session; ${count(r.handoffsTakenAgain, 'handoff')} taken up again.` : 'The crew was not restarted during this night.';
  const compiled = landed.filter(({ j }) => j.verified?.ok && j.verified.tscErrors === 0);
  const testsPassed = landed.filter((b) => tested(b) && b.j.verified.tests.exit === 0 && !unstable.includes(b));
  const fixedDifferences = differences.filter((s) => s.state === 'fixed');
  const proven = [
    compiled.length && `- ${count(compiled.length, 'batch')} landed with 0 TypeScript errors on record`,
    testsPassed.length && `- ${count(testsPassed.length, 'batch')} landed with their related tests passing`,
    gate('OK').length && `- ${count(gate('OK').length, 'batch')} passed the SonarQube gate`,
    suite.status === 'passed' && '- The full test suite passed on the final commit',
    fixedDifferences.length && `- ${count(fixedDifferences.length, 'behaviour difference')} fixed`,
  ].filter(Boolean);
  if (!proven.length) proven.push('Nothing.');
  const singles = singleBatchLines(landed);
  const notProven = [
    ...blockers.map((b) => `- ${b[0].toUpperCase()}${b.slice(1)}`),
    untested.length && `- ${count(untested.length, 'batch')} landed without a test run: ${ids(untested)}`,
    unfinishedTests.length && `- ${count(unfinishedTests.length, 'batch')} refused because the related tests did not finish in time, which says nothing about the change: ${ids(unfinishedTests)}`,
    unstable.length && `- ${count(unstable.length, 'batch')} landed with related tests that failed once and passed when run again: ${ids(unstable)}`,
    uncompared.length && `- ${count(uncompared.length, 'batch')} landed without a behaviour comparison: ${ids(uncompared)}`,
    ...singles.lines,
    landed.length && !['passed', 'failed'].includes(suite.status) && '- The full test suite was not run',
    ...sk.notProven,
  ].filter(Boolean);
  if (!notProven.length) notProven.push('Nothing on record.');
  const decisionsBox = decisions.length ? decisions : ['Nothing beyond normal code review.'];
  const foldedDecisions = fold(decisionsBox, 3, 'decisions');
  const notProvenShown = singles.lines.length
    ? [...notProven.filter((line) => !singles.lines.includes(line)), '', `<details><summary>${singles.summary}</summary>`, '', ...singles.lines, '', '</details>']
    : notProven;
  const top = doFirst({
    events, landed, untested, notLanded, unchecked: unchecked.decisions[0],
    problems: [
      landed.length && suite.status === 'failed' && `the full test suite failed (exit ${suite.exit ?? 'not recorded'})`,
      unproven.length && `no passing verification on record for ${ids(unproven)}`,
      gateFailed.length && `the SonarQube gate failed for ${ids(gateFailed)}`,
      gateNotRun.length && `the SonarQube gate did not run for ${ids(gateNotRun)}`,
    ].filter(Boolean),
    differences: openDifferences.length + sk.decisions.length, openDifferences: openDifferences.length,
    firstDifference: decisions[0]?.slice(6),
    pullRequest: events.findLast((e) => e.event === 'gate.pull-request'),
  });
  const costLine = meta.usd === undefined ? '' : `Cost: **$${meta.usd.toFixed(2)}**${meta.usdOpen > 0 ? ` (up to $${meta.usdOpen.toFixed(2)} more for runs that were cut off)` : ''}`;
  const timeCostLine = [time.start === undefined ? '' : `Time worked: **${duration(time.activeMs)}**`, costLine].filter(Boolean).join('. ');
  const budgetLine = meta.budget && `Night budget: **${meta.budget.used}** of ${meta.budget.limit} tokens used; ${count(meta.budget.notStarted, 'batch')} did not start because of it.`;
  const stopLine = notReached.length > 0 && `Stopped on time${meta.stopAt ? ` at ${utc(Date.parse(meta.stopAt))}` : ''}: the crew took no new batch after that. Not reached: ${ids(notReached)}.`;
  const markdown = [
    `# ${verdict}: ${reasons.slice(0, 2).join('; ')}`,
    '',
    opening({ total: batches.length, tried: tried.length, landed: landed.length, fixed, unit, notLanded, explain, suite, activeMs: time.start === undefined ? null : time.activeMs, tokens: counted.length ? tokens : null, tokenCoverage: coverage(counted), usd: meta.usd, budget: Boolean(meta.budget) }),
    '',
    `Landing Crew morning report for ${code(night)}${plan?.pkg ? `, package ${code(plan.pkg)}` : ''}. ${landed.length} of ${count(batches.length, 'batch')} landed. Base ${base ? commit(base) : 'not recorded'}, head ${meta.headSha ? commit(meta.headSha) : 'not recorded'}.`,
    ...(timeCostLine ? [timeCostLine] : []),
    ...(budgetLine ? [budgetLine] : []),
    ...(stopLine ? [stopLine] : []),
    '',
    resumeLine,
    '',
    ...top,
    ...(comic ? [`![Morning comic](${comic})`, ''] : []),
    ...(events.length ? [...timeline(events), ''] : []),
    '## Proven',
    '',
    ...proven,
    '',
    '## Not proven',
    '',
    ...notProvenShown,
    '',
    '## Your decision',
    '',
    ...foldedDecisions,
    '',
    ...(unchecked.lines.length ? ['## Not checked', ...unchecked.lines, ''] : []),
    '## Landed',
    ...(landedLines.length ? fold(landedLines, 10, 'landed batches') : ['None.']),
    '',
    '## Not landed',
    ...(notLandedLines.length ? [...fold(notLandedLines, 8, 'reasons'), '', '<details><summary>Reasons as recorded, files and Tirion sessions</summary>', '', ...notLandedFiles, '', '</details>'] : ['None.']),
    '',
    '## Behaviour differences',
    scenarios.length ? `${count(scenarios.length, 'check')} recorded, ${differences.length} different or incomplete, ${openDifferences.length} unresolved.` : 'Not measured.',
    ...(behaviourLines.length ? ['', ...fold(behaviourLines, 5, 'differences')] : []),
    '',
    ...(sk.lines.length ? ['## Skeptic', ...fold(sk.lines, 6, 'differences'), ''] : []),
    '## Quality gate (SonarQube)',
    ...(gateLines.length ? fold(gateLines, 10, 'gate results') : ['Not measured.']),
    '',
    '## Before and after',
    '| | Before | After |',
    '|---|---|---|',
    `| Planned ${unit}s | ${plan?.total ?? NM} | ${usesKnown ? plan.total - fixed : NM} |`,
    `| TypeScript errors | ${NM} | ${lastLanded?.j.verified?.tscErrors ?? NM}${lastLanded ? ` (at ${lastLanded.id}, the last commit)` : ''} |`,
    `| Full test suite | ${NM} | ${{ passed: 'passed', failed: '**failed**' }[suite.status] ?? `not run (${code(suite.reason ?? 'no reason recorded')})`} |`,
    ...sonarRows,
    '',
    '## The night',
    ...nightLines,
    `- Batches tried: ${tried.length}. Extra attempts: ${tried.length ? tried.reduce((n, b) => n + b.j.attempts - 1, 0) : NM}. Model switches: ${withModels.length ? `${switches}${coverage(withModels)}` : NM}.`,
    `- Lessons from earlier nights: ${new Set(events.filter((e) => e.event === 'memory.used').flatMap((e) => e.lessons)).size} used, ${new Set(events.filter((e) => e.event === 'memory.learned').map((e) => e.id)).size} new.`,
    ...(meta.modelHealth ? [`- Model health: ${meta.modelHealth}.`] : []),
    `- Tirion tokens: ${counted.length ? `${tokens.toLocaleString('en-US')}${coverage(counted)}, all attempts` : NM}.`,
    ...fold(modelLines, 4, 'model histories'),
    '',
    '## Handoffs',
    handoffs.length ? `${count(handoffs.length, 'handoff')} in the Omega mailbox, ${handoffs.filter((h) => !h.handled).length} open. Migrator is Tirion; the other roles are code.` : 'None recorded.',
    ...(handoffs.length ? ['', ...fold(handoffs.map((h) => `- ${h.at.slice(5, 16).replace('T', ' ')} ${h.from} -> ${h.to}${h.batch === h.to ? '' : ` ${h.batch}`}: ${code(h.text)}${h.handled ? '' : ' (open)'}`), 20, 'handoffs')] : []),
    '',
    '## How the verdict is decided',
    'Fixed rules in code; no model has a say.',
    '- **NOTHING LANDED**: no batch was committed.',
    '- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.',
    '- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.',
    `- Time between a stop and a resume, and any silence over ${GAP_MS / 60_000} minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.`,
    '',
  ].join('\n');
  return {
    markdown,
    summary: { verdict, reasons, resume: r, fixed, committed: landed.length, refused: refused.length, deferred: deferred.length, unfinished: unfinished.length + notStarted.length, activeMs: time.start === undefined ? null : time.activeMs },
    boxes: { proven, notProven, decisions: decisionsBox },
  };
}

// The night's repo, as it is now, and its package; when either is missing the report says so in one line.
export async function impactFor(repo, pkg) {
  if (!pkg) return { error: 'no package in plan.json' };
  if (!repo || !existsSync(repo)) return { error: `the repository of this night is not on this machine (${repo ?? 'not in the log'})` };
  try {
    return (await impactOfRepo(repo, pkg)).result;
  } catch (e) {
    return { error: e.message };
  }
}

// One night's records as renderReport takes them, read only, without the impact map; reproduced: the crew/reproduce.mjs folder
export async function readRun(dir, reproduced) {
  const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const optional = (path, read, fallback) => (existsSync(path) ? read(path) : fallback);
  const events = optional(join(dir, 'log.jsonl'), (p) => readFileSync(p, 'utf8').split('\n').filter(Boolean).flatMap((line) => {
    // a kill can leave a half-written line
    try { return [JSON.parse(line)]; } catch { console.error('skipped an unreadable log line'); return []; }
  }), []);
  const journals = optional(join(dir, 'batches'), (p) => readdirSync(p).filter((f) => /^[^.]+\.json$/.test(f)).sort().map((f) => json(join(p, f))), []);
  const entries = ledgerEntries();
  const night = basename(dir);
  const meta = {
    sonar: optional(join(dir, 'sonar-measures.json'), json, undefined),
    skeptic: optional(join(dir, 'skeptic.json'), json, undefined),
    ...(entries.some((e) => e.night === night) ? nightCost(entries, night) : {}),
  };
  const reproductions = Object.fromEntries(optional(reproduced, readdirSync, []).filter((f) => /^[\w-]{1,100}\.md$/.test(f))
    .map((f) => [f.slice(0, -3), relative(dir, join(reproduced, f)).replaceAll('\\', '/')]));
  const plan = optional(join(dir, 'plan.json'), json, null);
  return { night, plan, journals, events, meta, reproductions, handoffs: existsSync(join(dir, 'mailbox.json')) ? await new Mailbox(dir, night).timeline() : [] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('usage: node crew/report.mjs <runDir> [folder written by crew/reproduce.mjs]'); process.exit(2); }
  const dir = paths.insideProject(process.argv[2]);
  const reproduced = paths.insideProject(process.argv[3] ?? join(dir, 'reproduce'));
  const records = await readRun(dir, reproduced);
  const impact = await impactFor(records.events.find((e) => e.event === 'night.started')?.repo, records.plan?.pkg);
  const run = { ...records, impact };
  writeFileSync(join(dir, 'morning-report.md'), renderReport(run).markdown);
  // imported here so comic.mjs, which reads this module, is not part of an import cycle
  const { renderComic } = await import('./comic.mjs');
  writeFileSync(join(dir, 'morning-comic.svg'), renderComic(run));
  console.log('wrote morning-report.md and morning-comic.svg');
}
