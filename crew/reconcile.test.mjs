// A kill between an outside effect (a commit, a push, a pull request, a revert, a scan) and the crew's record of it:
// the next start finds what was done and goes on from there, and never does it twice.
// The kills come from git hooks and stand-ins for gh, the scanner and SonarQube, at the exact moment, once each.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const fixture = join(here, 'test-fixture');
const slash = (p) => p.replaceAll('\\', '/'); // for sh, which reads a backslash as an escape
const root = mkdtempSync(join(tmpdir(), 'landing-crew-reconcile-'));
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);

// Kills the crew that holds the checkout's lock when KILL_AT names this moment, once.
const KILL = `import { appendFileSync, existsSync, readFileSync } from 'node:fs';
export function kill(moment) {
  const done = existsSync(process.env.KILL_LOG) ? readFileSync(process.env.KILL_LOG, 'utf8').split('\\n') : [];
  if (moment !== process.env.KILL_AT || done.includes(moment)) return false;
  appendFileSync(process.env.KILL_LOG, moment + '\\n');
  process.kill(JSON.parse(readFileSync(process.env.KILL_LOCK, 'utf8')).pid, 'SIGKILL');
  return true;
}
`;
// post-commit and pre-push tell the crew's revert from its other commits; post-receive runs in the remote, after the push.
// pre-commit runs before the commit exists, so there a revert is told by its REVERT_HEAD.
const HOOK = `import { execFileSync, spawnSync } from 'node:child_process';
import { kill } from './kill.mjs';
const hook = process.argv[2];
const isRevert = () => (hook === 'pre-commit'
  ? spawnSync('git', ['rev-parse', '-q', '--verify', 'REVERT_HEAD']).status === 0
  : execFileSync('git', ['log', '-1', '--format=%s'], { encoding: 'utf8' }).startsWith('revert('));
const moment = hook === 'post-receive' ? hook : hook + (isRevert() ? ' revert' : ' commit');
if (kill(moment)) process.exit(1);
`;
// gh: one open pull request per line of GH_PRS
const GH = `import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { kill } from './kill.mjs';
const args = process.argv.slice(2);
const prs = existsSync(process.env.GH_PRS) ? readFileSync(process.env.GH_PRS, 'utf8').split('\\n').filter(Boolean) : [];
if (args[1] === 'list') console.log(prs.length ? '1' : '');
if (args[1] === 'create') {
  appendFileSync(process.env.GH_PRS, args[args.indexOf('--head') + 1] + '\\n');
  console.log('https://github.com/me/fork/pull/' + (prs.length + 1));
  kill('gh pr create');
}
`;
const SCANNER = `import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
const d = JSON.parse(process.env.SONAR_SCANNER_JSON_PARAMS)['sonar.working.directory'];
mkdirSync(d, { recursive: true });
writeFileSync(d + '/report-task.txt', 'ceTaskId=T\\n');
appendFileSync(process.env.SCAN_LOG, 'scan\\n');
`;

