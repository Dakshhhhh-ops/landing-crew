// Puts the data into the morning page, index.html, from the published logs and reports in runs/.
// node docs/morning/build.mjs          writes the data into docs/morning/index.html
// node docs/morning/build.mjs --check  fails when the page's data is not what the logs give
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8').replaceAll('\r\n', '\n');

// `expect` is what docs/three-runs.md publishes; the build stops when the logs give anything else.
const NIGHTS = [
  { id: 'run-1', name: 'Run 1', shift: 'shift2', from: 76, to: 403, expect: { landed: 16, out: 0, refused: 1, length: '8 h 4 min' } },
  { id: 'run-2', name: 'Run 2', shift: 'shift8', expect: { landed: 9, out: 5, refused: 2, length: '4 h 20 min' } },
  { id: 'run-3', name: 'Run 3', shift: 'shift9', expect: { landed: 3, out: 7, refused: 12, length: '6 h 30 min' } },
];
const EXPECT_TOTAL = { landed: 28, out: 12, refused: 15 };

const WHY = [
  [/^edited a file outside/, 'It edited a file outside its batch'],
  [/^diff guard/, 'It added a banned shortcut, such as "any" or a switched-off lint rule'],
  [/^tsc/, 'The code did not compile'],
  [/^lint failed/, 'It broke a lint rule'],
  [/^still broken/, 'The problem it had to fix was still there'],
  [/^no test runs/, 'No test ran the changed lines'],
  [/^tests failed/, 'Tests failed'],
];
const why = (reason) => WHY.find(([pattern]) => pattern.test(reason))?.[1] ?? 'Another check failed';

