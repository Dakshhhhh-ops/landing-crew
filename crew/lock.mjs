// One owner at a time for a checkout or a run folder. A lock whose process is gone (killed, or before the last reboot) is taken over.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { uptime } from 'node:os';

// Also true for another program that got the same pid, so nothing is ever killed because of this answer.
export const alive = ({ pid, at } = {}) => {
  if (!pid || Date.parse(at) < Date.now() - uptime() * 1000) return false;
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
};

// Returns the owner that died without letting go, if there was one. Throws when the owner is still running.
export function takeLock(path, what) {
  const mine = JSON.stringify({ pid: process.pid, at: new Date().toISOString() });
  let left;
  for (;;) {
    try { writeFileSync(path, mine, { flag: 'wx' }); break; } catch (error) { if (error.code !== 'EEXIST') throw error; }
    try { left = JSON.parse(readFileSync(path, 'utf8')); } catch { left = {}; } // killed while writing it
    if (alive(left)) throw new Error(`${what} is already running (pid ${left.pid}, since ${left.at})`);
    rmSync(path, { force: true });
  }
  process.on('exit', () => rmSync(path, { force: true }));
  return left;
}
