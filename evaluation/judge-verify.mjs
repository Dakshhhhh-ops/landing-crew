// One command for a judge in a fresh clone, with no keys and no model: it runs the checks this repo already has and
// ends with one PASS, FAIL or SKIPPED line for each. A check's result is its exit code and nothing else.
// Usage: npm run judge-verify for the quick checks, npm run judge-verify -- --full for the slow ones too, or
// node evaluation/judge-verify.mjs --checks <file.json> to run another list (the tests do).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runLimited } from '../crew/limit.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MINUTE = 60_000;
const TAIL = 15;
const OMEGA = 'node_modules/@future-agi/omega-core';

// `needs`: what a copy must have for the check to mean anything. `full`: too slow for a judge's two minutes, run only
// with --full. `alone`: the plug-test kills nights against the clock, so nothing else runs beside it. `note`: said
// before the check starts. plug-test passes in about 3.5 minutes on GitHub, and took over 15 on a slow laptop on battery.
// The quick checks' limits keep the default run under two minutes even when one hangs.
export const CHECKS = [
  { what: "this README's main numbers, recounted from the logs", cmd: 'npm run check-claims', limit: 1.5 * MINUTE, needs: [OMEGA, 'runs/shift2/night-shift.log'] },
  { what: "each published night, read back with Omega's own stores", cmd: 'npm run verify', limit: 1.5 * MINUTE, needs: [OMEGA, 'runs'] },
  { what: 'Omega shift8 public journal vs checkpoint (private worker sessions excluded)', cmd: 'npm run replay -- runs/shift8-sonar-bugs --journal-only', limit: 1.5 * MINUTE, needs: [OMEGA, 'runs/shift8-sonar-bugs/plan.json'] },
  { what: 'a small night with a stand-in Tirion plays the same steps in the same order again', cmd: 'npm run preflight', limit: 15 * MINUTE, full: true, needs: [OMEGA, 'node_modules/typescript', 'crew/test-fixture'] },
  { what: 'nights killed again and again repeat no finished step', cmd: 'npm run plug-test', limit: 45 * MINUTE, needs: [OMEGA, 'crew/test-fixture'], full: true, alone: true,
    note: 'plug-test runs alone now. It can take from a few minutes to half an hour on a slow laptop.' },
];

const LABEL = { pass: 'PASS     ', fail: 'FAIL     ', skip: 'SKIPPED  ' };

const missingOf = (check) => (check.needs ?? []).find((path) => !existsSync(join(ROOT, path)));
const why = (path) => `${path} is missing${path.startsWith('node_modules') ? ': run npm ci first' : ' in this copy'}`;
const lastLines = (text) => text.trimEnd().split(/\r?\n/).slice(-TAIL).map((l) => `  ${l}`).join('\n');

async function run(check) {
  const missing = missingOf(check);
  if (missing) return { line: `${LABEL.skip}${check.what}: ${why(missing)}` };
  if (check.note) console.log(check.note);
  const start = Date.now();
  const r = await runLimited(check.cmd, ROOT, check.limit ?? 3 * MINUTE);
  const failed = r.code !== 0;
  const stopped = r.stopped ? ', stopped: still running at its time limit' : '';
  if (failed) console.log(`\n${check.what}: FAIL, its last ${TAIL} lines:\n${lastLines(r.all)}`);
  return { line: `${LABEL[failed ? 'fail' : 'pass']}${check.what} (${((Date.now() - start) / 1000).toFixed(1)} s)${stopped}`, failed };
}

/** Runs the checks, those not `alone` side by side, and returns one result per check in the order given. */
export async function runChecks(checks) {
  const results = new Map();
  await Promise.all(checks.filter((c) => !c.alone).map(async (c) => results.set(c, await run(c))));
  for (const c of checks.filter((c) => c.alone)) results.set(c, await run(c));
  return checks.map((c) => results.get(c));
}

/** The line that names the checks left out without --full, and how to run them; none when nothing was left out. */
export function notRunLine(left) {
  if (!left.length) return null;
  const them = left.length === 1 ? 'it' : 'them';
  return `Not run: ${left.map((c) => c.cmd).join(' and ')}. npm run judge-verify -- --full runs ${them} too.`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf('--checks');
  const listed = at < 0 ? CHECKS : JSON.parse(readFileSync(process.argv[at + 1], 'utf8'));
  const full = process.argv.includes('--full');
  const checks = listed.filter((c) => full || !c.full);
  console.log(`Running ${checks.length} checks.`);
  const results = await runChecks(checks);
  console.log('');
  for (const r of results) console.log(r.line);
  const notRun = notRunLine(listed.filter((c) => !checks.includes(c)));
  if (notRun) console.log(notRun);
  if (results.some((r) => r.failed)) process.exitCode = 1;
}
