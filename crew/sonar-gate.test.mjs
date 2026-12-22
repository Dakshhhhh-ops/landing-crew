import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { coverageOf, mayRepairAgain, sonarGate, sonarMeasures, sonarRule, tirionFixPrompt } from './sonar-gate.mjs';

const dir = mkdtempSync(join(tmpdir(), 'sonar gate test '));
const TOKEN = 'test-token-123';
let server, hostUrl, seen, routes;

// Stand-in scanner: checks what it was given, then writes report-task.txt like the real one.
const scanner = join(dir, 'scanner.mjs');
writeFileSync(scanner, `
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const mode = process.argv[2];
if (mode === 'hang') setInterval(() => {}, 1000);
else if (mode === 'fail') { console.error('bad token ' + process.env.SONAR_TOKEN); process.exit(2); }
else {
  const p = JSON.parse(process.env.SONAR_SCANNER_JSON_PARAMS);
  writeFileSync(${JSON.stringify(join(dir, 'params.json'))}, JSON.stringify(p));
  mkdirSync(p['sonar.working.directory'], { recursive: true });
  writeFileSync(join(p['sonar.working.directory'], 'report-task.txt'), 'ceTaskId=T1\\ndashboardUrl=https://sonar.test/dashboard?id=k&pullRequest=7\\n');
}`);
const useScanner = (mode = 'ok') => { process.env.SONAR_SCANNER_CMD = `"${process.execPath}" "${scanner}" ${mode}`; };

const issue = (key, file, extra = {}) => ({ key, rule: 'typescript:S1874', severity: 'MINOR', component: `k:${file}`, line: 4, message: `msg ${key}`, ...extra });
const gate = (status, conditions = []) => ({ projectStatus: { status, conditions } });
const page = (issues, total = issues.length) => ({ issues, paging: { total } });

before(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    seen.push({ path: url.pathname, query: Object.fromEntries(url.searchParams), auth: req.headers.authorization });
    const [code, body] = routes[url.pathname](url.searchParams);
    res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  hostUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); server.closeAllConnections(); rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => {
  seen = [];
  useScanner();
  process.env.SONAR_GATE_TIMEOUT = '20';
  routes = {
    '/api/ce/task': () => [200, { task: { status: 'SUCCESS', analysisId: 'A1' } }],
    '/api/qualitygates/project_status': () => [200, gate('OK')],
    '/api/issues/search': () => [200, page([])],
  };
});
afterEach(() => { for (const k of ['SONAR_SCANNER_CMD', 'SONAR_GATE_TIMEOUT', 'SONAR_SCANNER_JSON_PARAMS']) delete process.env[k]; });

const run = (extra = {}) => sonarGate({ repo: dir, projectKey: 'k', organization: 'o', token: TOKEN, hostUrl, branch: 'night', pullRequest: 7, ...extra });

test('OK: waits for the pending task, reads the gate of that exact analysis', async () => {
  let polls = 0;
  routes['/api/ce/task'] = () => [200, { task: polls++ ? { status: 'SUCCESS', analysisId: 'A1' } : { status: 'PENDING' } }];
  process.env.SONAR_SCANNER_JSON_PARAMS = '{"sonar.javascript.lcov.reportPaths":"lcov.info"}';
  const r = await run({ externalIssues: join(dir, 'ext.json') });
  assert.equal(r.status, 'OK');
  assert.equal(r.analysisId, 'A1');
  assert.equal(r.dashboardUrl, 'https://sonar.test/dashboard?id=k&pullRequest=7');
  assert.equal(polls, 2);
  assert.deepEqual(seen[0], { path: '/api/ce/task', query: { id: 'T1' }, auth: `Bearer ${TOKEN}` });
  assert.deepEqual(seen.find((s) => s.path.includes('qualitygates')).query, { analysisId: 'A1' });
  assert.equal(seen.at(-1).query.pullRequest, '7');

  const { default: p } = await import(`file://${join(dir, 'params.json').replaceAll('\\', '/')}`, { with: { type: 'json' } });
  assert.equal(p['sonar.pullrequest.key'], '7');
  assert.equal(p['sonar.pullrequest.branch'], 'night');
  assert.equal(p['sonar.branch.name'], undefined);
  assert.equal(p['sonar.externalIssuesReportPaths'], join(dir, 'ext.json'));
  assert.equal(p['sonar.javascript.lcov.reportPaths'], 'lcov.info');
  assert.ok(!JSON.stringify(p).includes(TOKEN));
});

