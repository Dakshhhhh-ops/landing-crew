// A shell command with a time limit that, at the limit, ends everything it started and not only the shell.
// spawnSync's own timeout would leave the shell's children running, so the blocking form waits for a worker thread
// that runs the same non-blocking one (crew/limit-worker.mjs).
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { MessageChannel, SHARE_ENV, Worker, receiveMessageOnPort } from 'node:worker_threads';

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

// runLimited, blocking: this thread sleeps until the worker has the result.
export const runLimitedSync = (cmd, cwd, limit, env) => {
  const flag = new Int32Array(new SharedArrayBuffer(4));
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(new URL('./limit-worker.mjs', import.meta.url), {
    workerData: { cmd, cwd, limit, env, port: port2, flag }, transferList: [port2],
    env: SHARE_ENV, // the real process.env: a worker's own copy is case-sensitive on Windows and misses SystemRoot for taskkill
    execArgv: [], // not the parent's --import: the plug tests' kill hook would load Omega again for every command (5 s each)
  });
  // a worker that cannot even start never signals; give up a minute after the limit
  Atomics.wait(flag, 0, 0, limit + 60_000);
  const r = receiveMessageOnPort(port1)?.message;
  port1.close();
  void worker.terminate();
  return r ?? { code: null, out: '', err: 'the command could not be run', all: 'the command could not be run', stopped: false };
};
