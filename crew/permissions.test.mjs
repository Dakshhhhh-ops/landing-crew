import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileOmegaAuditLogStore } from '@future-agi/omega-core';
import { act, auditKey, auditPath, gitHome } from './permissions.mjs';

const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
function night() {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-permissions-'));
  dirs.push(dir);
  const repo = join(dir, 'repo');
  spawnSync('git', ['init', '-q', repo]);
  return { runDir: dir, night: 'night0', repo };
}
const store = (cfg) => new FileOmegaAuditLogStore(auditPath(cfg.runDir), auditKey(cfg.night));
// the deed is what git or gh would do; it records that it ran
const attempt = async (cfg, role, action, where = {}) => {
  let done = false;
  const r = await act(cfg, role, action, { batch: 'b01', branch: 'crew/fakeorm', ...where }, () => { done = true; return 'done'; }).then((value) => ({ value }), (error) => ({ error }));
  return { ...r, done };
};

test('a merge is denied for every role, kept in the audit log, and not done', async () => {
  const cfg = night();
  for (const role of ['lander', 'gate', 'herald']) {
    const r = await attempt(cfg, role, 'merge');
    assert.equal(r.done, false, role);
    assert.match(r.error.message, new RegExp(`the ${role} may not merge branch night0/b01@crew/fakeorm`));
  }
  const entries = await store(cfg).list();
  assert.deepEqual(entries.map((e) => [e.authorization.principalId, e.authorization.decision]).sort(), [['landing-crew/gate', 'deny'], ['landing-crew/herald', 'deny'], ['landing-crew/lander', 'deny']]);
  assert.deepEqual(await store(cfg).verifyChain(), { ok: true, length: 3 });
});

test('only the Lander commits and reverts, only the Gate pushes and opens the pull request', async () => {
  const cfg = night();
  const answers = [];
  for (const [role, action, resource] of [['lander', 'commit'], ['lander', 'revert'], ['lander', 'push'], ['lander', 'open', 'pull-request'],
    ['gate', 'push'], ['gate', 'open', 'pull-request'], ['gate', 'commit'], ['gate', 'revert'], ['migrator', 'commit'], ['verifier', 'push']]) {
    const r = await attempt(cfg, role, action, resource ? { resource } : {});
    answers.push(`${role} ${action} ${r.done ? 'done' : 'refused'}`);
  }
  assert.deepEqual(answers, ['lander commit done', 'lander revert done', 'lander push refused', 'lander open refused',
    'gate push done', 'gate open done', 'gate commit refused', 'gate revert refused', 'migrator commit refused', 'verifier push refused']);
  const [last] = await store(cfg).list({ limit: 1 });
  assert.equal(last.authorization.resourceId, 'night0/b01@crew/fakeorm', 'the resource id names the batch and the branch');
});

test("no role may touch the crew's own repository", async () => {
  const cfg = { ...night(), repo: fileURLToPath(new URL('..', import.meta.url)) };
  const r = await attempt(cfg, 'lander', 'commit');
  assert.equal(r.done, false);
  assert.match(r.error.message, /may not commit own-repository/);
});

// git must not be needed: with no PATH no program can be found
const withoutPath = (fn) => {
  const saved = process.env.PATH;
  process.env.PATH = '';
  try { return fn(); } finally { process.env.PATH = saved; }
};
const committed = () => {
  const { repo, runDir } = night();
  spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'first']);
  return { repo, runDir, home: realpathSync.native(join(repo, '.git')) };
};

test("a worktree has its repository's shared .git folder", () => {
  const { repo, runDir, home } = committed();
  const worktree = join(runDir, 'worktree');
  assert.equal(spawnSync('git', ['-C', repo, 'worktree', 'add', '-q', worktree]).status, 0);
  assert.equal(withoutPath(() => gitHome(worktree)), home);
});

test("a plain folder inside a repository has the repository's .git folder", () => {
  const { repo, home } = committed();
  const deep = join(repo, 'src', 'deep');
  mkdirSync(deep, { recursive: true });
  assert.equal(withoutPath(() => gitHome(deep)), home);
});

test('a lock left by a writer killed during a write is moved aside, and the chain goes on', async () => {
  const cfg = night();
  await attempt({ ...cfg }, 'lander', 'commit'); // the process that is killed later
  const dead = spawnSync(process.execPath, ['-e', '']).pid; // a process that has ended
  writeFileSync(`${auditPath(cfg.runDir)}.lock`, JSON.stringify({ pid: dead, createdAt: new Date().toISOString() }));
  writeFileSync(`${auditPath(cfg.runDir)}.${dead}.1.tmp`, '{"version":1,"entr');
  const started = Date.now();
  const r = await attempt(cfg, 'lander', 'commit'); // the next start, with no audit store open yet
  assert.equal(r.done, true);
  assert.ok(Date.now() - started < 5000, 'no wait for the lock');
  assert.equal(existsSync(`${auditPath(cfg.runDir)}.lock`), false);
  assert.deepEqual(readdirSync(cfg.runDir).filter((f) => f.endsWith('.tmp')), []);
  assert.equal(readdirSync(cfg.runDir).filter((f) => f.startsWith('audit.json.lock.abandoned-')).length, 1, 'kept for inspection');
  const entries = (await store(cfg).list()).sort((a, b) => a.entryId.localeCompare(b.entryId));
  assert.equal(entries[1].previousHash, entries[0].hash);
  assert.deepEqual(await store(cfg).verifyChain(), { ok: true, length: 2 });
});
