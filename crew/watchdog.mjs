// Keeps a shift alive: runs crew/shift.mjs and, when it ends before it is done, starts the same command again.
// It writes why and when to the shift's own log, waits longer after every try, and gives up after MAX tries in a row.
// Start it outside a terminal or chat session that may close: the watchdog dies with whatever started it.
// Usage: node crew/watchdog.mjs <shift.json> <run dir>
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeLock } from './lock.mjs';
import { waitForNetwork } from './network.mjs';
import paths from './paths.cjs';

const MAX = 5;
const FIRST_WAIT = Number(process.env.WATCHDOG_WAIT ?? 30); // seconds; doubles after every failed try
const HEALTHY = 30 * 60_000; // a run this long means the shift got going again, so the count starts over

const [file, dir] = process.argv.slice(2).map(paths.insideProject);
mkdirSync(dir, { recursive: true });
const log = (text) => {
  const line = `${new Date().toISOString()} watchdog: ${text}`;
  appendFileSync(join(dir, 'night-shift.log'), `${line}\n`);
  console.log(line);
};
takeLock(join(dir, 'watchdog.lock'), 'the watchdog of this shift');
log(`started (pid ${process.pid})`); // every start is logged, so a restart made by hand shows up as a start with no restart line before it

let stopping = false;
process.on('SIGINT', () => { stopping = true; }); // Ctrl-C reaches the shift too
for (let tries = 0; ;) {
  const started = Date.now();
  const end = await new Promise((done) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('shift.mjs', import.meta.url)), file, dir], { stdio: ['ignore', 'inherit', 'pipe'] });
    let error = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (text) => { error = (error + text).slice(-2000); });
    child.on('error', (e) => done({ why: e.message }));
    child.on('close', (code, signal) => done({ code, why: `${signal ? `killed by ${signal}` : `exit ${code}`}${error ? `: ${(/^\w*Error: .*$/m.exec(error)?.[0] ?? error).replace(/\s+/g, ' ').trim().slice(0, 300)}` : ''}` }));
  });
  if (end.code === 0) break;
  if (stopping) { log('stopped by hand, not starting again'); process.exit(1); }
  tries = Date.now() - started > HEALTHY ? 1 : tries + 1;
  if (tries > MAX) { log(`shift ended (${end.why}); giving up after ${MAX} restarts in a row`); process.exit(1); }
  const wait = FIRST_WAIT * 2 ** (tries - 1);
  log(`shift ended (${end.why}); restart ${tries} of ${MAX} in ${wait} s`);
  await new Promise((r) => setTimeout(r, wait * 1000));
  if (await waitForNetwork((event, data) => log(`${event} ${JSON.stringify(data)}`))) tries = 0; // the line was down, so that try does not count
}
