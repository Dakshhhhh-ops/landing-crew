// The migration certificate: every claim about the seerr upgrade, read from the published runs, with its source line.
// Usage: npm run certificate   (writes docs/certificate/seerr-typeorm.json and docs/certificate/index.html)
// A missing source file stops it. A value that its source does not hold becomes "not measured".
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { claims as recount } from '../evaluation/check-claims.mjs';
import { scenarios } from './behaviour/scenarios.cjs';
import { nights, readLog, replay } from './certificate-nights.mjs';
import { renderPage } from './certificate-page.mjs';
import { resumeStats } from './report.mjs';

const NM = 'not measured';
const REPO = 'https://github.com/Dakshhhhh-ops/landing-crew';
const SEERR = 'https://github.com/Dakshhhhh-ops/seerr';
const FINAL = 'runs/final-check';
const FACTS = 'docs/certificate/sources';
const SCENARIOS = 'crew/behaviour/scenarios.cjs';
const HOURS = 6; // the length evaluation/check-claims.mjs checks
// Every published night in which SonarQube judged a batch. Add a new night here.
export const JUDGED = ['night2', 'trial1-deprecations', 'trial2-deprecations', 'shift2-deprecations', 'shift2-compile-errors', 'shift2-behaviour', 'shift2-sonar-bugs',
  'shift3-behaviour', 'shift3-sonar-bugs', 'sonar-judge2', 'sonar-judge4', 'sonar-judge5', 'shift6-deprecations', 'shift8-sonar-bugs', 'shift9-sonar-bugs', 'shift9-web-bugs'];
const REPAIRS = 'docs/sonar-repair-evidence.md';
const BY_HAND = '## While building the crew';
const fromRepo = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const commitUrl = (sha) => `${SEERR}/commit/${sha}`;
const orNM = (ok, value) => (ok ? value() : NM);
const add = (list) => list.reduce((n, x) => n + x, 0);
const brief = (sha) => sha?.slice(0, 8) ?? NM;

// GitHub shows a Markdown file rendered, without line numbers, unless it is asked for the plain text.
function fileUrl(file, line) {
  if (!line) return `${REPO}/blob/main/${file}`;
  return `${REPO}/blob/main/${file}${file.endsWith('.md') ? '?plain=1' : ''}#L${line}`;
}

function link(s) {
  const name = s.file?.split('/').slice(-2).join('/');
  return { label: s.label ?? (s.line ? `${name}, line ${s.line}` : name), url: s.url ?? fileUrl(s.file, s.line) };
}

// Files are read once; `find` gives the first line that matches, with its number and what the pattern caught.
function sources(read) {
  const texts = new Map();
  const text = (file) => {
    if (texts.has(file)) return texts.get(file);
    const got = read(file);
    if (typeof got !== 'string') throw new Error(`missing source: ${file}`);
    texts.set(file, got.replaceAll('\r\n', '\n')); // git may check files out with Windows line ends
    return texts.get(file);
  };
  const find = (file, pattern) => {
    const lines = text(file).split('\n');
    const i = lines.findIndex((l) => (typeof pattern === 'string' ? l.includes(pattern) : pattern.test(l)));
    if (i < 0) return { file, ok: false, got: [] };
    return { file, ok: true, line: i + 1, got: typeof pattern === 'string' ? [] : pattern.exec(lines[i]).slice(1) };
  };
  return { text, find, json: (file) => JSON.parse(text(file)) };
}

