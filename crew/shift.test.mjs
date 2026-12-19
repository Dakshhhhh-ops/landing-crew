import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
mkdirSync(join(root, 'work'), { recursive: true });
const dir = mkdtempSync(join(root, 'work', 'shift-test-'));
after(() => rmSync(dir, { recursive: true, force: true }));

test('a stopped shift starts again at the step that failed, and never repeats a finished one', () => {
  const file = join(dir, 'shift.json');
  const mark = join(dir, 'mark').replaceAll('\\', '/');
  const node = (code) => `node -e "${code}"`;
  writeFileSync(file, JSON.stringify([
    { name: 'one', run: node(`require('fs').appendFileSync('${mark}','1');console.log('2026-01-01T00:00:00.000Z land.committed batch=b01');console.log('noise')`) },
    { name: 'shaky', run: node('process.exit(3)'), goOn: true },
    { name: 'two', run: node(`const fs=require('fs');fs.appendFileSync('${mark}','2');process.exit(fs.existsSync('${mark}.ok')?0:1)`) },
  ]));
  const run = () => spawnSync(process.execPath, ['crew/shift.mjs', file, join(dir, 'run')], { cwd: root, encoding: 'utf8' });
  assert.equal(run().status, 1);
  writeFileSync(`${mark}.ok`, '');
  assert.equal(run().status, 0);
  assert.equal(readFileSync(mark, 'utf8'), '122');
  const log = readFileSync(join(dir, 'run', 'night-shift.log'), 'utf8');
  assert.match(log, /land\.committed batch=b01/);
  assert.match(log, /resumed, already done: one, shaky/);
  assert.match(log, /shift finished\n$/);
  assert.doesNotMatch(log, /noise/);
});
