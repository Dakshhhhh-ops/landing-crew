import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { again } from './report-again.mjs';

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const listing = (dir) => readdirSync(dir, { recursive: true }).sort()
  .map((f) => [f, statSync(join(dir, f)).isDirectory() ? 'folder' : readFileSync(join(dir, f), 'utf8')]);

test('an old night is rendered again from its own records, outside its run folder', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'report-again-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  process.env.LANDING_CREW_SPEND_FILE = join(root, 'no-ledger.json');
  const run = join(root, 'runs', 'night1');
  mkdirSync(join(run, 'batches'), { recursive: true });
  const log = [
    { ts: '2026-12-22T16:00:00Z', event: 'night.started', head: 'a60e1da6' },
    { ts: '2026-12-22T16:10:00Z', event: 'budget.settled', used: 100, limit: 1000 },
    { ts: '2026-12-22T16:20:00Z', event: 'land.committed', batch: 'b01', status: 'committed', sha: SHA },
    { ts: '2026-12-22T16:21:00Z', event: 'gate.pull-request', number: 7, repo: 'owner/repo' },
    { ts: '2026-12-22T16:30:00Z', event: 'tests.full', status: 'passed', exit: 0, head: SHA },
  ];
  writeFileSync(join(run, 'log.jsonl'), log.map((e) => JSON.stringify(e)).join('\n'));
  writeFileSync(join(run, 'plan.json'), JSON.stringify({ pkg: 'typeorm', batches: [{ id: 'b01', files: ['a.ts'] }] }));
  writeFileSync(join(run, 'batches', 'b01.json'), JSON.stringify({ id: 'b01', attempts: 1, landed: { status: 'committed', sha: SHA } }));
  writeFileSync(join(run, 'batches', 'b02.json'), JSON.stringify({ id: 'b02', attempts: 0, landed: { status: 'refused', reasons: ['night budget reached'] } }));
  writeFileSync(join(run, 'morning-report.md'), '# NOT READY\r\n## Not checked\r\n- a route\r\n');
  writeFileSync(join(run, 'morning-comic.svg'), '<svg/>');
  const before = listing(run);
  const out = join(root, 'docs', 'night1.md');
  mkdirSync(join(root, 'docs'));

  await again(run, out, new Date('2026-12-23T08:00:00Z'));
  const md = readFileSync(out, 'utf8');
  assert.deepEqual(listing(run), before, 'nothing written into the run folder');
  assert.equal(md.split('\n')[0], "> Made again on 23 December 2026 from this night's records in [runs/night1](<../runs/night1>), with newer report code. The original: [morning-report.md](<../runs/night1/morning-report.md>).");
  assert.match(md.split('\n')[2], /^# /);
  assert.ok(md.includes('![Morning comic](../runs/night1/morning-comic.svg)'));
  assert.ok(md.includes(`[\`a1b2c3d4\`](<https://github.com/owner/repo/commit/${SHA}>)`), 'repoUrl from the pull request event');
  assert.ok(md.includes('[pull request #7](<https://github.com/owner/repo/pull/7>)'));
  assert.match(md, /head \[`a1b2c3d4`\]/);
  assert.match(md, /Night budget: \*\*100\*\* of 1000 tokens used; 1 batch did not start because of it\./);
  assert.match(md, /## Not checked\nThe impact map was not made again; see the original report\.\n/);
  await assert.rejects(again(run, join(run, 'again.md')), /outside the run folder/);

  rmSync(join(run, 'morning-report.md'));
  rmSync(join(run, 'morning-comic.svg'));
  await again(run, out, new Date('2026-12-23T08:00:00Z'));
  const bare = readFileSync(out, 'utf8');
  assert.match(bare.split('\n')[0], /with newer report code\. This night never wrote a report of its own\.$/);
  assert.doesNotMatch(bare, /Morning comic|## Not checked/);
});