/** The whole certificate as data. `read` gives the text of a file in this repo. */
export function certificate(read = fromRepo) {
  const src = sources(read);
  const { find } = src;
  const runs = nights.map((n) => {
    const plan = src.json(`runs/${n.id}/plan.json`);
    const batches = plan.batches.map((b) => ({ ...b, night: n.id, unit: plan.unit ?? 'deprecated use', j: src.json(`runs/${n.id}/batches/${b.id}.json`) }));
    return { ...n, events: readLog(src.text(`runs/${n.id}/log.jsonl`)), plan, batches };
  });
  const from = src.text('runs/shift2/night-shift.log').split('\n')[75].split(' ')[0]; // line 76, as in check-claims.mjs
  const sixHours = { from, to: new Date(Date.parse(from) + HOURS * 3_600_000).toISOString() };

  const checks = finalChecks(src);
  const planted = plantedBugs(src);
  const crew = crewClaims(src, runs, sixHours, checks);
  const failing = checks.results.filter(([, ok]) => !ok).map(([name]) => name);
  return {
    title: 'seerr: TypeORM upgrade',
    ready: failing.length === 0,
    verdict: failing.length ? `Not ready: ${failing.join(', ')} did not pass on the final commit.` : 'Every check we ran passed on the final commit. It is not merged: that is your decision.',
    base: crew.base,
    final: checks.final,
    pullRequest: `${SEERR}/pull/5`,
    sixHours,
    claims: [...crew.start, ...checks.rows, ...crew.rows],
    humanEdits: humanEdits(src, runs),
    risks: risks(src, runs, planted),
    nearMisses: {
      blocklist: answer(src, 'shift2-behaviour', 'b02', 'blocklist-add-duplicate'),
      firstTry: answer(src, 'shift2-behaviour', 'b03', 'request-approve-without-tvdb-id'),
      approve: answer(src, 'shift3-behaviour', 'b03', 'request-approve-without-tvdb-id'),
      remove: answer(src, 'shift3-behaviour', 'b03', 'user-delete'),
    },
    batches: runs.flatMap((r) => r.batches).map((b) => ({
      night: b.night, id: b.id, files: b.files, items: b.hits.length, unit: b.unit,
      state: b.j.landed?.status ?? NM, calls: b.j.attempts ?? NM, session: b.j.sessionId ?? NM, commit: b.j.landed?.sha ?? null, analysis: b.j.sonar?.analysisId ?? null,
      url: b.j.landed?.sha ? commitUrl(b.j.landed.sha) : fileUrl(`runs/${b.night}/batches/${b.id}.json`),
    })),
    map: impactMap(src, runs, crew.base),
    planted,
    replay: runs.map((r) => ({ id: r.id, url: fileUrl(`runs/${r.id}/log.jsonl`), ...replay(r, sixHours) })),
  };
}

const row = (id, what, result, { scope, revision, how, from }) => ({ id, what, result, scope, revision, how, sources: from.map(link) });

const decisions = (src) => src.json('runs/shift3-behaviour/plan.json').batches.flatMap((b) => b.hits).filter((h) => h.group?.startsWith('decided:'));
const planLine = (src, id) => src.find('runs/shift3-behaviour/plan.json', `"id": "${id}"`);

function tally(results) {
  const all = Object.values(results ?? {});
  return { same: all.filter((v) => v === 'same').length, all: all.length };
}