// One batch (b01 in src/app.ts), a bare remote, and SonarQube that passes it or always finds something.
// killTask: the analysis task whose first poll kills the crew, so the scan was sent and its task id is lost.
async function setup(name, { failing = false, killTask = 0, pr = ['--pr', '7'] } = {}) {
  const dir = join(root, name);
  const repo = join(dir, 'repo');
  const remote = join(dir, 'remote.git');
  cpSync(fixture, repo, { recursive: true });
  const g = (...a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' }).stdout;
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'fixture');
  g('init', '-q', '--bare', remote); g('remote', 'add', 'fork', remote);
  const branch = g('branch', '--show-current').trim();
  const base = g('rev-parse', 'HEAD').trim();

  mkdirSync(join(dir, 'hooks'));
  for (const [file, text] of [['kill.mjs', KILL], ['hook.mjs', HOOK], ['gh.mjs', GH], ['scanner.mjs', SCANNER]]) writeFileSync(join(dir, file), text);
  for (const hook of ['pre-commit', 'post-commit', 'pre-push', 'post-receive']) {
    writeFileSync(join(dir, 'hooks', hook), `#!/bin/sh\nexec "${slash(process.execPath)}" "${slash(join(dir, 'hook.mjs'))}" ${hook}\n`, { mode: 0o755 }); // git on Linux skips a hook that may not run
  }
  // a local push clears GIT_CONFIG_* before the remote's side runs, so the remote names its hooks itself
  spawnSync('git', ['--git-dir', remote, 'config', 'core.hooksPath', slash(join(dir, 'hooks'))]);
  const lock = join(repo, '.git', 'landing-crew.lock');

  let tasks = 0;
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/api/ce/task') tasks += 1;
    if (pathname === '/api/ce/task' && tasks === killTask) process.kill(JSON.parse(readFileSync(lock, 'utf8')).pid, 'SIGKILL');
    const body = {
      '/api/ce/task': { task: { status: 'SUCCESS', analysisId: `A${tasks}` } },
      '/api/qualitygates/project_status': { projectStatus: failing ? { status: 'ERROR', conditions: [{ status: 'ERROR', metricKey: 'new_violations', actualValue: '1', errorThreshold: '0' }] } : { status: 'OK', conditions: [] } },
      '/api/issues/search': { issues: failing ? [{ key: 'I', rule: 'ts:S1', severity: 'MINOR', component: 'k:src/app.ts', line: 1, message: 'tidy this' }] : [], paging: { total: failing ? 1 : 0 } },
      '/api/measures/component': { component: { measures: [{ metric: 'bugs', value: '1' }] } },
    }[pathname] ?? {};
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  after(() => { server.close(); server.closeAllConnections(); });

  const tsc = `"${process.execPath}" "${join(here, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const args = [join(here, 'night.mjs'), '--repo', repo, '--night', 'n', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', join(dir, 'runs'),
    '--batch-size', '5', '--guide', join(fixture, 'fakeorm-guide.json'), '--retry-backoff', '0.01', '--scan-retry-wait', '0', '--pr-repo', 'me/fork', '--push-remote', 'fork', ...pr];
  const killed = join(dir, 'killed.txt');
  const scans = join(dir, 'scans.txt');
  const prs = join(dir, 'prs.txt');
  const { NODE_TEST_CONTEXT, ...outer } = process.env; // as if started from a shell, not from inside a test run
  const env = (killAt) => ({
    ...outer,
    TIRION_CMD: `${process.execPath}|${join(fixture, 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: join(dir, 'calls.jsonl'), LANDING_CREW_SPEND_FILE: join(dir, 'spend.json'),
    OPENAI_API_KEY: 'not-a-key', LANDING_CREW_PING: 'data:,online',
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: slash(join(dir, 'hooks')),
    KILL_AT: killAt ?? '', KILL_LOG: killed, KILL_LOCK: lock, SCAN_LOG: scans, GH_EXE: `${process.execPath}|${join(dir, 'gh.mjs')}`, GH_PRS: prs,
    SONAR_TOKEN: 'secret-token', SONAR_PROJECT_KEY: 'k', SONAR_ORGANIZATION: 'o', SONAR_HOST_URL: `http://127.0.0.1:${server.address().port}`, SONAR_SCANNER_CMD: `"${process.execPath}" "${join(dir, 'scanner.mjs')}"`,
  });
  const start = (killAt) => new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env: env(killAt) });
    let out = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out }));
  });
  // starts the night again until it finishes, as the watchdog would
  const night = async (killAt) => {
    const runs = [];
    do runs.push(await start(killAt)); while (runs.at(-1).code !== 0 && runs.length < 4);
    return { starts: runs.length, code: runs.at(-1).code, out: runs.map((r) => r.out).join('\n--- next start ---\n') };
  };
  const bodies = () => g('log', '--format=%B');
  return {
    repo, g, base, night, start, killed: () => lines(killed), scans: () => lines(scans).length, prs: () => lines(prs),
    commits: () => bodies().match(/^Landing-Crew-Batch: n\/b01$/gm) ?? [],
    reverts: () => bodies().match(/^Landing-Crew-Revert: n\/b01$/gm) ?? [],
    head: () => g('rev-parse', 'HEAD').trim(),
    pushed: () => spawnSync('git', ['--git-dir', remote, 'rev-parse', branch], { encoding: 'utf8' }).stdout.trim(),
    journal: () => JSON.parse(readFileSync(join(dir, 'runs', 'n', 'batches', 'b01.json'), 'utf8')),
    undo: () => JSON.parse(readFileSync(join(dir, 'runs', 'n', 'undo.json'), 'utf8')),
    events: (event) => lines(join(dir, 'runs', 'n', 'log.jsonl')).map((l) => JSON.parse(l)).filter((e) => e.event === event),
  };
}

test('killed right after git commit, before the journal says landed: the next start finds the commit and does not commit again', async () => {
  const n = await setup('commit');
  const r = await n.night('post-commit commit');
  assert.equal(r.code, 0, r.out);
  assert.deepEqual([n.killed(), r.starts], [['post-commit commit'], 2], r.out);
  assert.equal(n.commits().length, 1, 'one commit');
  assert.equal(n.journal().landed.sha, n.head());
  const found = n.events('land.reconciled');
  assert.equal(found.length, 1, r.out);
  assert.equal(found[0].sha, n.head());
  assert.match(found[0].found, /was already made: refactor\(fakeorm\): migrate/);
  assert.equal(n.pushed(), n.head());
});

test('killed right after the push, before anything records it: the next start pushes nothing new and scans once', async () => {
  const n = await setup('push');
  const r = await n.night('post-receive');
  assert.equal(r.code, 0, r.out);
  assert.deepEqual([n.killed(), r.starts], [['post-receive'], 2], r.out);
  assert.equal(n.commits().length, 1, 'one commit');
  assert.equal(n.pushed(), n.head());
  assert.equal(n.scans(), 1, 'the first start was killed before its scan');
  assert.equal(n.journal().sonar.status, 'OK');
});

