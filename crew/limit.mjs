// A shell command with a time limit that, at the limit, ends everything it started and not only the shell.
// night.mjs runs it as a script for its blocking sh: spawnSync's own timeout would leave the shell's children running.
// Usage: node crew/limit.mjs <limit ms> <command>
import { spawn, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const stoppedNote = (limit) => `\nstopped: still running after ${Math.round(limit / 1000)} s`;

const stopTree = (child) => {
  if (process.platform === 'win32') spawnSync(join(process.env.SystemRoot, 'System32', 'taskkill.exe'), ['/pid', String(child.pid), '/T', '/F']);
  else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
};

export const runLimited = (cmd, cwd, limit, env) => new Promise((done) => {
  // its own process group outside Windows, so the stop reaches the whole group
  const child = spawn(cmd, { cwd, shell: true, env, detached: process.platform !== 'win32' });
  let out = '';
  let err = '';
  child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
  child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
  const finish = (code, stopped = '') => { clearTimeout(timer); done({ code, out, err: `${err}${stopped}`, all: `${out}${err}${stopped}`, stopped: Boolean(stopped) }); };
  const timer = setTimeout(() => {
    stopTree(child);
    finish(null, stoppedNote(limit));
  }, limit);
  child.on('error', () => finish(null));
  child.on('close', (code) => finish(code));
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = await runLimited(process.argv[3], process.cwd(), Number(process.argv[2]), process.env);
  process.stdout.write(r.out);
  process.stderr.write(r.err);
  process.exitCode = r.code ?? 1;
}
