import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { receiptsPath, storeReceipt } from '../crew/night.mjs';
import { claims, receiptMismatches } from './check-claims.mjs';

const wrong = (change = (_, text) => text) => claims((f) => change(f, readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')))
  .filter(([, claim, counted]) => claim !== String(counted)).map(([name]) => name);

test('the README matches the published runs', () => assert.deepEqual(wrong(), []));

test('a wrong README figure, a missing one and a changed log are all caught', () => {
  assert.deepEqual(wrong((f, text) => (f === 'README.md' ? text.replace('18 of the 29 were sent back', '3 of the 29 were sent back') : text)), ['batches sent back at least once']);
  assert.deepEqual(wrong((f, text) => (f === 'README.md' ? text.replace('longest silence', 'silence') : text)), ['longest silence in the 6 hours, minutes']);
  assert.deepEqual(wrong((f, text) => (f === 'runs/shift2-behaviour/log.jsonl' ? text.replaceAll('land.committed', 'land.nothing') : text)), ['batches landed']);
});

// A night with a landed batch (b01), a refused one (b02) and one still open (b03), receipts written by the crew's own code.
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
async function night({ receipts = ['b01', 'b02'], sha } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-receipts-'));
  dirs.push(dir);
  const repo = join(dir, 'repo');
  mkdirSync(repo);
  const g = (...a) => spawnSync('git', ['-c', 'user.name=crew', '-c', 'user.email=crew@example.invalid', ...a], { cwd: repo, encoding: 'utf8' });
  g('init', '-q'); g('commit', '-q', '--allow-empty', '-m', 'b01');
  const runDir = join(dir, 'runs', 'night0');
  mkdirSync(join(runDir, 'batches'), { recursive: true });
  writeFileSync(join(runDir, 'log.jsonl'), '');
  writeFileSync(join(runDir, 'plan.json'), JSON.stringify({ batches: [{ id: 'b01' }, { id: 'b02' }, { id: 'b03' }] }));
  const verified = { ok: true, reasons: [], tscErrors: 0, deprecatedLeft: 0, tests: null };
  const journals = {
    b01: { id: 'b01', sessionId: 'sess_a', verified, landed: { status: 'committed', sha: sha ?? g('rev-parse', 'HEAD').stdout.trim() }, sonar: { status: 'SKIPPED', reason: 'not scanned' } },
    b02: { id: 'b02', sessionId: 'sess_b', verified: { ...verified, ok: false, reasons: ['tsc: 1 errors'], tscErrors: 1 }, landed: { status: 'refused', reasons: ['tsc: 1 errors'] } },
    b03: { id: 'b03', attempts: 0 },
  };
  const journal = (id, j = journals[id]) => writeFileSync(join(runDir, 'batches', `${id}.json`), JSON.stringify(j));
  for (const id of Object.keys(journals)) journal(id);
  for (const id of receipts) await storeReceipt({ night: 'night0', runDir }, id);
  return { runDir, repo, journal, journals, check: () => receiptMismatches(runDir, repo) };
}

test('the receipts of a night match its journals and git', async () => {
  assert.deepEqual(await (await night()).check(), []);
});

test('a missing, changed or unbacked receipt is reported, never skipped', async () => {
  assert.deepEqual(await (await night({ receipts: ['b02'] })).check(), ['b01: no receipt, the journal says committed']);
  assert.deepEqual(await (await night({ sha: 'a'.repeat(40) })).check(), [`b01: commit ${'a'.repeat(40)} is not in git`]);

  const n = await night();
  n.journal('b02', { ...n.journals.b02, sessionId: 'sess_other' });
  n.journal('b01', { ...n.journals.b01, landed: { status: 'deferred' }, sonar: undefined });
  assert.deepEqual(await n.check(), [
    'b01: the journal has no final state (deferred)',
    'b01: status committed in the receipt, deferred in the journal',
    `b01: commit ${n.journals.b01.landed.sha} in the receipt, undefined in the journal`,
    'b02: session sess_b in the receipt, sess_other in the journal',
  ]);

  const edited = await night();
  writeFileSync(receiptsPath(edited.runDir), readFileSync(receiptsPath(edited.runDir), 'utf8').replaceAll('sess_b', 'sess_c'));
  edited.journal('b02', { ...edited.journals.b02, sessionId: 'sess_c' });
  const [unreadable, ...more] = await edited.check();
  assert.match(unreadable, /^the receipts cannot be read: .*fingerprint mismatch for lc-night0-b02/);
  assert.deepEqual(more, []);
});
