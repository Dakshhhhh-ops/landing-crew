// Recounts the README's main figures from the published runs and fails when one does not match.
// Usage: node evaluation/check-claims.mjs [repo folder]
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.argv[2] ?? join(fileURLToPath(import.meta.url), '..', '..'));
const read = (f) => readFileSync(join(root, f), 'utf8');
const NIGHTS = ['deprecations', 'compile-errors', 'behaviour', 'sonar-bugs'].map((n) => `runs/shift2-${n}`);
const HOURS = 6 * 3_600_000;

let planned = 0;
let landed = 0;
let sentBack = 0;
for (const night of NIGHTS) {
  const log = read(`${night}/log.jsonl`).trim().split('\n').map((l) => JSON.parse(l));
  const batches = (keep) => new Set(log.filter(keep).map((e) => e.batch)).size;
  planned += JSON.parse(read(`${night}/plan.json`)).batches.length;
  landed += batches((e) => e.event === 'land.committed');
  sentBack += batches((e) => e.event === 'verify.fail' || (e.event === 'handoff' && ['verifier', 'gate'].includes(e.from) && e.to === 'migrator'));
}

// the unattended window starts at line 76; the first line after the six hours closes the last gap
const lines = read('runs/shift2/night-shift.log').split(/\r?\n/).slice(75).filter((l) => /^\d{4}-\d\d-\d\dT/.test(l));
const time = (l) => Date.parse(l.split(' ')[0]);
const after = lines.findIndex((l) => time(l) >= time(lines[0]) + HOURS);
if (after < 0) throw new Error('the log ends before the six hours do');
const night = lines.slice(0, after + 1);
const longest = Math.max(...night.slice(1).map((l, i) => time(l) - time(night[i]))) / 60_000;
const restarts = night.slice(0, -1).filter((l) => l.includes('watchdog:')).length;

const planted = Object.entries(JSON.parse(read('runs/planted-bugs/results.json'))).filter(([name]) => name !== 'baseline');
const caught = planted.filter(([, bug]) => Object.values(bug.checks).some((c) => c.caught === true)).length;

const readme = read('README.md');
const said = (pattern) => readme.match(pattern)?.[1] ?? 'not found';
const words = { ten: '10' };
const planted10 = said(/### (\w+) planted bugs: \d+ caught/).toLowerCase();
const rows = [
  ['batches landed', said(/(\d+) of \d+ batches landed/), landed],
  ['batches planned', said(/\d+ of (\d+) batches landed/), planned],
  ['batches sent back at least once', said(/(\d+) of the \d+ were sent back/), sentBack],
  ['longest silence in the 6 hours, minutes', said(/longest silence in it is ([\d.]+) minutes/), longest.toFixed(1)],
  ['watchdog restarts in the 6 hours', /watchdog had nothing to restart/.test(readme) ? '0' : 'not found', restarts],
  ['planted bugs', words[planted10] ?? planted10, planted.length],
  ['planted bugs caught', said(/planted bugs: (\d+) caught/), caught],
];
for (const [name, claim, counted] of rows) {
  const ok = claim === String(counted);
  if (!ok) process.exitCode = 1;
  console.log(`${ok ? 'OK      ' : 'MISMATCH'}  ${name}: README says ${claim}, the runs say ${counted}`);
}
console.log('Not checked: spending. Its ledger is kept outside this repo.');
