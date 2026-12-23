// A whole shift: several nights and the steps between them, one after another, with nobody touching it.
// Finished steps are saved, so the same command after a kill goes straight to the step that was running,
// and that night then resumes from its own checkpoint.
// Usage: node crew/shift.mjs <shift.json> <run dir>
// shift.json: [{"name": "...", "run": "<shell command>", "goOn": true}]  goOn: a failure does not stop the later steps,
// but the step stays unfinished: the next run tries it again, and the shift ends with exit 1 so the watchdog starts that run
// Env: LC_SHIFT_HOURS: stop that many hours after the shift's first start (restarts keep it). Every step gets the stop time
// as LC_STOP_AT; after it no new step starts, only a step a crash cut off, and the shift ends with exit 0, naming the steps
// still open: those not started, and those that ended after the stop time and so were not saved as done.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { takeLock } from './lock.mjs';
import paths from './paths.cjs';
import { shiftHours } from './stop-time.mjs';

const hours = shiftHours();
const [file, dir] = process.argv.slice(2).map(paths.insideProject);
const steps = JSON.parse(readFileSync(file, 'utf8'));
mkdirSync(dir, { recursive: true });
const statePath = join(dir, 'shift-state.json');
const done = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
const log = (text) => {
  const line = `${new Date().toISOString()} ${text}`;
  appendFileSync(join(dir, 'night-shift.log'), `${line}\n`);
  console.log(line);
};

const logLines = existsSync(join(dir, 'night-shift.log')) ? readFileSync(join(dir, 'night-shift.log'), 'utf8').trim().split('\n').filter(Boolean) : [];
const lastLine = logLines.findLast((l) => !l.includes(' watchdog: '));
const recordedStart = () => Date.parse(logLines.find((l) => l.includes(' shift started: '))?.split(' ')[0]) || Date.now();
const stopAt = hours === null ? null : recordedStart() + hours * 3_600_000;
const pastStop = () => stopAt !== null && Date.now() >= stopAt;
const stepEnv = stopAt === null ? process.env : { ...process.env, LC_STOP_AT: new Date(stopAt).toISOString() };
// a crash cut it off: its last line is a start, or an exit that is not 0
function cutOff(name) {
  const last = logLines.map((l) => l.slice(l.indexOf(' ') + 1)).findLast((l) => l.startsWith(`${name}: `))?.slice(name.length + 2);
  return last === 'started' || (last?.startsWith('finished with exit ') && last !== 'finished with exit 0');
}

const left = takeLock(join(dir, 'shift.lock'), 'this shift');
if (left) log(`the run before this one died without an exit line (pid ${left.pid ?? 'unknown'}); its last line was at ${lastLine?.split(' ')[0] ?? 'no time recorded'}`);
log(lastLine ? `shift resumed, already done: ${Object.keys(done).join(', ') || 'no whole step yet'}` : `shift started: ${steps.map((s) => s.name).join(', ')}`);
const failed = [];
const open = []; // not started, or ended after the stop time and so not saved as done
for (const { name, run, goOn } of steps) {
  if (done[name]) continue;
  if (pastStop() && !cutOff(name)) { open.push(name); continue; }
  log(`${name}: started`);
  let error = '';
  const code = await new Promise((finish) => {
    const child = spawn(run, { shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: stepEnv });
    for (const out of [child.stdout, child.stderr]) {
      out.setEncoding('utf8');
      let rest = '';
      out.on('data', (text) => {
        const lines = (rest + text).split(/\r?\n/);
        rest = lines.pop();
        // a night stamps its own lines; keep those, and leave the rest of its output out of the shift log
        for (const l of lines) if (/^\d{4}-\d\d-\d\dT\S+ (?!checkpoint)/.test(l)) appendFileSync(join(dir, 'night-shift.log'), `${l.slice(0, 600)}\n`);
      });
    }
    child.stderr.on('data', (text) => { error = (error + text).slice(-4000); });
    child.on('error', () => finish(1));
    child.on('close', finish);
  });
  log(`${name}: finished with exit ${code}${code !== 0 && error ? `: ${(/^\w*Error: .*$/m.exec(error)?.[0] ?? error.slice(-300)).replace(/\s+/g, ' ').trim().slice(0, 300)}` : ''}`);
  if (code !== 0 && !goOn) { log('shift stopped; run the same command to try this step again'); process.exit(1); }
  if (code !== 0) { failed.push(name); continue; }
  // after the stop time its night may have left batches, so it is not saved as done: more hours go on there
  if (pastStop()) { open.push(name); continue; }
  done[name] = { at: new Date().toISOString(), exit: code };
  writeFileSync(`${statePath}.tmp`, JSON.stringify(done, null, 2));
  renameSync(`${statePath}.tmp`, statePath);
}
if (failed.length) { log(`shift ended with unfinished steps: ${failed.join(', ')}; run the same command to try them again`); process.exit(1); }
if (open.length) {
  log(`shift stopped on time, ${hours} h after its start; still open: ${open.join(', ')}. To go on, run the same command with a higher LC_SHIFT_HOURS`);
  process.exit(0);
}
log('shift finished');