// ---------- every check on the final commit ----------
function finalChecks(src) {
  const { find } = src;
  const final = src.text(`${FINAL}/commit.txt`).trim();
  const sonar = src.json(`${FINAL}/sonar.json`);
  if (sonar.head !== final) throw new Error(`sonar.json is about ${sonar.head}, commit.txt about ${final}`);
  const revision = `seerr ${brief(final)}`;

  const errorsBefore = find('docs/day1-measurements.md', /`tsc` gives (\d{1,5}) errors/);
  const bot = find('docs/day1-measurements.md', /^- After: `([0-9a-f]{8})`/);
  const metByCrew = src.json('runs/shift2-compile-errors/plan.json').total;
  const typesLog = src.text(`${FINAL}/types.log`);
  const typesOk = typesLog.trim() === '';
  const errorsAfter = typesOk ? 0 : typesLog.split('\n').filter((l) => l.includes('error TS')).length || NM;
  const lint = find(`${FINAL}/lint.log`, /\((\d{1,5}) errors?, (\d{1,5}) warnings?\)/);
  const [tests, pass, fail] = ['tests', 'pass', 'fail'].map((k) => find(`${FINAL}/tests.log`, new RegExp(String.raw`^ℹ ${k} (\d{1,6})$`)));
  const compared = find(`${FINAL}/behaviour.log`, /^(\d{1,4}) scenarios, (\d{1,4}) to fix, (\d{1,4}) for a human/);
  const behaviour = src.json(`${FINAL}/behaviour.json`);
  const decided = decisions(src);
  const exempt = scenarios.filter((s) => s.constructed).map((s) => s.id);
  const db = src.json(`${FINAL}/database.json`);
  const [tables, queries] = [tally(db.comparisons?.tables), tally(db.comparisons?.queries)];
  const empty = Object.values(db.rowsPerTable ?? {}).filter((t) => t.production === 0).length;
  const analysed = find(`${FINAL}/README.md`, /analysed (\d{1,2} \w{3,9} \d{4}, [\d:]{5,8} UTC)/);

  const results = [
    ['types', typesOk],
    ['lint', lint.got[0] === '0'],
    ['tests', tests.ok && tests.got[0] === pass.got[0] && fail.got[0] === '0'],
    ['behaviour', compared.got[1] === '0' && compared.got[2] === '0' && !behaviour.hits.length && !behaviour.needsHuman.length],
    ['database', tables.all > 0 && queries.all > 0 && tables.same === tables.all && queries.same === queries.all && db.pendingMigrationsRunBy11 === 0],
    ['SonarQube', sonar.status === 'OK' && sonar.issues.length === 0],
  ];
  const rows = [
    row('types', 'TypeScript errors', `${errorsBefore.got[0] ?? NM} -> ${errorsAfter}`, {
      scope: `Server code only. The first number is the bot's upgrade before any fix. The crew itself met ${metByCrew ?? NM}, because it had replaced the old calls before the upgrade.`,
      revision: `${bot.got[0] ?? NM}, then ${brief(final)}`, how: 'pnpm -s typecheck:server', from: [errorsBefore, { file: `${FINAL}/types.log`, label: 'types.log (empty when there are no errors)' }],
    }),
    row('lint', 'ESLint on the changed files', orNM(lint.ok, () => `${lint.got[0]} errors, ${lint.got[1]} warnings`), {
      scope: 'Only the files the upgrade changed.', revision, how: 'pnpm -s exec eslint <changed files>', from: [lint],
    }),
    row('tests', "seerr's own test suite", orNM(tests.ok && pass.ok, () => `${pass.got[0]} of ${tests.got[0]} passed`), {
      scope: "The repo's tests plus those Tirion added. The related tests caught none of the ten planted bugs.", revision, how: 'pnpm -s test, in a fresh clone', from: [tests, pass],
    }),
    row('behaviour', 'Behaviour scenarios, before and after', orNM(compared.ok, () => `${compared.got[0]} scenarios, ${compared.got[1]} left to fix`), {
      scope: `The old and the new version get the same requests. ${decided.length} scenarios now answer 400 on purpose; a person approved that. One more, ${exempt.join(', ')}, shows something seerr never does, so a difference there would not be counted. We wrote the scenarios by hand. SQLite only.`,
      revision, how: 'node crew/behaviour/scout.mjs <repo> <out.json>', from: [compared, ...decided.map((h) => planLine(src, h.id))],
    }),
    row('database', 'A filled 0.3 database opened with 1.1', orNM(tables.all && queries.all, () => `${tables.same} of ${tables.all} tables and ${queries.same} of ${queries.all} queries the same`), {
      scope: `SQLite only, with a small set of made-up rows; ${empty} of the tables are empty. TypeORM 1.1 ran ${db.pendingMigrationsRunBy11 ?? NM} migrations on it.`,
      revision, how: 'node crew/behaviour/database-check.mjs <repo on 0.3> <repo on 1.1> <out.json>', from: [find(`${FINAL}/database.json`, '"comparisons"'), { file: `${FINAL}/database.log` }],
    }),
    row('postgres', 'The same checks on Postgres', NM, {
      scope: 'seerr also supports Postgres. No scenario and no database check ran on it.', revision, how: 'not run', from: [find('docs/behaviour-findings.md', 'Only SQLite was run')],
    }),
    row('sonar', 'SonarQube quality gate on the whole PR', `${sonar.status === 'OK' ? 'passed' : 'failed'}, ${sonar.issues.length} issues`, {
      scope: `Analysis ${sonar.analysisId ?? NM}, ${analysed.got[0] ?? NM}. Three scans of the same commit failed before it. They were started by hand without the setting that says which files are tests.`,
      revision, how: 'crew/sonar-gate.mjs, as after every landed batch', from: [find(`${FINAL}/sonar.json`, '"analysisId"'), analysed, { url: sonar.dashboardUrl, label: 'SonarQube dashboard' }],
    }),
    ...sonar.conditions.map((c) => row(`sonar-${c.metricKey}`, conditionName(c.metricKey), c.metricKey === 'new_coverage' ? `${c.actualValue ?? NM}%` : `${c.status}: ${c.actualValue ?? NM}`, {
      scope: conditionScope(c), revision, how: 'part of the scan above', from: [find(`${FINAL}/sonar.json`, `"${c.metricKey}"`)],
    })),
  ];
  return { final, results, rows };
}

