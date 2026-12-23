import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CHECKS } from './judge-verify.mjs';

const script = fileURLToPath(new URL('judge-verify.mjs', import.meta.url));
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

// judge-verify with its own list of quick commands instead of the real checks
function judge(checks, ...more) {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-judge-test-'));
  dirs.push(dir);
  const file = join(dir, 'checks.json');
  writeFileSync(file, JSON.stringify(checks));
  const r = spawnSync(process.execPath, [script, '--checks', file, ...more], { encoding: 'utf8', timeout: 60_000 });
  return { status: r.status, out: `${r.stdout}${r.stderr}`, end: r.stdout.trimEnd().split(/\r?\n/).slice(-checks.length) };
}

const passes = { what: 'a check that passes', cmd: 'node -e "process.exit(0)"' };
const skipped = { what: 'a check this copy cannot run', cmd: 'node -e "process.exit(0)"', needs: ['no/such/path'] };

test('judge-verify: a failing check is FAIL with its last 15 lines and exit 1, a hung one is stopped and FAIL', () => {
  const fails = { what: 'a check that fails', cmd: `node -e "for(let i=1;i<=20;i++)console.log('line '+i);process.exit(3)"` };
  const hangs = { what: 'a check that hangs', cmd: 'node -e "setInterval(Date.now,1000)"', limit: 2000 };
  const r = judge([passes, fails, hangs, skipped]);
  assert.equal(r.status, 1, r.out);
  assert.match(r.end[0], /^PASS +a check that passes \(\d+\.\d s\)$/, r.out);
  assert.match(r.end[1], /^FAIL +a check that fails \(\d+\.\d s\)$/, r.out);
  assert.match(r.end[2], /^FAIL +a check that hangs \(\d+\.\d s\), stopped/, r.out);
  assert.match(r.out, /^ {2}line 6$/m);
  assert.match(r.out, /^ {2}line 20$/m);
  assert.doesNotMatch(r.out, /^ {2}line 5$/m);
});

test('judge-verify: a check this copy cannot run is SKIPPED with the reason, never PASS, and fails nothing', () => {
  const r = judge([passes, skipped]);
  assert.equal(r.status, 0, r.out);
  assert.match(r.end[1], /^SKIPPED +a check this copy cannot run: no\/such\/path is missing/, r.out);
  assert.doesNotMatch(r.out, /PASS +a check this copy cannot run/);
});

test('judge-verify: a check with a note says it before it starts; plug-test runs alone with 45 minutes and says so', () => {
  const noted = { what: 'a noted check', cmd: `node -e "console.log('noted output');process.exit(1)"`, alone: true, note: 'this one runs alone' };
  const r = judge([noted]);
  assert.equal(r.status, 1, r.out);
  assert.ok(r.out.includes('this one runs alone'), r.out);
  assert.ok(r.out.indexOf('this one runs alone') < r.out.indexOf('noted output'), r.out);
  const plug = CHECKS.find((c) => c.cmd === 'npm run plug-test');
  assert.equal(plug.limit, 45 * 60_000);
  assert.equal(plug.alone, true);
  assert.match(plug.note, /runs alone.*few minutes to half an hour on a slow laptop/);
});

test('judge-verify: a slow check runs only with --full; without it one line names it and the command that runs it', () => {
  const slow = { what: 'a slow check', cmd: 'node -e "process.exit(2)"', full: true };
  const quick = judge([passes, slow]);
  assert.equal(quick.status, 0, quick.out);
  assert.doesNotMatch(quick.out, /a slow check/);
  assert.match(quick.out.trimEnd().split(/\r?\n/).at(-1), /^Not run: node -e "process\.exit\(2\)"\. npm run judge-verify -- --full runs it too\.$/);
  const full = judge([passes, slow], '--full');
  assert.equal(full.status, 1, full.out);
  assert.match(full.out, /^FAIL +a slow check \(\d+\.\d s\)$/m);
  assert.doesNotMatch(full.out, /^Not run/m);
});
