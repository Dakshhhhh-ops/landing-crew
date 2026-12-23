import assert from 'node:assert/strict';
import { test } from 'node:test';
import { causeOf, opening } from './report-first.mjs';
import { renderReport } from './report.mjs';

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const ev = (min, event, data = {}) => ({ ts: new Date(Date.UTC(2026, 11, 22, 16, min)).toISOString(), event, ...data });
const good = (id, verified = {}) => ({
  id, attempts: 1, sessionId: `sess_${id}`, migrated: { exit: 0, usage: { input: 100, output: 10 } },
  verified: { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: { files: ['x.test.ts'], exit: 0 }, ...verified },
  sonar: { status: 'OK', issues: 0 }, behaviour: [{ id: 's', old: 1, new: 1 }], landed: { status: 'committed', sha: SHA },
});
const refused = (id, ...reasons) => ({ id, attempts: 1, landed: { status: 'refused', reasons } });
const plan = (n) => ({ pkg: 'typeorm', unit: 'SonarQube bug', total: n * 2, batches: Array.from({ length: n }, (_, i) => ({ id: `b0${i + 1}`, files: [`src/b0${i + 1}.ts`], hits: [{}, {}] })) });

test('a raw refusal becomes a plain cause and its detail', () => {
  assert.deepEqual(causeOf('SonarQube quality gate failed: new_coverage 63.6 (limit 80)'),
    { cause: "SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%)", detail: '63.6%' });
  assert.deepEqual(causeOf('still broken: server/lib/imageproxy.ts:76 typescript:S1751: Invalid loop.'), { cause: 'the bug SonarQube reported is still there', detail: 'S1751 in `server/lib/imageproxy.ts:76`' });
  assert.equal(causeOf('still broken: server/a.ts:3 The call behaves differently after the upgrade. old 1').cause, 'the app still behaves differently after the upgrade');
  assert.equal(causeOf('still broken: src/tools/asset.ts:40 asset-id-above-safe: The MCP tool get_asset answers differently after the upgrade. Before: x').cause, 'the app still behaves differently after the upgrade');
  assert.deepEqual(causeOf('still broken: src/tools/asset.ts:332 TS2554: Expected 2-3 arguments, but got 1.'), { cause: 'a type error it was given is still there', detail: 'TS2554 in `src/tools/asset.ts:332`' });
  assert.deepEqual(causeOf("tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch'"), { cause: 'the code does not compile', detail: '2 TypeScript errors' });
  assert.equal(causeOf('diff guard: // @ts-ignore').cause, 'it used a shortcut the crew does not allow');
  assert.deepEqual(causeOf("edited a file outside the batch's lease (b02): package.json"), { cause: 'it edited a file outside its batch', detail: '`package.json`' });
  assert.deepEqual(causeOf('package downgrade: zod 4.6.7 -> 3.25.76'), { cause: 'it moved a package back to an older version', detail: '`zod 4.6.7 -> 3.25.76`' });
  assert.equal(causeOf('lint failed (exit 1): x').cause, 'the linter failed');
  assert.equal(causeOf('night budget reached').cause, "the night's token budget was used up");
  assert.equal(causeOf('newly broken: src/a.ts:14 id-word: The MCP tool get_entity answers differently after the upgrade. Before: x').cause, 'it broke something that worked before');
  assert.equal(causeOf('tests failed (exit 2): x').cause, 'its tests failed');
  assert.equal(causeOf('no test runs these changed lines: a.ts:3').cause, 'no test runs the lines it changed');
  assert.deepEqual(causeOf('something new'), { cause: 'our checks refused it' });
});