const conditionName = (metric) => `SonarQube: ${metric.replaceAll('_', ' ').replace('new ', '')}, new code`;
function conditionScope({ metricKey, errorThreshold }) {
  if (metricKey === 'new_coverage') return `The limit is ${errorThreshold}. It counts changed lines that a test runs. Running a line is not the same as checking it.`;
  return `The limit is ${errorThreshold}.${metricKey.endsWith('_rating') ? ' 1 means A.' : ' In percent.'}`;
}

// ---------- the crew's own work ----------
function crewClaims(src, runs, sixHours, checks) {
  const { find } = src;
  const short = brief(checks.final);
  const shift = (n) => runs.filter((r) => r.shift === n);
  const count = (n, event) => shift(n).flatMap((r) => r.events).filter((e) => e.event === event).length;
  const batches = runs.flatMap((r) => r.batches);
  const started = logLine(runs, 'shift2-deprecations', (e) => e.event === 'night.started');
  const base = started.event?.head ?? NM;
  const counted = Object.fromEntries(recount(src.text).map(([name, , value]) => [name, value]));
  const deprecations = runs[0];
  const left = deprecations.batches.map((b) => b.j.verified?.deprecatedLeft);
  const lastOf = (r) => brief(r.batches.at(-1).j.landed?.sha);

  const was = (name) => find(`${FACTS}/packages-before.txt`, new RegExp(`"${name}": "([^"]{1,20})"`));
  const is = (name) => find(`${FACTS}/packages-after.txt`, new RegExp(`"${name}": "([^"]{1,20})"`));
  const versions = [was('typeorm'), is('typeorm'), was('sqlite3'), is('better-sqlite3')];
  const [orm0, orm1, driver0, driver1] = versions.map((v) => v.got[0]);
  const changed = find(`${FACTS}/changed-files.txt`, /(\d{1,5}) files changed, (\d{1,7}) insertions\(\+\), (\d{1,7}) deletions/);
  const omega = find('package.json', /"@future-agi\/omega-core": "([\d.]{1,12})"/);

  const saved = (n) => {
    const all = shift(n).map((r) => resumeStats(r.events));
    return `${add(all.map((s) => s.resumes))} resumes, ${add(all.map((s) => s.skippedSteps))} finished steps skipped`;
  };
  const resumed = (id) => logLine(runs, id, (e) => e.event === 'night.resumed');
  const estimate = add(shift(2).flatMap((r) => r.batches).map((b) => src.json(`runs/${b.night}/batches/${b.id}.tirion.json`).usage?.session?.estimated_usd_micros ?? 0)) / 1e6;
  const refused = refusals(src);
  const ownPulls = ownRepairs(src);

  const start = [
    row('base', 'Commit the work started from', base, {
      scope: "seerr's develop branch as of 5 December 2026.", revision: `seerr ${base}`, how: 'logged by the crew when the first night started', from: [started, { url: commitUrl(base), label: `commit ${base}` }],
    }),
    row('final', 'Final commit', checks.final, {
      scope: 'In an open pull request inside our fork. Not merged, and not sent to seerr.', revision: `seerr ${short}`, how: 'git rev-parse HEAD',
      from: [{ file: `${FINAL}/commit.txt`, line: 1 }, { url: commitUrl(checks.final), label: `commit ${short}` }, { url: `${SEERR}/pull/5`, label: 'pull request #5' }],
    }),
    row('size', 'Size of the change', orNM(changed.ok, () => `${changed.got[0]} files, +${changed.got[1]} -${changed.got[2]} lines`), {
      scope: 'Tests and the lock file are included.', revision: `${base}..${short}`, how: `git diff --stat ${base} ${short}`, from: [changed],
    }),
    row('versions', 'Package versions', orNM(versions.every((v) => v.ok), () => `typeorm ${orm0} -> ${orm1}; sqlite3 ${driver0} -> better-sqlite3 ${driver1}`), {
      scope: 'TypeORM 1.x dropped the sqlite3 driver, so the driver had to change too.', revision: `${base} and ${short}`, how: 'git grep in package.json at both commits', from: [versions[0], versions[1]],
    }),
  ];
  const rows = [
    row('deprecated', 'Deprecated TypeORM uses', `${deprecations.plan.total ?? NM} -> ${left.every(Number.isInteger) ? add(left) : NM}`, {
      scope: "Counted in each batch's files when the batch landed. Not counted again on the final commit.", revision: `${base}..${lastOf(deprecations)}`, how: 'node crew/scout-deprecations.mjs',
      from: [find('runs/shift2-deprecations/plan.json', '"total"'), find('runs/shift2-deprecations/batches/b09.json', '"deprecatedLeft"')],
    }),
    row('batches', 'Batches landed in shift 2', `${counted['batches landed']} of ${counted['batches planned']}; ${counted['batches sent back at least once']} were sent back at least once`, {
      scope: 'All of shift 2, not only its six unattended hours. Shift 3 finished what the two refused batches left open.', revision: `${base}..${lastOf(runs[3])}`, how: 'npm run check-claims',
      from: [logLine(runs, 'shift2-deprecations', (e) => e.event === 'land.committed'), logLine(runs, 'shift2-behaviour', (e) => e.event === 'land.refused')],
    }),
    row('sessions', 'Tirion sessions', `${new Set(batches.map((b) => b.j.sessionId).filter(Boolean)).size} sessions for ${batches.length} batches`, {
      scope: 'A repair goes back to the session that made the edit. The batch table under "Migration impact" names each one.', revision: `${base}..${short}`, how: 'sessionId in runs/<night>/batches/<batch>.json',
      from: [find('runs/shift2-behaviour/batches/b02.json', '"sessionId"')],
    }),
    row('unattended', 'Unattended time', `${HOURS} hours; longest silence ${counted['longest silence in the 6 hours, minutes']} minutes, ${counted['watchdog restarts in the 6 hours']} watchdog restarts`, {
      scope: `Only ${sixHours.from.slice(0, 16).replace('T', ' ')} to ${sixHours.to.slice(11, 16)} UTC. The log shows that nothing restarted; that nobody stepped in is our own statement. Shift 2 had stops before and after, and shift 3 was supervised.`, revision: 'shift 2', how: 'npm run check-claims',
      from: [{ file: 'runs/shift2/night-shift.log', line: 76 }, { file: 'docs/shift2-stops.md' }],
    }),
    row('resumes2', 'Omega resumes, shift 2', saved(2), {
      scope: 'Counted from the logs afterwards. The shift 2 reports do not print it.', revision: 'shift 2', how: 'resumeStats() in crew/report.mjs', from: [resumed('shift2-deprecations'), resumed('shift2-sonar-bugs')],
    }),
    row('resumes3', 'Omega resumes, shift 3', saved(3), {
      scope: 'These stops were made by hand.', revision: 'shift 3', how: 'resumeStats() in crew/report.mjs', from: [resumed('shift3-behaviour')],
    }),
    row('retries', 'Repairs and retried model calls', [2, 3].map((n) => `shift ${n}: ${count(n, 'repair.done')} repairs, ${count(n, 'migrate.retryable')} retried calls`).join('; '), {
      scope: 'In a repair, Tirion works again because a check said no. A retried call is one that failed at the model provider.', revision: 'shifts 2 and 3', how: 'repair.done and migrate.retryable lines in the logs',
      from: [logLine(runs, 'shift2-behaviour', (e) => e.event === 'repair.done'), logLine(runs, 'shift3-behaviour', (e) => e.event === 'migrate.retryable')],
    }),
    row('refusals', 'SonarQube refusals that ended in a pass, inside a night', `${refused.filter((r) => r.pass).length} of ${refused.length}`, {
      scope: `Batches the quality gate refused in ${JUDGED.length} published nights. A scan that broke off is not counted. Tirion also repaired ${ownPulls} of our own pull requests that SonarQube refused, but outside a night: a person started each of those repairs.`,
      revision: 'all published nights', how: 'gate lines in the logs',
      from: [...refused.flatMap(refusalLinks), find(REPAIRS, BY_HAND)],
    }),
    row('planted', 'Bugs planted on purpose', `${counted['planted bugs caught']} of ${counted['planted bugs']} caught`, {
      scope: 'Ten hand-made bugs show where the checks are blind. This is not a detection rate. SonarQube scanned them on an earlier commit, 2daf5d86, all ten at once.', revision: `seerr ${short}`, how: 'node evaluation/planted-bugs.mjs', from: [find('runs/planted-bugs/results.md', 'caught'), find('runs/planted-bugs/README.md', 'on the earlier commit'), { file: 'evaluation/planted-bugs.json' }],
    }),
    row('cost', 'Cost', NM, {
      scope: `The spending ledger is not in the repo, so no published file proves the cost. Tirion's own price estimates for shift 2 add up to $${estimate.toFixed(2)}, which is not a bill.`,
      revision: 'shift 2', how: 'usage.session.estimated_usd_micros in runs/shift2-*/batches/*.tirion.json', from: [find('runs/shift2-behaviour/batches/b02.tirion.json', '"estimated_usd_micros"')],
    }),
    row('omega', 'Omega version', omega.got[0] ?? NM, { scope: 'The library that runs the nights.', revision: 'Landing Crew', how: 'package.json', from: [omega] }),
  ];
  return { base, start, rows };
}