test('killed right after the pull request was opened, before its number was logged: the next start finds it and opens none', async () => {
  const n = await setup('pull-request', { pr: [] });
  const r = await n.night('gh pr create');
  assert.equal(r.code, 0, r.out);
  assert.deepEqual([n.killed(), r.starts], [['gh pr create'], 2], r.out);
  assert.equal(n.prs().length, 1, 'one pull request');
  assert.deepEqual(n.events('gate.pull-request').map((e) => [e.number, e.found]), [[1, `already open for ${n.g('branch', '--show-current').trim()}`]]);
  assert.deepEqual(n.events('gate.started').map((e) => e.pullRequest), [1]);
  assert.equal(n.commits().length, 1);
});

for (const [moment, how] of [['post-commit revert', 'committed, before the journal says so'], ['pre-push revert', 'committed and not pushed']]) {
  test(`a revert after SonarQube refused the batch, ${how}: the next start finds it, reverts nothing again and pushes it`, async () => {
    const n = await setup(moment.replace(' ', '-'), { failing: true });
    const r = await n.night(moment);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual([n.killed(), r.starts], [[moment], 2], r.out);
    assert.equal(n.reverts().length, 3, 'one revert per commit');
    assert.equal(n.commits().length, 3, 'the batch and its two repairs');
    assert.equal(n.g('diff', n.base, 'HEAD'), '', 'all of the batch is out');
    assert.equal(n.pushed(), n.head());
    assert.equal(n.journal().landed.status, 'refused');
    assert.equal(n.events('gate.reverted').length, 1);
    // after the revert commit the next start finds it in git; after the receipt, the receipt
    assert.match(n.events('gate.reconciled').map((e) => e.found).join(), moment === 'post-commit revert' ? /^revert [0-9a-f]{8} was already committed$/ : /^undo\.json already names 3 reverts$/);
    assert.deepEqual(n.undo().b01.commits.map((c) => c.commit), [...n.journal().commits].reverse(), 'one receipt that names each commit');
  });
}

test('killed between git revert and its commit: the next start puts the half revert back, reverts each commit once and pushes it', async () => {
  const n = await setup('pre-commit-revert', { failing: true });
  const first = await n.start('pre-commit revert');
  assert.deepEqual(n.killed(), ['pre-commit revert'], first.out);
  assert.notEqual(n.g('rev-parse', '-q', '--verify', 'REVERT_HEAD'), '', 'the kill left a revert in progress');
  assert.notEqual(n.g('diff', '--cached', '--name-only'), '', 'and its changes staged');
  const r = await n.night();
  assert.equal(r.code, 0, r.out);
  assert.equal(r.starts, 1, r.out);
  assert.equal(n.reverts().length, 3, 'one revert per commit');
  assert.equal(n.commits().length, 3, 'the batch and its two repairs');
  assert.equal(n.g('diff', n.base, 'HEAD'), '', 'all of the batch is out');
  assert.equal(n.g('status', '--porcelain'), '', 'nothing left over');
  assert.equal(n.pushed(), n.head());
  assert.equal(n.journal().landed.status, 'refused');
  assert.equal(n.events('gate.reverted').length, 1);
});

test('killed in the pre-commit hook of the batch commit: the next start lands the batch once', async () => {
  const n = await setup('pre-commit-commit');
  const r = await n.night('pre-commit commit');
  assert.equal(r.code, 0, r.out);
  assert.deepEqual([n.killed(), r.starts], [['pre-commit commit'], 2], r.out);
  assert.equal(n.commits().length, 1, 'one commit');
  assert.equal(n.journal().landed.sha, n.head());
  assert.equal(n.pushed(), n.head());
});

test('a commit somebody else made while the crew was down is never reverted: the gate stops and says what it found', async () => {
  const n = await setup('stranger', { failing: true, killTask: 3 }); // the third scan is the last before the revert
  const first = await n.start();
  assert.notEqual(first.code, 0);
  assert.equal(n.scans(), 3, first.out);
  writeFileSync(join(n.repo, 'NOTES.md'), 'by hand\n');
  n.g('add', 'NOTES.md'); n.g('commit', '-qm', 'notes by hand');
  const theirs = n.head();
  const second = await n.start();
  assert.equal(second.code, 1, second.out);
  assert.ok(second.out.includes(`b01 failed SonarQube but was not reverted: after its base ${n.base.slice(0, 8)} come commits that are not its own: ${theirs.slice(0, 8)}.`), second.out);
  assert.equal(n.head(), theirs, 'their commit is still on top');
  assert.equal(n.reverts().length, 0, 'nothing reverted');
  assert.equal(n.journal().landed.status, 'committed');
});

test('killed while SonarQube works on a scan, so its task id is lost: the next start scans the same commit again and lands it once', async () => {
  const n = await setup('scan', { killTask: 1 });
  const r = await n.night();
  assert.equal(r.code, 0, r.out);
  assert.equal(r.starts, 2, r.out);
  assert.equal(n.scans(), 2, 'scanned again');
  assert.deepEqual(n.events('gate.started').map((e) => e.batch), ['b01', 'b01']);
  assert.equal(n.commits().length, 1, 'one commit');
  assert.equal(n.journal().sonar.status, 'OK');
  assert.equal(n.pushed(), n.head());
});
