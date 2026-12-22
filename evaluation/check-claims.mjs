// Recounts the README's main figures from the published runs and fails when one does not match.
// Usage: npm run check-claims
// With `receipts <run dir> <repo>`: checks a night's Omega proof receipts against its batch journals and git instead.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FileOmegaProofReceiptStore } from '@future-agi/omega-core';
import { receiptsPath } from '../crew/night.mjs';

const fromRepo = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const NIGHTS = ['deprecations', 'compile-errors', 'behaviour', 'sonar-bugs'].map((n) => `runs/shift2-${n}`);
export const HOURS = 6 * 3_600_000;

/** [figure, what the README says, what the runs say]. `read` gives the text of a file in this repo. */
export function claims(read = fromRepo) {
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
  const planted10 = said(/### ([A-Z][a-z]{2,9}) planted bugs: \d{1,3} caught/).toLowerCase();
  return [
    ['batches landed', said(/\b(\d{1,3}) of \d{1,3} batches landed/), landed],
    ['batches planned', said(/\b\d{1,3} of (\d{1,3}) batches landed/), planned],
    ['batches sent back at least once', said(/\b(\d{1,3}) of the \d{1,3} were sent back/), sentBack],
    ['longest silence in the 6 hours, minutes', said(/longest silence in it is ([\d.]{1,6}) minutes/), longest.toFixed(1)],
    ['watchdog restarts in the 6 hours', /watchdog had nothing to restart/.test(readme) ? '0' : 'not found', restarts],
    ['planted bugs', words[planted10] ?? planted10, planted.length],
    ['planted bugs caught', said(/planted bugs: (\d{1,3}) caught/), caught],
  ];
}

const readJson = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
const isFinal = (j) => Boolean(j.sonar) || j.landed?.status === 'refused';
const GIT = process.env.GIT_EXE ?? 'git'; // set it to pin one git binary
const inGit = (repo, sha) => spawnSync(GIT, ['cat-file', '-e', `${sha}^{commit}`], { cwd: repo }).status === 0;

// [holds, what is wrong when it does not], for one receipt against its batch's journal
const RECEIPT_RULES = [
  [({ j }) => isFinal(j), ({ j }) => `the journal has no final state (${j.landed?.status ?? 'not landed'})`],
  [({ r, j }) => r.metadata?.session === (j.sessionId ?? null), ({ r, j }) => `session ${r.metadata?.session} in the receipt, ${j.sessionId} in the journal`],
  [({ r, j }) => r.metadata?.status === j.landed?.status, ({ r, j }) => `status ${r.metadata?.status} in the receipt, ${j.landed?.status} in the journal`],
  [({ r, j }) => r.subject.ref === (j.landed?.sha ?? j.landed?.reverted), ({ r, j }) => `commit ${r.subject.ref} in the receipt, ${j.landed?.sha ?? j.landed?.reverted} in the journal`],
  // without the project's repository (a judge's check) git cannot be asked
  [({ r, repo }) => !repo || !r.subject.ref || inGit(repo, r.subject.ref), ({ r }) => `commit ${r.subject.ref} is not in git`],
];

function receiptProblems(id, j, receipts, repo) {
  if (!receipts.length) return isFinal(j) ? [`${id}: no receipt, the journal says ${j.landed.status}`] : [];
  if (receipts.length > 1) return [`${id}: ${receipts.length} receipts`];
  const at = { r: receipts[0], j, repo };
  return RECEIPT_RULES.filter(([holds]) => !holds(at)).map(([, wrong]) => `${id}: ${wrong(at)}`);
}

/** Every receipt of a night that is missing or does not match its journal or git, one line each; none when all match. */
export async function receiptMismatches(runDir, repo) {
  const night = basename(runDir);
  let records;
  // Omega refuses to read a store whose receipt no longer matches its fingerprint
  try { records = await new FileOmegaProofReceiptStore(receiptsPath(runDir)).list(); } catch (error) { return [`the receipts cannot be read: ${error.message}`]; }
  if (!existsSync(join(runDir, 'plan.json'))) throw new Error(`no plan.json in ${runDir}: not a night's run folder`);
  const ids = readJson(join(runDir, 'plan.json')).batches.map((b) => b.id);
  const of = (id) => records.filter((x) => x.receipt.subject?.id === `${night}/${id}`).map((x) => x.receipt);
  const strays = records.filter((x) => !ids.some((id) => x.receipt.subject?.id === `${night}/${id}`)).map((x) => `${x.id}: no batch of this night`);
  return [...ids.flatMap((id) => receiptProblems(id, readJson(join(runDir, 'batches', `${id}.json`)), of(id), repo)), ...strays];
}

const isMain = import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain && process.argv[2] === 'receipts') {
  const [runDir, repo] = process.argv.slice(3);
  if (!runDir || !repo) throw new Error('usage: node evaluation/check-claims.mjs receipts <run dir> <repo>');
  const wrong = await receiptMismatches(resolve(runDir), resolve(repo));
  for (const line of wrong) console.log(`MISMATCH  ${line}`);
  if (wrong.length) process.exitCode = 1;
  else console.log(`OK        every receipt in ${runDir} matches its journal and git`);
} else if (isMain) {
  for (const [name, claim, counted] of claims()) {
    const ok = claim === String(counted);
    if (!ok) process.exitCode = 1;
    console.log(`${ok ? 'OK      ' : 'MISMATCH'}  ${name}: README says ${claim}, the runs say ${counted}`);
  }
  console.log('Not checked: spending. Its ledger is kept outside this repo.');
}