function logLine(runs, id, test) {
  const event = runs.find((r) => r.id === id).events.find(test);
  return { file: `runs/${id}/log.jsonl`, line: event?.line, event };
}

// Each batch SonarQube refused in one night's log, at its last refusal, and the line of a later scan that passed it.
export function refusedIn(log) {
  const gate = readLog(log).filter((e) => e.event === 'gate.done' || (e.event === 'handoff' && e.from === 'gate' && e.to === 'migrator'));
  const no = gate.filter((e) => e.event === 'handoff' || e.reason?.startsWith('quality gate failed'));
  return [...Map.groupBy(no, (e) => e.batch).values()].map((l) => l.at(-1))
    .map((e) => ({ batch: e.batch, line: e.line, pass: gate.find((x) => x.line > e.line && x.batch === e.batch && x.status === 'OK')?.line }));
}

function refusals(src) {
  return JUDGED.flatMap((night) => refusedIn(src.text(`runs/${night}/log.jsonl`)).map((r) => ({ night, ...r })));
}

// The refusal, then the pass if there was one, so a reader can check both.
function refusalLinks(r) {
  const file = `runs/${r.night}/log.jsonl`;
  const refused = { file, line: r.line, label: `${r.night}/log.jsonl, line ${r.line}: refused` };
  return r.pass ? [refused, { file, line: r.pass, label: `line ${r.pass}: passed` }] : [refused];
}