test('the top says what happened, what to do first and why batches did not land', () => {
  const gate = (n) => `SonarQube quality gate failed: new_coverage ${n} (limit 80)`;
  const r = renderReport({
    night: 'n', plan: plan(5), meta: { usd: 0.5 },
    journals: [
      good('b01', { tests: { files: [], exit: null, reason: 'no related tests' } }),
      good('b02', { warnings: ['src/b02.ts: no test calls a function in it'] }),
      refused('b03', gate('63.6')), refused('b04', gate('61.5')),
      refused('b05', 'still broken: a.ts:1 typescript:S1751: x', 'still broken: a.ts:9 typescript:S1751: y'),
    ],
    events: [ev(0, 'night.started'), ev(1, 'migrate.started', { batch: 'b03' }), ev(2, 'migrate.started', { batch: 'b03' }), ev(3, 'land.committed', { batch: 'b01' }),
      ev(4, 'gate.pull-request', { number: 10, repo: 'owner/repo' }), ev(5, 'land.committed', { batch: 'b02' }), ev(9, 'tests.full', { status: 'passed', exit: 0 })],
  });
  const lines = r.markdown.split('\n');
  assert.match(lines[0], /^# NOT READY: 3 batches refused$/);
  assert.equal(lines[2], "The crew tried all 5 batches in 9 min 0 s of work. 2 landed and fixed 4 SonarQube bugs; 3 did not. Why: twice SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%); once the bug SonarQube reported is still there. The full test suite passed on the final commit. Tirion used 220 tokens (recorded for 2 of 5 batches tried).");
  assert.match(lines[4], /^Landing Crew morning report for `n`/);
  const top = r.markdown.split('## Do this first\n\n')[1].split('\n\n')[0].split('\n');
  assert.deepEqual(top, [
    '1. Review the 2 landed batches in [pull request #10](<https://github.com/owner/repo/pull/10>). Open b01 first (no test run), then b02 (no test calls a function in the changed file). Risk: 1 batch landed with no test run; in 1 batch no test calls the changed code.',
    '2. Run b03, b04, b05 again, or do them by hand: [Not landed](#not-landed). Spent so far: 2 Tirion calls.',
  ]);
  assert.ok(r.markdown.includes("- **Refused** b03, b04 (4 SonarQube bugs): SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%) (b03 63.6%, b04 61.5%)."));
  assert.ok(r.markdown.includes('- **Refused** b05 (2 SonarQube bugs): the bug SonarQube reported is still there (2 times) (b05 S1751 in `a.ts:1`, S1751 in `a.ts:9`).'));
  assert.ok(r.markdown.includes('- b03: `src/b03.ts`<br>`SonarQube quality gate failed: new_coverage 63.6 (limit 80)`'));
  assert.match(r.markdown, /\n\n<details><summary>1 batch where no test calls the changed code<\/summary>\n\n- b02: src\/b02\.ts: no test calls/);
  assert.ok(r.boxes.notProven.includes('- b02: src/b02.ts: no test calls a function in it'));
});

test('at most three things to do first, problems with landed code before the rest', () => {
  const r = renderReport({
    night: 'n', plan: plan(3),
    journals: [{ ...good('b01'), behaviour: [{ id: 'join', old: 1, new: 2 }] }, good('b02'), refused('b03', 'lint failed (exit 1): x')],
    events: [ev(0, 'land.committed', { batch: 'b01' }), ev(1, 'land.committed', { batch: 'b02' }), ev(2, 'tests.full', { status: 'failed', exit: 1 })],
    reproductions: { join: 'reproduce/join.md' },
  });
  const top = r.markdown.split('## Do this first\n\n')[1].split('\n\n')[0].split('\n');
  assert.equal(top.length, 3);
  assert.equal(top[0], '1. Fix what is wrong with code that landed: the full test suite failed (exit 1). Risk: it is already committed.');
  assert.equal(top[1], '2. Decide on 1 open difference. The first: b01: is the new behaviour of `join` acceptable? How to check it: [join.md](<reproduce/join.md>) All of them: [Behaviour differences](#behaviour-differences). Risk: the app answers differently after the change.');
  assert.match(top[2], /^3\. Review the 2 landed batches listed under \[Landed\]\(#landed\)\./);
  assert.match(renderReport({ night: 'n', plan: null }).markdown, /## Do this first\n\nNothing beyond normal code review\./);
  const one = renderReport({ night: 'n', plan: plan(1), journals: [good('b01', { tests: { files: [], exit: null } })], events: [ev(0, 'land.committed', { batch: 'b01' })] });
  assert.match(one.markdown, /1\. Review the landed batch listed under \[Landed\]\(#landed\)\. Open b01 first \(no test run\)\. Risk: it landed with no test run\./);
});

test('the opening reads as sentences for a night with nothing landed, everything landed, or a budget', () => {
  const base = { total: 81, tried: 10, landed: 0, fixed: null, unit: 'deprecated use', notLanded: [], explain: () => '', suite: { status: 'not run' }, activeMs: null, tokens: 5, tokenCoverage: '' };
  assert.equal(opening(base), "The crew tried 10 of 81 batches (time worked not measured). None landed. The full test suite was not run. Tirion used 5 tokens; the cost was not measured.");
  assert.equal(opening({ ...base, total: 9, tried: 9, landed: 9, fixed: 72, activeMs: 60_000, suite: { status: 'passed' }, budget: true, usd: 1 }),
    'The crew tried all 9 batches in 1 min 0 s of work. All 9 landed and fixed 72 deprecated uses. The full test suite passed on the final commit.');
  assert.match(opening({ ...base, budget: true }), / The cost was not measured\.$/);
});

test('long lists of ids become ranges, details are capped, and a Tirion failure is told before the plain causes', () => {
  const broken = Array.from({ length: 4 }, (_, i) => `still broken: a.ts:${i + 1} typescript:S1751: x`);
  const ten = { ...plan(10), batches: plan(10).batches.map((b, i) => ({ ...b, id: `b${String(i + 1).padStart(2, '0')}` })) };
  const r = renderReport({ night: 'n', plan: ten, journals: ten.batches.map((b) => refused(b.id, ...broken)) });
  assert.ok(r.markdown.includes('- **Refused** b01 to b10 (20 SonarQube bugs): the bug SonarQube reported is still there (4 times) (b01 S1751 in `a.ts:1`, S1751 in `a.ts:2` and 2 more,'));
  const failed = renderReport({ night: 'n', plan: plan(1), journals: [{ ...refused('b01', 'Tirion changed nothing', 'tsc: 2 errors: x'), migrated: { exit: 1 } }],
    events: [ev(0, 'migrate.done', { batch: 'b01', exit: 1, stderr: 'boom' })] });
  assert.ok(failed.markdown.includes('- **Refused** b01 (2 SonarQube bugs): Tirion failed with exit 1: `boom`; the code does not compile (b01 2 TypeScript errors).'));
  assert.ok(failed.markdown.includes('<br>`tsc: 2 errors: x`'));
});
