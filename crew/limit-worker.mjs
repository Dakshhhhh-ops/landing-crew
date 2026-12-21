// The worker thread behind runLimitedSync in crew/limit.mjs: runs one command and wakes the waiting thread with its result.
import { workerData } from 'node:worker_threads';
import { runLimited } from './limit.mjs';

const { cmd, cwd, limit, env, port, flag } = workerData;
const send = (r) => {
  port.postMessage(r);
  Atomics.store(flag, 0, 1);
  Atomics.notify(flag, 0);
};
runLimited(cmd, cwd, limit, env).then(send, (e) => send({ code: null, out: '', err: String(e), all: String(e), stopped: false }));
