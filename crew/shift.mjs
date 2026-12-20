// A whole shift: several nights and the steps between them, one after another, with nobody touching it.
// Finished steps are saved, so the same command after a kill goes straight to the step that was running,
// and that night then resumes from its own checkpoint.
// Usage: node crew/shift.mjs <shift.json> <run dir>
// shift.json: [{"name": "...", "run": "<shell command>", "goOn": true}]  goOn: a failure does not stop the later steps,
// but the step stays unfinished: the next run tries it again, and the shift ends with exit 1 so the watchdog starts that run
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { takeLock } from './lock.mjs';
import paths from './paths.cjs';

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

const lastLine = existsSync(join(dir, 'night-shift.log')) ? readFileSync(join(dir, 'night-shift.log'), 'utf8').trim().split('\n').findLast((l) => !l.includes(' watchdog: ')) : undefined;
const left = takeLock(join(dir, 'shift.lock'), 'this shift');
if (left) log(`the run before this one died without an exit line (pid ${left.pid ?? 'unknown'}); its last line was at ${lastLine?.split(' ')[0] ?? 'no time recorded'}`);
log(lastLine ? `shift resumed, already done: ${Object.keys(done).join(', ') || 'no whole step yet'}` : `shift started: ${steps.map((s) => s.name).join(', ')}`);
const failed = [];
for (const { name, run, goOn } of steps) {
  if (done[name]) continue;
  log(`${name}: started`);
  let error = '';
  const code = await new Promise((finish) => {
    const child = spawn(run, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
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
  done[name] = { at: new Date().toISOString(), exit: code };
  writeFileSync(`${statePath}.tmp`, JSON.stringify(done, null, 2));
  renameSync(`${statePath}.tmp`, statePath);
}
if (failed.length) { log(`shift ended with unfinished steps: ${failed.join(', ')}; run the same command to try them again`); process.exit(1); }
log('shift finished');
