import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { checkRoutes, impactMap } from './impact.mjs';
import { renderReport, resumeStats } from './report.mjs';

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const at = (min) => new Date(Date.UTC(2026, 11, 18, 20, min)).toISOString();
const ev = (min, event, data = {}) => ({ ts: at(min), event, ...data });
const planOf = (...ids) => ({ pkg: 'typeorm', total: ids.length * 2, batches: ids.map((id) => ({ id, files: [`src/${id}.ts`], hits: [{}, {}] })) });
const good = (id, more = {}) => ({
  id, attempts: 1, sessionId: `sess_${id}`,
  modelsTried: [{ model: 'm1', outcome: 'ok' }],
  migrated: { exit: 0, usage: { input: 1000, output: 50 } },
  verified: { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: { files: ['x.test.ts'], exit: 0 } },
  sonar: { status: 'OK', issues: 0, rounds: 1, dashboardUrl: 'https://sonarcloud.io/p?id=x' },
  behaviour: [{ id: 'null-where', seerrSource: 'server/a.ts:1', kind: 'query', old: [1], new: [], patched: [1] }],
  landed: { status: 'committed', sha: SHA },
  ...more,
});
const events = [ev(0, 'night.started', { head: 'a60e1da6' }), ev(20, 'land.committed', { batch: 'b01' }), ev(40, 'land.committed', { batch: 'b02' }), ev(50, 'tests.full', { status: 'passed', exit: 0 })];
const render = (journals, more = {}) => renderReport({ night: 'n', plan: planOf('b01', 'b02'), journals, events, meta: { repoUrl: 'https://user:secret@github.com/o/r.git' }, ...more });
const firstLine = (r) => r.markdown.split('\n')[0];