test('ERROR: returns failed conditions and only the issues in this batch, across pages', async () => {
  const conditions = [{ status: 'ERROR', metricKey: 'new_violations', actualValue: '2', errorThreshold: '0' }];
  routes['/api/qualitygates/project_status'] = () => [200, gate('ERROR', conditions)];
  routes['/api/issues/search'] = (q) => [200, q.get('p') === '1'
    ? page([issue('i1', 'server/a.ts', { impacts: [{ severity: 'HIGH' }] }), issue('i2', 'server/other.ts')], 501)
    : page([issue('i3', 'server/a.ts', { line: undefined })], 501)];
  const r = await run({ changedFiles: ['server\\a.ts'] });
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /new_violations 2 \(limit 0\)/);
  assert.deepEqual(r.conditions, conditions);
  assert.deepEqual(r.issues, [
    { key: 'i1', rule: 'typescript:S1874', severity: 'HIGH', file: 'server/a.ts', line: 4, message: 'msg i1' },
    { key: 'i3', rule: 'typescript:S1874', severity: 'MINOR', file: 'server/a.ts', line: null, message: 'msg i3' },
  ]);
});

test('main-branch mode asks for new-code issues', async () => {
  assert.equal((await run({ branch: undefined, pullRequest: undefined })).status, 'OK');
  assert.equal(seen.at(-1).query.sinceLeakPeriod, 'true');
});

test('SKIPPED without a token, and nothing is called', async () => {
  const r = await run({ token: undefined });
  assert.equal(r.status, 'SKIPPED');
  assert.match(r.reason, /SONAR_TOKEN.*NOT scanned/);
  assert.equal(seen.length, 0);
});

test('a failed analysis task is an ERROR', async () => {
  routes['/api/ce/task'] = () => [200, { task: { status: 'FAILED', errorMessage: 'boom' } }];
  const r = await run();
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /FAILED: boom/);
});

test('a gate that was not computed is an ERROR', async () => {
  routes['/api/qualitygates/project_status'] = () => [200, gate('NONE')];
  const r = await run();
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /not computed/);
});

test('analysis timeout is an ERROR', async () => {
  process.env.SONAR_GATE_TIMEOUT = '10'; // the limit also covers starting the fake scanner
  routes['/api/ce/task'] = () => [200, { task: { status: 'IN_PROGRESS' } }];
  const r = await run();
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /timed out: analysis task T1 still IN_PROGRESS/);
});

test('scanner timeout is an ERROR', async () => {
  process.env.SONAR_GATE_TIMEOUT = '1';
  useScanner('hang');
  const r = await run();
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /scanner timed out/);
});

test('scanner failure is an ERROR and never leaks the token', async () => {
  useScanner('fail');
  const r = await run();
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /scanner exited 2: bad token \*\*\*/);
});

test('HTTP 503 is retried; 401 and a failed issue search are ERROR', async () => {
  let n = 0;
  routes['/api/ce/task'] = () => (n++ ? [200, { task: { status: 'SUCCESS', analysisId: 'A1' } }] : [503, {}]);
  assert.equal((await run()).status, 'OK');
  routes['/api/issues/search'] = () => [401, {}];
  const r = await run();
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /issues\/search returned HTTP 401/);
});

test('a dead network is an ERROR', async () => {
  process.env.SONAR_GATE_TIMEOUT = '1';
  const r = await run({ hostUrl: 'http://127.0.0.1:1' });
  assert.equal(r.status, 'ERROR');
  assert.match(r.reason, /timed out/);
});

