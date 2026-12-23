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
    { name: 'shaky', run: node(`process.exit(require('fs').existsSync('${mark}.ok')?0:3)`), goOn: true },
    { name: 'two', run: node(`const fs=require('fs');fs.appendFileSync('${mark}','2');process.exit(fs.existsSync('${mark}.ok')?0:1)`) },
  ]));
  const run = () => spawnSync(process.execPath, ['crew/shift.mjs', file, join(dir, 'run')], { cwd: root, encoding: 'utf8' });
  assert.equal(run().status, 1);
  writeFileSync(`${mark}.ok`, '');
  assert.equal(run().status, 0);
  assert.equal(readFileSync(mark, 'utf8'), '122');
  const log = readFileSync(join(dir, 'run', 'night-shift.log'), 'utf8');
  assert.match(log, /land\.committed batch=b01/);
  assert.match(log, /shaky: finished with exit 3/);
  assert.match(log, /resumed, already done: one\n/); // the failed step was tried again
  assert.match(log, /shift finished\n$/);
  assert.doesNotMatch(log, /noise/);
});

test('stop time: after LC_SHIFT_HOURS only the step a crash cut off runs again, and the shift ends on time without a restart', () => {
  const run = join(dir, 'timed');
  const file = join(dir, 'timed.json');
  const mark = join(dir, 'timed-mark').replaceAll('\\', '/');
  const step = (name) => ({ name, run: `node -e "require('fs').appendFileSync('${mark}','${name}='+process.env.LC_STOP_AT+'\\n')"` });
  writeFileSync(file, JSON.stringify([step('one'), step('two')]));
  const start = new Date(Date.now() - 3 * 3_600_000).toISOString();
  mkdirSync(run, { recursive: true });
  writeFileSync(join(run, 'night-shift.log'), `${start} shift started: one, two\n${start} one: started\n`);
  const watch = (hours) => spawnSync(process.execPath, ['crew/watchdog.mjs', file, run], { cwd: root, encoding: 'utf8', env: { ...process.env, WATCHDOG_WAIT: '0.2', LANDING_CREW_PING: 'data:,online', LC_SHIFT_HOURS: hours } });
  const marks = () => readFileSync(mark, 'utf8').trim().split('\n');
  const stopAt = new Date(Date.parse(start) + 3_600_000).toISOString();

  const r = watch('1');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(marks(), [`one=${stopAt}`], 'the cut-off step ran once with the stop time, the next did not start');
  let log = readFileSync(join(run, 'night-shift.log'), 'utf8');
  assert.doesNotMatch(log, /restart/);
  assert.match(log, /shift stopped on time, 1 h after its start; still open: one, two\. To go on, run the same command with a higher LC_SHIFT_HOURS\n$/);

  const again = watch('1');
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.equal(marks().length, 1, 'nothing ran');
  assert.match(readFileSync(join(run, 'night-shift.log'), 'utf8'), /still open: one, two\. To go on, run the same command with a higher LC_SHIFT_HOURS\n$/);

  const more = watch('100');
  assert.equal(more.status, 0, more.stdout + more.stderr);
  assert.deepEqual(marks().slice(1), [`one=${new Date(Date.parse(start) + 100 * 3_600_000).toISOString()}`, `two=${new Date(Date.parse(start) + 100 * 3_600_000).toISOString()}`]);
  log = readFileSync(join(run, 'night-shift.log'), 'utf8');
  assert.match(log, /shift finished\n$/);

  const bad = spawnSync(process.execPath, ['crew/shift.mjs', file, join(dir, 'bad')], { cwd: root, encoding: 'utf8', env: { ...process.env, LC_SHIFT_HOURS: '6,5' } });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /LC_SHIFT_HOURS must be a number of hours above 0, not "6,5"/);
  assert.equal(marks().length, 3, 'nothing started');
});

test('plug: the watchdog restarts a killed shift with the reason in the log, never runs two, and gives up in the end', () => {
  const run = join(dir, 'watched');
  const file = join(dir, 'watched.json');
  const mark = join(dir, 'watched-mark').replaceAll('\\', '/');
  const step = join(dir, 'step.mjs');
  // first run: kill the shift itself. Second: fail with an error. Third: try to start a second copy, then finish.
  writeFileSync(step, `import { appendFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
appendFileSync('${mark}', 'x');
const n = readFileSync('${mark}', 'utf8').length;
if (n === 1) { process.kill(JSON.parse(readFileSync(process.argv[2] + '/shift.lock', 'utf8')).pid, 'SIGKILL'); process.exit(); }
if (n === 2) throw new Error('out of luck');
for (const tool of ['shift', 'watchdog']) appendFileSync('${mark}.second', spawnSync(process.execPath, ['crew/' + tool + '.mjs', process.argv[3], process.argv[2]], { encoding: 'utf8' }).stderr);
`);
  writeFileSync(file, JSON.stringify([{ name: 'only', run: `node "${step}" "${run}" "${file}"` }]));
  const watch = (shift, into) => spawnSync(process.execPath, ['crew/watchdog.mjs', shift, into], { cwd: root, encoding: 'utf8', env: { ...process.env, WATCHDOG_WAIT: '0.2', LANDING_CREW_PING: 'data:,online' } });
  const r = watch(file, run);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const log = readFileSync(join(run, 'night-shift.log'), 'utf8');
  assert.equal(log.match(/only: started/g).length, 3, log);
  assert.match(log, /watchdog: started \(pid \d+\)/);
  assert.match(log, /watchdog: shift ended \((exit \d+|killed by SIGKILL)\); restart 1 of 5/);
  assert.match(log, /died without an exit line \(pid \d+\); its last line was at 20/);
  assert.match(log, /only: finished with exit 1: Error: out of luck/);
  assert.match(log, /restart 2 of 5 in 0\.4 s/);
  assert.match(log, /shift finished\n$/);
  const second = readFileSync(`${mark}.second`, 'utf8');
  assert.match(second, /this shift is already running/);
  assert.match(second, /the watchdog of this shift is already running/);

  writeFileSync(file, JSON.stringify([{ name: 'never', run: 'node -e "process.exit(4)"' }]));
  const hopeless = watch(file, join(dir, 'hopeless'));
  assert.equal(hopeless.status, 1);
  assert.match(hopeless.stdout, /giving up after 5 restarts in a row/);
});