// Our own pull requests that SonarQube refused and Tirion repaired, in sessions a person started.
function ownRepairs(src) {
  const part = src.text(REPAIRS).split(BY_HAND)[1]?.split('\n## ')[0] ?? '';
  return part.split('\n').filter((l) => l.startsWith('### PR #')).length || NM;
}

function plantedBugs(src) {
  const results = src.json('runs/planted-bugs/results.json');
  return src.json('evaluation/planted-bugs.json').map(({ id, file, bug }) => {
    const checks = results[id]?.checks;
    if (!checks) throw new Error(`no result for the planted bug ${id}`);
    return { id, file, bug, caughtBy: Object.keys(checks).filter((k) => checks[k].caught === true), source: link(src.find('runs/planted-bugs/results.json', `"${id}": {`)) };
  });
}

// What the app answered before the upgrade, after it and after Tirion's fix, as the night recorded it.
function answer(src, night, batch, id) {
  const file = `runs/${night}/batches/${batch}.json`;
  const b = src.json(file).behaviour?.find((x) => x.id === id) ?? {};
  return { id, where: b.seerrSource ?? NM, before: b.old ?? NM, after: b.new ?? NM, repaired: b.patched ?? NM, source: link(src.find(file, `"id": "${id}"`)) };
}

function humanEdits(src, runs) {
  const { find } = src;
  const refused = logLine(runs, 'shift3-behaviour', (e) => e.event === 'verify.fail' && e.reasons.some((r) => r.includes("'ignore'")));
  const slipped = logLine(runs, 'shift3-behaviour', (e) => e.event === 'land.committed' && e.batch === refused.event?.batch);
  const report = logLine(runs, 'shift3-behaviour', (e) => e.event === 'report.written');
  const edit = find(`${FACTS}/hand-edit.txt`, /^commit ([0-9a-f]{40})$/);
  const starts = src.text('runs/shift3/night-shift.log').split('\n').filter((l) => l.includes('watchdog: started')).length;
  const decided = decisions(src);
  return [
    { what: 'Took out an unsafe setting the crew had let through', detail: `Tirion had set invalidWhereValuesBehavior to "ignore" for the whole database, so a missing value could match any row. The Verifier refused it, but it landed in ${brief(slipped.event?.sha)} all the same, and the crew's report said ${report.event?.verdict ?? NM}. That verdict was wrong. A review of the final diff found the setting and it was removed by hand in ${brief(edit.got[0])}.`, sources: [edit, refused, slipped, report] },
    { what: 'Watched shift 3 and restarted it', detail: `Shift 3 was supervised from outside the crew. It was stopped and started again by hand ${starts - 1} times.`, sources: [find('runs/shift3/night-shift.log', 'the run before this one died')] },
    { what: 'Restarted shift 2 outside its six hours', detail: 'It stopped several times before and after them. Most restarts were made by hand, and the cause of five silent stops is still unknown.', sources: [find('docs/shift2-stops.md', '## After')] },
    { what: `Decided ${decided.length} answers`, detail: `${decided.map((h) => h.id).join(' and ')}: the old behaviour was already a bug, and a person decided that both must answer 400.`, sources: decided.map((h) => planLine(src, h.id)) },
    { what: 'Wrote the scenarios and the first proof patches', detail: "The scenarios were written by hand, and so were the patches that first proved the causes. The fixes that landed are Tirion's.", sources: [{ file: SCENARIOS }, find('docs/behaviour-findings.md', 'plus the fixes below')] },
    { what: 'Prepared the version bump', detail: 'The commit that raises the version numbers was made before the shift, and the shift copied it in. It changes package.json and the lock file only. No Tirion session is recorded for it.', sources: [find('shifts/shift2.json', 'cherry-pick'), find(`${FACTS}/bump-commit.txt`, 'files changed')] },
    { what: 'Started the final check', detail: 'A person started the last run of every check, in a fresh clone. It was not part of a night.', sources: [find(`${FINAL}/README.md`, 'Not a night run')] },
  ].map((h) => ({ ...h, sources: h.sources.map(link) }));
}