test('the fix prompt lists every finding and forbids hiding them', () => {
  const p = tirionFixPrompt([{ rule: 'typescript:S1874', severity: 'LOW', file: 'a.ts', line: 3, message: 'deprecated' }, { rule: 'r2', severity: 'HIGH', file: 'b.ts', line: null, message: 'm2' }], ['a.ts', 'b.ts']);
  assert.match(p, /- a\.ts:3 \[typescript:S1874, LOW\] deprecated/);
  assert.match(p, /- b\.ts \[r2, HIGH\] m2/);
  for (const word of ['NOSONAR', 'eslint-disable', '@ts-ignore', '`any`']) assert.ok(p.includes(word));
  assert.match(p, /never run a git command that changes anything \(add, commit, reset,/);
});

test('the fix prompt names the SonarQube MCP tools with the project key, pull request and issue keys, and keeps the pasted findings', () => {
  const issue = { key: 'AX1', rule: 'typescript:S1874', severity: 'LOW', file: 'a.ts', line: 3, message: 'deprecated' };
  const p = tirionFixPrompt([issue], ['a.ts'], [], [], [], { projectKey: 'k', pullRequest: 7 });
  assert.match(p, /- a\.ts:3 \[typescript:S1874, LOW\] deprecated/);
  assert.match(p, /read each rule with mcp__sonarqube__show_rule \(key: the rule key above\)/);
  assert.match(p, /mcp__sonarqube__search_sonar_issues_in_projects \(projectKeys: \["k"\], pullRequest: "7", issueKey: \["AX1"\]\)/);
  assert.match(p, /Without them, the rule keys and messages above are enough\./);
  assert.doesNotMatch(tirionFixPrompt([issue], ['a.ts']), /mcp__sonarqube__/, 'no project key: nothing to look up');
  assert.doesNotMatch(tirionFixPrompt([], ['a.ts'], [], [], [], { projectKey: 'k' }), /mcp__sonarqube__/, 'no issues: no rule to read');
});

test('a failed coverage condition with no issues asks for tests in the file beside the change', () => {
  const p = tirionFixPrompt([], ['a.ts'], [{ status: 'ERROR', metricKey: 'new_coverage', actualValue: '0.0', errorThreshold: '80' }], ['a.test.ts'], ['a.ts:4', 'a.ts:7']);
  assert.doesNotMatch(p, /found these issues/);
  assert.match(p, /- new_coverage is 0\.0, the limit is 80/);
  assert.match(p, /Edit only these files: a\.ts, a\.test\.ts\./);
  assert.match(p, /No test runs these lines of your change yet: a\.ts:4, a\.ts:7\./);
});

test('measures of main or a pull request; a rule as plain text; null when SonarQube says no', async () => {
  routes['/api/measures/component'] = (q) => [200, { component: { measures: [{ metric: 'bugs', value: q.get('pullRequest') ? '0' : '392' }] } }];
  routes['/api/rules/show'] = () => [200, { rule: { name: 'Loops should iterate', htmlDesc: '<h2>Why is this an issue?</h2>\n<p>A loop with <code>if</code> &amp; one   pass.</p>' } }];
  assert.deepEqual(await sonarMeasures({ token: TOKEN, projectKey: 'k', hostUrl }), { bugs: '392' });
  assert.deepEqual(await sonarMeasures({ token: TOKEN, projectKey: 'k', hostUrl, pullRequest: 5 }), { bugs: '0' });
  assert.deepEqual(await sonarRule({ token: TOKEN, organization: 'o', hostUrl, key: 'typescript:S1751' }), { name: 'Loops should iterate', text: 'A loop with if & one pass.' });
  assert.deepEqual([seen.at(-1).query, seen.at(-1).auth], [{ key: 'typescript:S1751', organization: 'o' }, `Bearer ${TOKEN}`]);
  routes['/api/measures/component'] = () => [403, {}];
  assert.equal(await sonarMeasures({ token: TOKEN, projectKey: 'k', hostUrl }), null);
});

test('two repairs for anything, up to four while only coverage is missing and it rises', () => {
  const scan = (coverage, more = {}) => coverageOf({ issues: [], conditions: [{ metricKey: 'new_coverage', status: 'ERROR', actualValue: String(coverage) }], ...more });
  assert.equal(mayRepairAgain(1, [scan(26)]), true);
  assert.equal(mayRepairAgain(2, [scan(26), scan(37.3), scan(55)]), true);
  assert.equal(mayRepairAgain(3, [scan(37.3), scan(55), scan(70)]), true);
  assert.equal(mayRepairAgain(4, [scan(55), scan(70), scan(79)]), false, 'never a fifth');
  assert.equal(mayRepairAgain(2, [scan(4.5), scan(4.5), scan(4.5)]), false, 'no progress');
  assert.equal(mayRepairAgain(2, [scan(26), scan(55, { issues: [{ rule: 'S1' }] })]), false, 'an issue is left');
  const rating = { metricKey: 'new_security_rating', status: 'ERROR', actualValue: '2' };
  assert.equal(mayRepairAgain(2, [scan(26), scan(55, { conditions: [{ metricKey: 'new_coverage', status: 'ERROR', actualValue: '55' }, rating] })]), false, 'another condition fails');
  assert.deepEqual(coverageOf({ issues: [], conditions: [] }), { coverage: null, onlyCoverage: false });
});