const field = (line, name) => new RegExp(String.raw`\b${name}=(\S+)`).exec(line)?.[1];
/** The log cuts lines at 600 characters, so a list may have no closing bracket. */
const list = (line, name) => {
  const start = line.indexOf(`${name}=[`);
  if (start < 0) return [];
  const body = line.slice(start + name.length + 2);
  return [...body.split('"] ')[0].matchAll(/"((?:[^"\\]|\\.)*)(?:"|$)/g)].map((m) => m[1]).filter(Boolean);
};
const tidy = (text) => {
  const flat = text.replaceAll(/\\r|\\n/g, ' ').replaceAll('\\\\', '\\').replaceAll(String.raw`\"`, '"').replaceAll(/-{5,}/g, ' ').replaceAll(/C:\\\S*\\seerr\\/g, '').replaceAll(/\s+/g, ' ').trim();
  return flat.length > 240 ? `${flat.slice(0, 240)}...` : flat;
};
const coverage = (text) => {
  const m = /new_coverage ([\d.]+) \(limit (\d+)\)/.exec(text);
  return m && { got: Number(m[1]), limit: Number(m[2]) };
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const started = (line, batch) => {
  batch.files = list(line, 'files');
  const attempt = Number(field(line, 'attempt'));
  const model = field(line, 'model');
  if (attempt === 1) return ['work', `Tirion starts, model ${model}`];
  const same = field(line, 'resume') === batch.session ? 'in the same session' : 'in a new session';
  return ['work', `Tirion tries again ${same}, attempt ${attempt}, model ${model}`];
};
const sentBack = (line) => {
  const reasons = list(line, 'reasons');
  const more = reasons.length > 1 ? ` (and ${reasons.length - 1} more on this line)` : '';
  return ['back', `Our Verifier sent it back. ${why(reasons[0])}: ${tidy(reasons[0])}${more}`];
};
const committed = (line, batch) => {
  batch.commit = field(line, 'sha');
  return ['commit', `Committed as ${batch.commit.slice(0, 8)}`];
};
const refused = (line, batch) => {
  batch.outcome = 'refused';
  batch.why = why(list(line, 'reasons')[0]);
  return ['refused', `Refused by our own checks, nothing committed. ${batch.why}`];
};
const judged = (line, batch) => {
  if (field(line, 'status') === 'OK') {
    batch.outcome = 'landed';
    const issues = Number(field(line, 'issues'));
    return ['landed', `SonarQube passed it with ${plural(issues, 'open issue')}. It stays`];
  }
  const cover = coverage(line);
  assert(cover, `a SonarQube answer this script cannot read: ${line}`);
  batch.outcome = 'out';
  batch.why = `SonarQube: too little of the new code was tested (limit ${cover.limit}%)`;
  if (batch.coverage.at(-1)?.got !== cover.got) batch.coverage.push(cover);
  return ['out', `Taken out again. SonarQube saw ${cover.got}% of the new code tested, the limit is ${cover.limit}%`];
};
const askedAgain = (line, batch) => {
  const cover = coverage(line);
  if (cover) batch.coverage.push(cover);
  return ['sonar-no', cover ? `SonarQube refused it: ${cover.got}% of the new code tested, the limit is ${cover.limit}%` : `SonarQube refused it: ${tidy(line.split(': ').slice(1).join(': '))}`];
};
const READERS = {
  'migrate.started': started,
  'migrate.session': (line, batch) => { batch.session = field(line, 'session'); },
  'migrate.done': () => ['done', 'Tirion hands over its change'],
  'repair.done': () => ['done', 'Tirion hands over its repair'],
  'verify.not-tested': () => ['note', 'No related test exists, so no test was run'],
  'verify.fail': sentBack,
  'verify.pass': () => ['pass', 'Our Verifier passed it'],
  'land.committed': committed,
  'land.refused': refused,
  'gate.started': () => ['gate', 'SonarQube scans it'],
  'gate.done': judged,
};

const newBatch = (step, id) => ({ key: `${step}/${id}`, step, id, task: 'not measured', files: [], session: null, commit: null, coverage: [], untested: false, outcome: 'open', why: null, events: [] });

const readLine = (state, line, number) => {
  const step = /^\S+ ([a-z-]+): started$/.exec(line);
  if (step && step[1] !== 'watchdog') { state.step = step[1]; if (number >= state.from) state.steps.add(step[1]); }
  const scout = /handoff scout -> migrator (b\d+): (.+)$/.exec(line);
  const back = /handoff gate -> migrator (b\d+): /.exec(line);
  const id = / handoff \S+ -> \S+ (b\d+): /.exec(line)?.[1] ?? field(line, 'batch');
  if (!id) return;
  const key = `${state.step}/${id}`;
  if (!state.batches.has(key)) state.batches.set(key, newBatch(state.step, id));
  const batch = state.batches.get(key);
  if (scout) batch.task = scout[2];
  if (line.includes(' handoff verifier -> lander ')) batch.untested = line.includes('no related tests');
  const reader = back ? askedAgain : READERS[line.split(' ')[1]];
  const event = reader?.(line, batch);
  if (event && number >= state.from) batch.events.push({ t: Date.parse(line.split(' ')[0]), line: number, kind: event[0], text: event[1] });
};

const report = (shift, step) => {
  const path = `runs/${shift}-${step}/morning-report.md`;
  if (!existsSync(new URL(path, ROOT))) return { step, path: null, verdict: null, decisions: [], proven: [], notProven: [] };
  const text = read(path);
  const section = (...names) => {
    const at = text.split('\n## ').find((part) => names.some((name) => part.startsWith(`${name}\n`)));
    return (at ?? '').split('\n').filter((l) => l.startsWith('- ')).map((l) => l.replace(/^- (\[ \] )?/, '').replaceAll('`', ''));
  };
  return { step, path, verdict: text.split('\n')[0].replace(/^# /, ''), decisions: section('Your decision', 'Needs your decision'), proven: section('Proven'), notProven: section('Not proven') };
};

/** One decision from each report that is not ready, latest step first, then their second ones, up to three. */
const firstThree = (reports) => {
  const open = reports.filter((r) => r.verdict && !r.verdict.startsWith('READY')).reverse();
  const rounds = [0, 1, 2].flatMap((i) => open.filter((r) => r.decisions[i]).map((r) => ({ step: r.step, path: r.path, text: r.decisions[i] })));
  return rounds.slice(0, 3);
};

const tally = (items) => {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count);
};
const lengthOf = (ms) => `${Math.floor(ms / 3_600_000)} h ${Math.floor(ms / 60_000) % 60} min`;

const buildNight = (night, index, lessons) => {
  const log = `runs/${night.shift}/night-shift.log`;
  const lines = read(log).trimEnd().split('\n');
  const from = night.from ?? 1;
  const to = night.to ?? lines.length;
  const state = { from, step: null, steps: new Set(), batches: new Map() };
  lines.slice(0, to).forEach((line, i) => readLine(state, line, i + 1));
  const time = (number) => Date.parse(lines[number - 1].split(' ')[0]);
  const batches = [...state.batches.values()].filter((b) => b.events.length);
  const count = (outcome) => batches.filter((b) => b.outcome === outcome).length;
  const counts = { landed: count('landed'), out: count('out'), refused: count('refused') };
  const length = lengthOf(time(to) - time(from));
  assert.deepEqual({ ...counts, length }, night.expect, night.name);
  const reports = [...new Set(batches.map((b) => b.step))].map((step) => report(night.shift, step));
  const back = batches.flatMap((b) => b.events).filter((e) => e.kind === 'back').length;
  return {
    id: night.id, name: night.name, log, from, to, start: time(from), end: time(to), length, counts, open: count('open'), sentBack: back,
    model: [...new Set(lines.slice(from - 1, to).filter((l) => l.includes(' migrate.started ')).map((l) => field(l, 'model')))],
    lesson: lessons[index], reports, decisions: firstThree(reports), wrong: tally(batches.filter((b) => b.why).map((b) => b.why)), batches,
  };
};

export const build = () => {
  const row = read('docs/three-runs.md').split('\n').find((l) => l.startsWith('| What it shows |'));
  const lessons = row.split('|').slice(2, 5).map((cell) => cell.trim());
  assert.equal(lessons.filter(Boolean).length, 3);
  const nights = NIGHTS.map((night, i) => buildNight(night, i, lessons));
  const sum = (key) => nights.reduce((n, night) => n + night.counts[key], 0);
  const total = { landed: sum('landed'), out: sum('out'), refused: sum('refused') };
  assert.deepEqual(total, EXPECT_TOTAL);
  return { total, open: nights.reduce((n, night) => n + night.open, 0), wrong: tally(nights.flatMap((n) => n.batches).filter((b) => b.why).map((b) => b.why)), nights };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const target = new URL('index.html', import.meta.url);
  const data = build();
  const page = readFileSync(target, 'utf8').replaceAll('\r\n', '\n');
  const { landed, out, refused: stopped } = data.total;
  const totals = [`${landed} landed.`, `${out} taken out.`, `${stopped} refused.`].map((text) => `<span>${text}</span>`).join(' ');
  const json = JSON.stringify(data, null, 1).replaceAll('<', String.raw`\u003c`);
  const made = page
    .replace(/<!-- totals -->.*<!-- \/totals -->/, () => `<!-- totals -->${totals}<!-- /totals -->`)
    .replace(/(<script type="application\/json" id="data">)[^<]*/, (_, tag) => `${tag}\n${json}\n`);
  assert(made.includes(totals) && made.includes(json), 'index.html has lost the places for the data');
  if (process.argv.includes('--check')) assert(made === page, 'index.html is not what the logs give: run node docs/morning/build.mjs');
  else writeFileSync(target, made);
  for (const night of data.nights) console.log(night.name, night.length, JSON.stringify(night.counts), `open ${night.open}, sent back ${night.sentBack}`);
  console.log('Total', JSON.stringify(data.total));
}
