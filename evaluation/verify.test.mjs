import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileOmegaDurableTaskJournalStore } from '@future-agi/omega-core';
import { storeReceipt } from '../crew/night.mjs';
import { act, auditPath } from '../crew/permissions.mjs';
import { longestUnattended, verifyNight } from './verify.mjs';

const verifyScript = fileURLToPath(new URL('verify.mjs', import.meta.url));
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

// A night as the crew writes it: one landed batch, its step in Omega's tool journal, its receipt and its commit in the audit log.
async function night() {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-verify-test-'));
  dirs.push(dir);
  const runDir = join(dir, 'night0');
  mkdirSync(join(runDir, 'batches'), { recursive: true });
  writeFileSync(join(runDir, 'plan.json'), JSON.stringify({ batches: [{ id: 'b01' }] }));
  const sha = 'a'.repeat(40);
  writeFileSync(join(runDir, 'batches', 'b01.json'), JSON.stringify({ id: 'b01', sessionId: 'sess_a', verified: { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: null }, landed: { status: 'committed', sha }, sonar: { status: 'SKIPPED', reason: 'not scanned' } }));
  writeFileSync(join(runDir, 'log.jsonl'), `${JSON.stringify({ event: 'land.committed', batch: 'b01', sha })}\n`);
  await new FileOmegaDurableTaskJournalStore(join(runDir, 'tool-journal.json')).save({ taskId: 'landing-crew-night0', epochId: 'runtime', stepId: 'land_b01', idempotencyKey: 'land-b01', stepKind: 'activity', status: 'succeeded', result: { landed: 'committed' } });
  await storeReceipt({ night: 'night0', runDir }, 'b01');
  const repo = join(dir, 'repo');
  spawnSync('git', ['init', '-q', repo]);
  await act({ night: 'night0', runDir, repo }, 'lander', 'commit', { batch: 'b01', branch: 'crew/fakeorm' }, () => sha);
  await act({ night: 'night0', runDir, repo }, 'gate', 'merge', { batch: 'b01', branch: 'crew/fakeorm' }, () => sha).catch(() => 'denied');
  return runDir;
}
const copyOf = (runDir) => {
  const to = join(mkdtempSync(join(tmpdir(), 'landing-crew-verify-copy-')), 'night0');
  dirs.push(to);
  cpSync(runDir, to, { recursive: true });
  return to;
};
const cli = (...nights) => spawnSync(process.execPath, [verifyScript, ...nights], { encoding: 'utf8' });

test('a whole night passes every check', async () => {
  const runDir = await night();
  assert.deepEqual(await verifyNight(runDir), [
    [true, "1 steps recorded in Omega's tool journal, 1 succeeded"],
    [true, '0 batches with more than one landed commit that no repair explains'],
    [true, '1 receipts present and unchanged'],
    [true, 'audit chain whole: 2 decisions, 1 denied'],
  ]);
  const r = cli(runDir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /ok {6}longest unattended stretch in runs\/shift2\/night-shift\.log: [\d.]+ hours.*; 6 hours or more/);
});

test('one changed byte in a copy of audit.json makes verify fail', async () => {
  const copy = copyOf(await night());
  const text = readFileSync(auditPath(copy), 'utf8');
  const at = text.indexOf('night0/b01@');
  writeFileSync(auditPath(copy), `${text.slice(0, at + 9)}2${text.slice(at + 10)}`); // b01 -> b02 in the first entry
  const [audit] = (await verifyNight(copy)).slice(-1);
  assert.equal(audit[0], false);
  assert.match(audit[1], /^audit chain broken at entry 0: .*hash mismatch/);
  const r = cli(copy);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FAILED {2}audit chain broken at entry 0/);
});

test('a night without audit.json is reported as made before it existed, never ok', async () => {
  const copy = copyOf(await night());
  rmSync(auditPath(copy));
  rmSync(`${auditPath(copy)}.anchor`);
  const [audit] = (await verifyNight(copy)).slice(-1);
  assert.deepEqual(audit, [null, 'no audit log: made before it existed']);
  assert.match(cli(copy).stdout, /missing +no audit log: made before it existed/);
});

test('a second commit of a batch that no repair explains fails; a repair commit does not', async () => {
  const copy = copyOf(await night());
  const committed = { event: 'land.committed', batch: 'b01', sha: 'b'.repeat(40) };
  writeFileSync(join(copy, 'log.jsonl'), `${readFileSync(join(copy, 'log.jsonl'), 'utf8')}${JSON.stringify({ ...committed, repair: 1 })}\n`);
  assert.deepEqual((await verifyNight(copy))[1], [true, '0 batches with more than one landed commit that no repair explains']);
  writeFileSync(join(copy, 'log.jsonl'), `${readFileSync(join(copy, 'log.jsonl'), 'utf8')}${JSON.stringify(committed)}\n`);
  assert.deepEqual((await verifyNight(copy))[1], [false, '1 batches with more than one landed commit that no repair explains: b01 x2']);
});

test('the unattended stretch goes on through a watchdog restart and ends at a start by hand', () => {
  const log = [
    '2026-01-01T00:00:00.000Z shift started: deprecations',
    '2026-01-01T03:00:00.000Z watchdog: shift ended (exit 1); restart 1 of 5 in 30 s',
    '2026-01-01T03:00:30.000Z shift resumed, already done: no whole step yet',
    '2026-01-01T07:00:00.000Z migrate.done batch=b01',
    '2026-01-01T09:00:00.000Z the run before this one died without an exit line (pid 1); its last line was at 2026-01-01T07:00:00.000Z',
    '2026-01-01T09:00:00.000Z shift resumed, already done: deprecations',
    '2026-01-01T10:00:00.000Z shift finished',
  ].join('\n');
  assert.deepEqual(longestUnattended(log), { ms: 7 * 3_600_000, from: Date.parse('2026-01-01T00:00:00.000Z'), to: Date.parse('2026-01-01T07:00:00.000Z') });
});