function risks(src, runs, planted) {
  const { find } = src;
  const missed = planted.filter((b) => !b.caughtBy.length);
  const untested = runs.flatMap((r) => r.batches).filter((b) => b.j.landed?.status === 'committed' && !Number.isInteger(b.j.verified?.tests?.exit));
  const inClass = find('README.md', /it concerns (\d{1,4} of \d{1,5}) changed lines/);
  return [
    { id: 'postgres', what: 'Postgres is untested', detail: 'All behaviour and database evidence comes from SQLite.', sources: [find('docs/behaviour-findings.md', 'Only SQLite was run')] },
    { id: 'missed', what: `${missed.length} planted bugs passed every check`, detail: missed.map((b) => b.bug).join(' '), sources: missed.map((b) => b.source) },
    { id: 'untested', what: `${untested.length} landed batches had no related test`, detail: `${untested.map((b) => `${b.night} ${b.id}`).join(', ')}. Types, lint and the full suite ran, but no test aims at these files.`, sources: untested.map((b) => find(`runs/${b.night}/batches/${b.id}.json`, 'no related tests')) },
    { id: 'coverage', what: 'Coverage can look better than it is', detail: `Node counts the functions of a class as covered even when no test creates that class. Here that concerns ${inClass.got[0] ?? NM} changed lines.`, sources: [inClass] },
    { id: 'scenarios', what: 'Only the scenarios we thought of', detail: 'A route without a scenario was checked by types, lint, tests and SonarQube only.', sources: [{ file: SCENARIOS }] },
  ].map((r) => ({ ...r, sources: r.sources.map((s) => (s.url ? s : link(s))) }));
}