test('a good night is ready, with links, evidence and numbers', () => {
  const r = render([good('b01'), good('b02')]);
  assert.match(firstLine(r), /^# READY FOR REVIEW: all 2 batches landed/);
  assert.equal(r.summary.verdict, 'READY FOR REVIEW');
  assert.ok(r.markdown.includes(`[\`a1b2c3d4\`](<https://github.com/o/r/commit/${SHA}>)`));
  assert.ok(!r.markdown.includes('secret'));
  assert.match(r.markdown, /Nothing beyond normal code review/);
  assert.match(r.markdown, /Planned deprecated uses \| 4 \| 0 \|/);
  assert.match(r.markdown, /Tirion tokens: 2,100,/);
  assert.match(r.markdown, /2 different or incomplete, 0 unresolved/);
  const order = ['Do this first', 'The night, hour by hour (UTC)', 'Proven', 'Not proven', 'Your decision', 'Landed', 'Not landed', 'Behaviour differences', 'Quality gate (SonarQube)', 'Before and after', 'The night', 'Handoffs', 'How the verdict is decided'];
  assert.deepEqual(r.markdown.match(/^## .*/gm).map((h) => h.slice(3)), order);
});

test('the three boxes summarize recorded proof, gaps, decisions, cost and time', () => {
  const r = render([
    good('b01'),
    good('b02', { verified: { ok: true, tscErrors: 0, deprecatedLeft: 0, tests: null }, behaviour: undefined, sonar: undefined }),
    { id: 'b03', attempts: 1, landed: { status: 'refused', reasons: ['needs review'] } },
  ], {
    plan: planOf('b01', 'b02', 'b03'),
    events: [ev(0, 'night.started'), ev(20, 'land.committed', { batch: 'b01' }), ev(40, 'land.committed', { batch: 'b02' }), ev(50, 'tests.full', { status: 'passed', exit: 0 })],
    meta: { usd: 1.2, usdOpen: 0.3 },
  });
  assert.deepEqual(r.boxes.proven, [
    '- 2 batches landed with 0 TypeScript errors on record',
    '- 1 batch landed with their related tests passing',
    '- 1 batch passed the SonarQube gate',
    '- The full test suite passed on the final commit',
    '- 1 behaviour difference fixed',
  ]);
  assert.ok(r.boxes.notProven.includes('- 1 batch refused'));
  assert.ok(r.boxes.notProven.some((line) => line.includes('landed without a test run: b02')));
  assert.ok(r.boxes.notProven.some((line) => line.includes('landed without a behaviour comparison: b02')));
  assert.ok(r.boxes.decisions.some((line) => line.includes('b02: landed without a test run')));
  const manyDecisions = render([], { plan: { batches: [], needsHuman: Array.from({ length: 7 }, (_, i) => ({ id: `check-${i}` })) } });
  assert.ok(manyDecisions.boxes.decisions.length > 6);
  assert.ok(manyDecisions.boxes.decisions.every((line) => !line.startsWith('<')));
  assert.match(r.markdown, /Time worked: \*\*50 min 0 s\*\*\. Cost: \*\*\$1\.20\*\* \(up to \$0\.30 more for runs that were cut off\)/);

  const withoutCost = render([good('b01')]);
  assert.match(withoutCost.markdown, /Time worked:/);
  assert.doesNotMatch(withoutCost.markdown, /Cost:/);
});

test('a mixed night is not ready and tool output cannot break the markdown', () => {
  const r = render([
    good('b01', { attempts: 3, modelsTried: [{ model: 'm1', outcome: 'quota' }, { model: 'm2', outcome: 'ok' }], behaviour: [{ id: 'join', old: 1, new: 2 }] }),
    { id: 'b02', attempts: 1, verified: { ok: false, reasons: ['diff guard: // @ts-ignore `x` </details>\n# READY', 'tsc: 3 errors'] }, landed: { status: 'refused', reasons: ['diff guard: // @ts-ignore `x` </details>\n# READY', 'tsc: 3 errors'] } },
    { id: 'b03', attempts: 1, landed: { status: 'deferred', reasons: ['waiting for quota'], retryAt: at(600) } },
  ], { plan: planOf('b01', 'b02', 'b03') });
  assert.match(firstLine(r), /^# NOT READY: 1 batch deferred; 1 batch refused$/);
  assert.ok(r.markdown.includes('**Refused** b02 (2 deprecated uses): it used a shortcut the crew does not allow; the code does not compile (b02 3 TypeScript errors).'));
  assert.ok(r.markdown.includes("`diff guard: // @ts-ignore 'x' </details> # READY`<br>`tsc: 3 errors`"));
  assert.match(r.markdown, /\*\*Deferred\*\* b03 .*`waiting for quota`; retry at `2026-12-19T06:00/);
  assert.match(r.markdown, /is the new behaviour of `join` acceptable/);
  assert.match(r.markdown, /Extra attempts: 2\. Model switches: 1 \(recorded for 1 of 3 batches tried\)/);
  assert.ok(r.summary.reasons.includes('1 behaviour difference unresolved'));
});

test('batches not reached before the stop time are named once, with the stop time; other deferred batches read as before', () => {
  const notReached = (id) => ({ id, attempts: 0, migrated: { stop: { status: 'deferred', reasons: ['stop time reached'] } }, landed: { status: 'deferred', reasons: ['stop time reached'] } });
  const r = render([good('b01'), notReached('b02'), notReached('b03')], { plan: planOf('b01', 'b02', 'b03'), meta: { stopAt: at(45) } });
  assert.match(r.markdown, /^Stopped on time at 2026-12-18 20:45 UTC: the crew took no new batch after that\. Not reached: b02, b03\.$/m);
  assert.match(firstLine(r), /^# NOT READY: 2 of 3 batches not reached before the stop time$/);
  assert.deepEqual(r.boxes.decisions, ['- [ ] b02, b03: not reached before the stop time. Run the same command again with more hours?']);
  assert.match(r.markdown, /^- \*\*Deferred\*\* b02, b03 \(4 deprecated uses\): not reached before the stop time\.$/m);
  assert.doesNotMatch(r.markdown, /let it retry|retry time not recorded/);
  assert.equal(r.summary.deferred, 2);
  assert.doesNotMatch(render([good('b01'), notReached('b02'), notReached('b03')], { plan: planOf('b01', 'b02', 'b03'), meta: {} }).markdown, /Stopped on time at/);

  const ordinary = [good('b01'), { id: 'b02', attempts: 1, landed: { status: 'deferred', reasons: ['waiting for quota'], retryAt: at(600) } }];
  const plain = render(ordinary);
  assert.equal(render(ordinary, { meta: { repoUrl: 'https://user:secret@github.com/o/r.git', stopAt: at(45) } }).markdown, plain.markdown, 'a stop time alone changes nothing');
  assert.match(firstLine(plain), /^# NOT READY: 1 batch deferred/);
  assert.ok(plain.boxes.decisions.includes('- [ ] b02: let it retry at `2026-12-19T06:00:00.000Z`, or take it over?'));
  assert.doesNotMatch(plain.markdown, /stop time|Stopped on time/);
});

test('a stopped night shows the true causes and never invents numbers', () => {
  const unchanged = { verified: { ok: false, reasons: ['Tirion changed nothing', '2 deprecated uses still in the batch files'] }, landed: { status: 'refused', reasons: ['Tirion changed nothing', '2 deprecated uses still in the batch files'] } };
  const r = render([{ id: 'b01', attempts: 1, ...unchanged }, { id: 'b02', attempts: 1, ...unchanged }, { id: 'b03', attempts: 1 }], {
    plan: planOf('b01', 'b02', 'b03', 'b04'),
    meta: undefined,
    events: [
      ev(0, 'migrate.done', { batch: 'b01', exit: 1, stderr: 'limit: 20, model: gemini-3.6-flash, requests per day limit exceeded, ask for more quota' }),
      ev(1, 'migrate.done', { batch: 'b02', exit: 3221225725, stderr: "thread has overflowed its stack\n\u001b[?25h" }),
      ev(2, 'migrate.started', { batch: 'b03' }),
    ],
  });
  assert.match(firstLine(r), /^# NOTHING LANDED: /);
  assert.match(r.markdown, /\*\*Refused\*\* b01 .*daily quota ran out \(`gemini-3.6-flash`, limit 20 requests\)\./);
  assert.match(r.markdown, /\*\*Refused\*\* b02 .*Tirion crashed with a stack overflow\./);
  assert.match(r.markdown, /\*\*Unfinished\*\* b03 .*stopped during migration\./);
  assert.match(r.markdown, /\*\*Not started\*\* b04/);
  assert.match(r.markdown, /Tirion tokens: not measured/);
  assert.match(r.markdown, /Model switches: not measured/);
  assert.doesNotMatch(r.markdown, /changed nothing/);
});

test('no plan, journals or events still renders', () => {
  const r = renderReport({ night: 'n', plan: null });
  assert.match(firstLine(r), /^# NOTHING LANDED: no batches were planned$/);
  assert.equal(r.summary.activeMs, null);
});

test('READY needs a gate that ran, proof, and every batch finished', () => {
  const bad = {
    skipped: { sonar: { status: 'SKIPPED', reason: 'no token', issues: 0 } },
    'no gate': { sonar: undefined },
    'failed gate': { sonar: { status: 'ERROR', issues: 2 } },
    'no verification': { verified: undefined },
    'stopped before landing': { landed: undefined },
    'open behaviour difference': { behaviour: [{ id: 'x', old: 1, new: 2, patched: 2 }] },
  };
  for (const [name, change] of Object.entries(bad)) {
    assert.equal(render([good('b01'), good('b02', change)]).summary.verdict, 'NOT READY', name);
  }
  assert.match(render([good('b01'), good('b02', bad.skipped)]).markdown, /- b02: \*\*skipped\*\*, issues: not measured, rounds: not measured, `no token`/);
});

test('a behaviour decision links to its reproduction when there is one', () => {
  const open = { behaviour: [{ id: 'join', old: 1, new: 2 }] };
  const r = render([good('b01', open), good('b02')], { reproductions: { join: '../out/join.md' } });
  assert.ok(r.boxes.decisions.includes('- [ ] b01: is the new behaviour of `join` acceptable? How to check it: [join.md](<../out/join.md>)'));
  assert.ok(render([good('b01', open), good('b02')]).boxes.decisions.includes('- [ ] b01: is the new behaviour of `join` acceptable?'));
});

test('missing tests and behaviour checks are shown for a decision, not passed', () => {
  const r = render([good('b01'), good('b02', { verified: { ok: true, tscErrors: 0, deprecatedLeft: 0, tests: null }, behaviour: undefined })]);
  assert.equal(r.summary.verdict, 'READY FOR REVIEW');
  assert.match(r.markdown, /- \[ \] b02: landed without a test run/);
  assert.match(r.markdown, /tests: not measured, SonarQube: passed, behaviour: not measured/);
});

test('tests that passed only when run again are shown for a decision and never count as proof', () => {
  const flaky = good('b02', { verified: { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: { files: ['src/b02.test.ts'], exit: 0, unstable: true, firstFailure: 'exit 1: boom' } } });
  const r = render([good('b01'), flaky]);
  assert.equal(r.summary.verdict, render([good('b01'), good('b02')]).summary.verdict);
  assert.ok(r.boxes.proven.includes('- 1 batch landed with their related tests passing'));
  assert.ok(r.boxes.notProven.includes('- 1 batch landed with related tests that failed once and passed when run again: b02'));
  assert.ok(r.boxes.decisions.includes('- [ ] b02: `src/b02.test.ts` failed once and passed when run again. Is the test unstable, or is it the change?'));
});

test('tests that passed only when run again in a SonarQube repair are listed for the batch too', () => {
  const r = render([good('b01'), good('b02', { unstableRepairs: [{ files: ['src/b02.test.ts'], firstFailure: 'exit 1: boom' }] })]);
  assert.ok(r.boxes.proven.includes('- 1 batch landed with their related tests passing'));
  assert.ok(r.boxes.notProven.includes('- 1 batch landed with related tests that failed once and passed when run again: b02'));
  assert.ok(r.boxes.decisions.includes('- [ ] b02: `src/b02.test.ts` failed once and passed when run again. Is the test unstable, or is it the change?'));
});

test('tests that did not finish in time are not blamed on the change, and never land', () => {
  const stopped = { verified: { ok: false, reasons: ['tests did not finish'], tests: { files: ['src/b02.test.ts'], exit: null, unfinished: true } }, landed: { status: 'refused', reasons: ['tests did not finish'] } };
  const r = render([good('b01'), { id: 'b02', attempts: 1, ...stopped }]);
  assert.equal(r.summary.verdict, 'NOT READY');
  assert.ok(r.boxes.notProven.includes('- 1 batch refused because the related tests did not finish in time, which says nothing about the change: b02'));
  assert.ok(r.boxes.decisions.some((line) => line.startsWith('- [ ] b02: the related tests did not finish in time, twice')));
  assert.ok(!r.boxes.decisions.some((line) => line.includes('migrate by hand')));
});

test('a paused night does not count its gaps as unattended work', () => {
  const r = render([good('b01'), good('b02')], { events: [
    ev(0, 'night.started'), ev(30, 'checkpoint'), // 30 min of work, then killed
    ev(50, 'night.resumed'), ev(60, 'checkpoint'), // 20 min down, 10 min of work
    ev(360, 'checkpoint'), ev(380, 'night.finished', { status: 'succeeded' }), // 5 h of silence, 20 min of work
    ev(500, 'night.resumed'),
  ] });
  assert.equal(r.summary.activeMs, 60 * 60_000);
  assert.match(r.markdown, /\*\*1 h 0 min\*\* active\. Not counted: 7 h 20 min in 3 gaps/);
  assert.match(r.markdown, /Resumes: 2 \(1 after a kill or crash/);
});

test('a batch with no related tests reads as not tested, and the full suite decides the verdict', () => {
  const b02 = good('b02', { verified: { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: { files: [], exit: null, reason: 'no related tests' } } });
  const r = render([good('b01'), b02]);
  assert.equal(r.summary.verdict, 'READY FOR REVIEW');
  assert.match(r.markdown, /tests: \*\*not tested\*\* \(`no related tests`\)/);
  assert.match(r.markdown, /b02: landed without a test run \(no related tests\)/);
  assert.match(r.markdown, /\| Full test suite \| not measured \| passed \|/);

  const failed = render([good('b01'), b02], { events: [...events, ev(60, 'tests.full', { status: 'failed', exit: 1 })] });
  assert.match(firstLine(failed), /^# NOT READY: the full test suite failed/);
  const stale = render([good('b01'), b02], { events: [...events, ev(60, 'land.committed', { batch: 'b02' })] });
  assert.match(stale.markdown, /the full test suite was not run/, 'a run from before the last commit does not count');
});

test('SonarQube numbers for the project, before and after, and not measured when missing', () => {
  const sonar = { before: { bugs: '392', coverage: '0.0' }, after: { main: { bugs: '392', coverage: '0.0' }, pullRequest: 5, pr: { bugs: '0', coverage: '57.6' } } };
  const r = render([good('b01'), good('b02')], { meta: { sonar } });
  assert.match(r.markdown, /\| SonarQube bugs \| main: 392 \| main: 392; PR #5: 0 \|/);
  assert.match(r.markdown, /\| Coverage % \(SonarQube\) \| main: 0\.0 \| main: 0\.0; PR #5: 57\.6 \|/);
  assert.match(r.markdown, /\| SonarQube vulnerabilities \| main: not measured \| main: not measured; PR #5: not measured \|/);
  assert.match(render([good('b01')]).markdown, /\| SonarQube open issues \| main: not measured \| main: not measured \|/);
});

test('a Skeptic difference blocks READY and asks for a decision; finding nothing proves nothing; not run is a gap', () => {
  const diff = { id: 'skeptic-2', why: 'an empty quota', requests: [{ method: 'POST', url: '/request', user: 2 }], before: 'result.0.status = 201', after: 'result.0.status = 500' };
  const done = (counterexamples) => ({ meta: { skeptic: { status: 'done', model: 'gemini-a-flash', tried: 8, refusedBefore: 6, counterexamples } } });
  const found = render([good('b01'), good('b02')], done([diff]));
  assert.match(firstLine(found), /^# NOT READY: 1 Skeptic difference unexplained$/);
  assert.match(found.markdown, /## Skeptic\n8 attempts by `gemini-a-flash`, 6 refused by the app before the change too, 1 answered differently\./);
  assert.match(found.markdown, /- `skeptic-2` `POST \/request \(user 2\)`: `an empty quota`<br>before `result\.0\.status = 201`, after `result\.0\.status = 500`/);
  assert.ok(found.boxes.decisions.includes('- [ ] Skeptic `skeptic-2`: `POST /request (user 2)` answered `result.0.status = 201` before and `result.0.status = 500` after. Is that intended?'));

  const nothing = render([good('b01'), good('b02')], done([]));
  assert.equal(nothing.summary.verdict, 'READY FOR REVIEW');
  assert.ok(!nothing.boxes.proven.some((line) => line.includes('Skeptic')), 'finding nothing is no proof');
  assert.match(nothing.markdown, /0 answered differently\. Requests it did not try are not covered\./);

  const notRun = render([good('b01'), good('b02')], { meta: { skeptic: { status: 'not run', reason: 'gemini-a-flash: quota' } } });
  assert.match(notRun.markdown, /## Skeptic\nNot run: `gemini-a-flash: quota`\./);
  assert.ok(notRun.boxes.notProven.includes('- The Skeptic did not run: `gemini-a-flash: quota`'));
  assert.doesNotMatch(render([good('b01'), good('b02')]).markdown, /Skeptic/, 'without --skeptic the report does not change');
});

test('routes the changed files reach that no scenario checks are listed closest first, with a question per file', () => {
  const ts = createRequire(import.meta.url)('typescript');
  const puts = Array.from({ length: 10 }, (_, i) => `userRoutes.put('/p${i}', (_req, res) => res.end());`);
  const map = impactMap(ts, {
    'server/lib/db.ts': "import { DataSource } from 'fakeorm';\nexport const db = new DataSource();\n",
    'server/routes/user.ts': [
      "import { Router } from 'express';",
      "import { db } from '../lib/db';",
      'export const userRoutes = Router();',
      "userRoutes.get('/:id', (_req, res) => res.json(db));",
      "userRoutes.delete('/:id', (_req, res) => res.json(db));",
      ...puts,
    ].join('\n'),
    'server/routes/status.ts': "import { Router } from 'express';\nimport { db } from '../lib/db';\nexport const statusRoutes = Router();\nstatusRoutes.get('/status', (_req, res) => res.json(db));\n",
    'server/index.ts': "import express from 'express';\nimport { userRoutes } from './routes/user';\nimport { statusRoutes } from './routes/status';\nconst app = express();\napp.use('/api/v1/user', userRoutes);\napp.use('/api/v1', statusRoutes);\n",
  }, 'fakeorm');
  const impact = checkRoutes(map, [{ id: 'get-user', requests: [{ method: 'GET', url: '/user/1' }] }]);
  const plan = { pkg: 'fakeorm', batches: [{ id: 'b01', files: ['server/lib/db.ts'] }, { id: 'b02', files: ['server/routes/user.ts'] }] };
  const r = render([good('b01'), good('b02')], { plan, impact });
  const section = r.markdown.split('## Not checked\n')[1].split('\n## ')[0];
  assert.deepEqual(section.split('\n\n')[1].split('\n'), ['- `server/routes/user.ts` (b02): 11 routes', '- `server/lib/db.ts` (b01): 12 routes']);
  const lines = section.split('<details>')[1].split('\n').filter((line) => line.startsWith('- '));
  assert.equal(lines.length, 11);
  assert.equal(lines[0], '- `DELETE /api/v1/user/:id` `server/routes/user.ts:5`, in `server/routes/user.ts` (b02)');
  assert.equal(lines[10], '- and 2 more');
  assert.ok(!lines.some((line) => line.includes('GET /api/v1/user/:id')), 'a checked route is not listed');
  assert.ok(!lines.some((line) => line.includes('/status')), 'a route reached only through b01 comes after those of b02');
  assert.ok(r.boxes.decisions.includes('- [ ] b02 changed `server/routes/user.ts`; nobody checked `DELETE /api/v1/user/:id` or 10 other routes it reaches after the upgrade. Try it once before merging.'));
  assert.ok(r.boxes.decisions.includes('- [ ] b01 changed `server/lib/db.ts`; nobody checked `GET /api/v1/status` or 11 other routes it reaches after the upgrade. Try it once before merging.'));

  const missing = render([good('b01'), good('b02')], { impact: { error: 'no package in plan.json' } });
  assert.match(missing.markdown, /## Not checked\nThe impact map could not be made for this repository: `no package in plan\.json`\.\n\n/);
  assert.ok(!missing.boxes.decisions.some((line) => line.includes('nobody checked')));
});

test('the resume counter tells a resumed cut-off call from repeated work', () => {

  const e = (event, batch, more = {}) => ({ event, batch, ...more });
  const events = [
    e('handoff', 'b01', { to: 'migrator' }), e('migrate.started', 'b01'),
    e('night.resumed', undefined, { skipping: ['input', 'scout'] }),
    e('migrate.started', 'b01'), e('migrate.done', 'b01', { classification: 'success' }), // the cut-off call, resumed
    e('handoff', 'b01', { to: 'migrator' }), e('migrate.started', 'b01'), e('repair.done', 'b01', { outcome: 'ok' }), // a send-back
    e('migrate.started', 'b01'), // nobody asked: repeated
    e('land.committed', 'b01', { status: 'committed' }), e('land.committed', 'b01', { status: 'committed' }),
    e('land.committed', 'b02', { status: 'committed' }), e('land.committed', 'b02', { status: 'committed', repair: 1 }), // asked for by SonarQube
  ];
  assert.deepEqual(resumeStats(events, [{ attempts: 1 }, { attempts: 2 }]), { resumes: 1, skippedSteps: 1, resumedCalls: 1, repeatedCalls: 1, doubleCommits: 1, handoffsTakenAgain: 1 });
});

test('weak regression tests, load-only coverage and a commit that differs from the check are listed as not proven', () => {
  const verified = { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: { files: ['x.test.ts'], exit: 0 }, warnings: ['a.ts: no test calls a function in it'], proof: 'passes without the fix (weak test)' };
  const r = render([good('b01', { verified, landed: { status: 'committed', sha: 'a'.repeat(40), differs: ['a.ts'] } }), good('b02', { verified: { ...verified, warnings: [], proof: 'proves the fix' } })]);
  assert.match(r.markdown, /b01: a\.ts: no test calls a function in it/);
  assert.match(r.markdown, /b01: its new or changed tests also pass without the fix/);
  assert.match(r.markdown, /b01: the commit is not exactly what was checked/);
  assert.match(r.markdown, /regression test: proves the fix/);
  assert.doesNotMatch(r.markdown, /b02: its new/);
});
