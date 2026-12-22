// A git that was cut off leaves .git/index.lock behind. The night must not go on as if a rollback worked.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rollback } from './night.mjs';

const root = mkdtempSync(join(tmpdir(), 'landing-crew-git-lock-'));
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

const git = (repo, ...args) => spawnSync('git', ['-c', 'user.name=crew', '-c', 'user.email=crew@example.com', ...args], { cwd: repo, encoding: 'utf8' });
const events = (cfg) => (existsSync(join(cfg.runDir, 'log.jsonl')) ? readFileSync(join(cfg.runDir, 'log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

// A committed file that a refused batch changed, and the night's plan, so rollback needs no scout.
function night(name, staleLockWait) {
  const repo = join(root, name);
  const runDir = join(root, `${name}-run`);
  mkdirSync(repo);
  mkdirSync(runDir);
  git(repo, 'init', '-q');
  writeFileSync(join(repo, 'a.txt'), 'before');
  git(repo, 'add', 'a.txt');
  git(repo, 'commit', '-q', '-m', 'start');
  writeFileSync(join(repo, 'a.txt'), 'edited by the batch');
  writeFileSync(join(runDir, 'plan.json'), JSON.stringify({ untracked: [], batches: [] }));
  return { repo, runDir, night: name, staleLockWait };
}
const lockOf = (cfg) => join(cfg.repo, '.git', 'index.lock');

test('a stale index.lock is deleted, logged and the rollback goes on', () => {
  const cfg = night('stale', 300);
  writeFileSync(lockOf(cfg), '');
  const hourAgo = new Date(Date.now() - 3600_000);
  utimesSync(lockOf(cfg), hourAgo, hourAgo);
  rollback(cfg);
  assert.equal(readFileSync(join(cfg.repo, 'a.txt'), 'utf8'), 'before');
  assert.equal(existsSync(lockOf(cfg)), false);
  const stale = events(cfg).filter((e) => e.event === 'git.stale-lock');
  assert.equal(stale.length, 1);
  assert.ok(stale[0].ageSeconds >= 3600, `age ${stale[0].ageSeconds}`);
});

test('a lock that goes away by itself is waited for and never deleted', async () => {
  const cfg = night('busy', 5000);
  writeFileSync(lockOf(cfg), '');
  // another git that finishes after 500 ms
  const other = spawn(process.execPath, ['-e', `setTimeout(() => require('node:fs').rmSync(${JSON.stringify(lockOf(cfg))}), 500)`]);
  const start = Date.now();
  rollback(cfg);
  const waited = Date.now() - start;
  await once(other, 'exit');
  assert.equal(readFileSync(join(cfg.repo, 'a.txt'), 'utf8'), 'before');
  assert.ok(waited >= 400 && waited < 5000, `waited ${waited} ms`);
  assert.deepEqual(events(cfg).filter((e) => e.event === 'git.stale-lock'), []);
});

test('a rollback that cannot work throws with git\'s own message', () => {
  const cfg = night('broken', 300);
  writeFileSync(join(cfg.repo, '.git', 'index'), 'not an index');
  const reset = git(cfg.repo, 'reset', '-q');
  assert.notEqual(reset.status, 0);
  assert.throws(() => rollback(cfg), (error) => error.message.startsWith('git reset -q failed:') && error.message.includes(reset.stderr.trim()));
});