// Route or job -> the entities its file imports -> the scenario that checks it.
function impactMap(src, runs, base) {
  const imports = Map.groupBy(src.text(`${FACTS}/entity-imports.txt`).split('\n').slice(1).filter(Boolean).map((l) => l.split(':')), (p) => p[1]);
  const landed = runs.flatMap((r) => r.batches).filter((b) => b.j.landed?.status === 'committed');
  return scenarios.map((s) => {
    const [file, line] = s.seerrSource.split(' ')[0].split(':');
    const own = /^server\/entity\/(\w{1,40})\.ts$/.exec(file)?.[1];
    const fix = landed.findLast((b) => b.hits.some((h) => h.id === s.id));
    const at = src.find(SCENARIOS, s.id.startsWith('user-list-') ? 'user-list-' : `'${s.id}'`);
    // the request is written where the scenario is defined, or in its own run()
    const request = /'(GET|POST|DELETE)', [`']([^`']{1,120})[`']/.exec(src.text(SCENARIOS).split('\n')[at.line - 1] + s.run);
    return {
      id: s.id, file,
      route: request ? `${request[1]} ${request[2].replace(/\$\{s\}/, s.id.split('-').at(-1))}` : null,
      entities: own ? [own] : [...new Set((imports.get(file) ?? []).map((p) => p[3].split('/').at(-1)))],
      result: mapResult(s, fix), changed: Boolean(fix) || Boolean(s.constructed),
      check: fileUrl(at.file, at.line),
      code: file.includes('*') ? null : `${SEERR}/blob/${base}/${file}${line ? `#L${line}` : ''}`,
      fix: fix ? { label: `${fix.night} ${fix.id}`, url: commitUrl(fix.j.landed.sha) } : null,
    };
  });
}

function mapResult(scenario, fix) {
  if (scenario.constructed) return 'may differ: seerr never does this';
  if (!fix) return 'same as before';
  return scenario.decided ? `now ${scenario.decided.status}, decided by a person` : 'changed, then repaired';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = certificate();
  const out = new URL('../docs/certificate/', import.meta.url);
  mkdirSync(out, { recursive: true });
  const { replay: nightsToPlay, ...published } = data;
  writeFileSync(new URL('seerr-typeorm.json', out), `${JSON.stringify(published, null, 2)}\n`);
  const page = renderPage(data, { css: fromRepo('crew/certificate.css') });
  writeFileSync(new URL('index.html', out), page);
  console.log(`${data.verdict}\n${data.claims.length} claims, ${nightsToPlay.length} nights to replay, page of ${Math.round(page.length / 1024)} KB`);
  console.log(`Not measured: ${data.claims.filter((c) => c.result.includes(NM)).map((c) => c.what).join(', ') || 'nothing'}`);
}
