// The top of the morning report: what happened in one paragraph, what to do first, and why batches did not land. Pure.
import { NM, code, count, duration, ids, link, plain } from './report-text.mjs';

// One raw refusal in plain words. Each pattern is anchored or literal, with no quantifier that can overlap the next.
const CAUSES = [
  [/^(?:SonarQube )?quality gate failed: new_coverage (\d+(?:\.\d+)?) \(limit (\d+(?:\.\d+)?)\)/,
    (m) => [`SonarQube turned it down, because tests run too little of the pull request's new code (it wants ${m[2]}%)`, `${m[1]}%`]],
  [/^night budget reached$/, () => ["the night's token budget was used up"]],
  [/^newly broken: /, () => ['it broke something that worked before']],
  [/(?:behaves|answers) differently after the upgrade/, () => ['the app still behaves differently after the upgrade']],
  [/^still broken: (\S+) [\w-]+:(S\d+):/, (m) => ['the bug SonarQube reported is still there', `${m[2]} in ${code(m[1])}`]],
  [/^still broken: (\S+) (TS\d+):/, (m) => ['a type error it was given is still there', `${m[2]} in ${code(m[1])}`]],
  [/^tsc: (\d+) errors?/, (m) => ['the code does not compile', count(+m[1], 'TypeScript error')]],
  [/^diff guard: /, () => ['it used a shortcut the crew does not allow']],
  [/^edited a file outside the batch's lease/, (m, reason) => ['it edited a file outside its batch', code(reason.slice(reason.lastIndexOf(': ') + 2))]],
  [/^package downgrade: (\S+ \S+ -> \S+)/, (m) => ['it moved a package back to an older version', code(m[1])]],
  [/^lint failed/, () => ['the linter failed']],
  [/^tests failed/, () => ['its tests failed']],
  [/^no test runs these changed lines/, () => ['no test runs the lines it changed']],
];
export function causeOf(reason) {
  const text = String(reason);
  for (const [re, say] of CAUSES) {
    const m = re.exec(text);
    if (m) {
      const [cause, detail] = say(m, text);
      return { cause, detail };
    }
  }
  return { cause: 'our checks refused it' };
}

const reasonsOf = (b) => b.j.landed?.reasons ?? b.j.verified?.reasons ?? [];
// When Tirion itself failed, "changed nothing" and "uses left" are only its consequences (as in why() of report.mjs).
const CONSEQUENCES = [/^Tirion changed nothing$/, /^\d+ deprecated uses still in the batch files$/];
const kept = (b) => reasonsOf(b).filter((r) => !b.failure || !CONSEQUENCES.some((re) => re.test(r)));
const rawReasons = (b) => [...new Set(kept(b))];
// A batch that is not simply refused keeps the words of explain()
const ownWords = (b) => b.state !== 'refused' || !reasonsOf(b).length;
function causesOf(b) {
  const found = kept(b).map(causeOf);
  const causes = [...Map.groupBy(found, (c) => c.cause)].map(([cause, list]) => (list.length > 1 ? `${cause} (${list.length} times)` : cause));
  // a Tirion failure first, in its own words, then the plain causes
  return { text: [b.failure?.text, ...causes].filter(Boolean).join('; '), details: [...new Set(found.map((c) => c.detail).filter(Boolean))] };
}
const stateWord = (b) => `**${b.state[0].toUpperCase()}${b.state.slice(1)}**`;
const capped = (d) => (d.length > 2 ? `${d.slice(0, 2).join(', ')} and ${d.length - 2} more` : d.join(', '));

// More than 8 ids: runs of consecutive ids become ranges, "b11 to b81".
const sep = (r) => (r.len > 2 ? ' to ' : ', ');
function idRuns(list) {
  if (list.length <= 8) return list.join(', ');
  const runs = [];
  for (const id of list) {
    const m = /^(\D*)(\d+)$/.exec(id);
    const last = runs.at(-1);
    if (m && last?.prefix === m[1] && last.n + 1 === Number(m[2])) Object.assign(last, { to: id, n: last.n + 1, len: last.len + 1 });
    else runs.push({ from: id, to: id, prefix: m?.[1], n: m ? Number(m[2]) : Number.NaN, len: 1 });
  }
  return runs.map((r) => (r.len === 1 ? r.from : `${r.from}${sep(r)}${r.to}`)).join(', ');
}

// groups: today's ["**State**|explain()", batches] pairs. One line per state and set of causes, then, for one <details>,
// each batch's raw reasons, files and session.
export function notLandedParts(groups, uses) {
  const keyed = groups.flatMap(([key, list]) => list.map((b) => {
    if (ownWords(b)) return { b, key, details: [] };
    const c = causesOf(b);
    return { b, key: `${stateWord(b)}|${c.text}`, details: c.details };
  }));
  const notLanded = keyed.map((k) => k.b);
  const lines = [...Map.groupBy(keyed, (k) => k.key)].map(([key, list]) => {
    const cut = key.indexOf('|');
    const details = list.filter((k) => k.details.length).map((k) => `${k.b.id} ${capped(k.details)}`);
    return `- ${key.slice(0, cut)} ${idRuns(list.map((k) => k.b.id))} (${uses(list.map((k) => k.b))}): ${key.slice(cut + 1)}${details.length ? ` (${details.join(', ')})` : ''}.`;
  });
  const files = notLanded.map((b) => {
    const raw = rawReasons(b).map((r) => code(r, 300));
    return `- ${b.id}: ${b.files.map((f) => code(f)).join(', ') || 'files not recorded'}${b.j.sessionId ? `; Tirion session ${code(b.j.sessionId)}` : ''}${raw.length ? `<br>${raw.join('<br>')}` : ''}`;
  });
  return { lines, files };
}

function shortCause(b, explain) {
  if (b.failure) return b.failure.short;
  const reasons = reasonsOf(b);
  return b.state === 'refused' && reasons.length ? causeOf(reasons[0]).cause : explain(b);
}

const TIMES = ['', 'once', 'twice'];
function triedWords(total, tried, activeMs) {
  const which = tried === total && total > 1 ? `all ${total} batches` : `${tried} of ${count(total, 'batch')}`;
  return `The crew tried ${which}${activeMs === null ? ` (time worked ${NM})` : ` in ${duration(activeMs)} of work`}.`;
}
function landedWords({ total, landed, fixed, unit, notLanded }) {
  if (!landed) return 'None landed.';
  const what = fixed === null ? `, what they fixed ${NM}` : ` and fixed ${count(fixed, unit)}`;
  return landed === total ? `All ${landed} landed${what}.` : `${landed} landed${what}; ${notLanded.length} did not.`;
}
function suiteWords(suite) {
  if (suite.status === 'passed') return 'The full test suite passed on the final commit.';
  if (suite.status === 'failed') return `The full test suite failed on the final commit (exit ${suite.exit ?? 'not recorded'}).`;
  return 'The full test suite was not run.';
}
// The budget line and the cost line below say tokens and cost better when they are there; they are counted differently.
function spentWords({ tokens, tokenCoverage, usd, budget }) {
  const cost = usd === undefined && `the cost was ${NM}`;
  if (budget) return cost ? `The cost was ${NM}.` : '';
  const used = tokens === null ? `Tirion's tokens were ${NM}` : `Tirion used ${tokens.toLocaleString('en-US')} tokens${tokenCoverage}`;
  return `${used}${cost ? `; ${cost}` : ''}.`;
}

// The night in a few short sentences, every number from the records.
export function opening(f) {
  const causes = [...Map.groupBy(f.notLanded, (b) => shortCause(b, f.explain))].sort((a, b) => b[1].length - a[1].length)
    .map(([cause, list]) => `${TIMES[list.length] ?? `${list.length} times`} ${cause}`);
  return [
    triedWords(f.total, f.tried, f.activeMs),
    landedWords(f),
    causes.length && `Why: ${causes.join('; ')}.`,
    suiteWords(f.suite),
    spentWords(f),
  ].filter(Boolean).join(' ');
}

const noTestCalls = (b) => (b.j.verified?.warnings ?? []).some((w) => /no test calls a function/.test(w));

function reviewItem({ landed, untested, pullRequest }) {
  const where = pullRequest?.repo && pullRequest.number
    ? `in ${link(`pull request #${pullRequest.number}`, `https://github.com/${pullRequest.repo}/pull/${pullRequest.number}`)}`
    : 'listed under [Landed](#landed)';
  const warned = landed.filter((b) => noTestCalls(b) && !untested.includes(b));
  const order = [untested.length && `${ids(untested)} first (no test run)`, warned.length && `${ids(warned)} (no test calls a function in the changed file)`].filter(Boolean);
  const what = landed.length === 1 ? 'the landed batch' : `the ${count(landed.length, 'landed batch')}`;
  return `Review ${what} ${where}.${order.length ? ` Open ${order.join(', then ')}.` : ''} Risk: ${reviewRisks(landed.length === 1, untested, warned)}.`;
}
function reviewRisks(one, untested, warned) {
  if (one) return [untested.length && 'it landed with no test run', warned.length && 'no test calls the changed code'].filter(Boolean).join('; ') || 'none recorded for tests; what was not checked is under Not proven';
  const risks = [untested.length && `${count(untested.length, 'batch')} landed with no test run`, warned.length && `in ${count(warned.length, 'batch')} no test calls the changed code`].filter(Boolean);
  return risks.join('; ') || 'none recorded for tests; what was not checked is under Not proven';
}

// At most three things, in a fixed order of what matters most, each with a risk or what was spent, from the records only.
export function doFirst(f) {
  const ownIds = new Set(f.notLanded.map((b) => b.id));
  const spent = f.events.filter((e) => e.event === 'migrate.started' && ownIds.has(e.batch)).length;
  const anchor = f.openDifferences ? '[Behaviour differences](#behaviour-differences)' : '[Skeptic](#skeptic)';
  const items = [
    f.problems.length && `Fix what is wrong with code that landed: ${f.problems.join('; ')}. Risk: it is already committed.`,
    f.differences && `Decide on ${count(f.differences, 'open difference')}. The first: ${f.firstDifference} All of them: ${anchor}. Risk: the app answers differently after the change.`,
    f.landed.length && reviewItem(f),
    f.unchecked && `${f.unchecked} Risk: no behaviour scenario sends a request to that route.`,
    f.notLanded.length && `Run ${ids(f.notLanded)} again, or do ${f.notLanded.length === 1 ? 'it' : 'them'} by hand: [Not landed](#not-landed). Spent so far: ${count(spent, 'Tirion call')}.`,
  ].filter(Boolean).slice(0, 3);
  return ['## Do this first', '', ...(items.length ? items.map((t, i) => `${i + 1}. ${t}`) : ['Nothing beyond normal code review.']), ''];
}

// The lines about one single batch, and a summary that counts them by kind.
export function singleBatchLines(landed) {
  const warnings = landed.flatMap((b) => (b.j.verified?.warnings ?? []).map((w) => ({ b, line: `- ${b.id}: ${plain(w)}` })));
  const weak = landed.filter((b) => b.j.verified?.proof?.startsWith('passes without'));
  const differs = landed.filter((b) => b.j.landed.differs);
  const uncalled = new Set(warnings.filter((w) => /no test calls a function/.test(w.line)).map((w) => w.b));
  const other = warnings.filter((w) => !/no test calls a function/.test(w.line)).length;
  const summary = [
    uncalled.size && `${count(uncalled.size, 'batch')} where no test calls the changed code`,
    other && count(other, 'other warning'),
    weak.length && `${count(weak.length, 'batch')} whose new tests also pass without the fix`,
    differs.length && `${count(differs.length, 'commit')} a hook reformatted`,
  ].filter(Boolean).join(', ');
  return {
    lines: [
      ...warnings.map((w) => w.line),
      ...weak.map((b) => `- ${b.id}: its new or changed tests also pass without the fix (weak test)`),
      ...differs.map((b) => `- ${b.id}: the commit is not exactly what was checked (a commit hook reformats files); differs in ${b.j.landed.differs.map((f) => code(f)).join(', ')}`),
    ],
    summary,
  };
}
