// Checks what the published nights recorded, for a judge with no key and no network, with Omega's own stores.
// Usage: npm run verify, or node evaluation/verify.mjs [runs/<night> ...]
// Without arguments: every night in runs/ that has Omega's tool journal. Exit code 1 when any check fails.
// The stores only ever see copies in a temp folder: a store may write to the file it opens.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FileOmegaAuditLogStore, FileOmegaDurableTaskJournalStore, FileOmegaProofReceiptStore, readAuditChainAnchor, verifyOmegaAuditLogChain } from '@future-agi/omega-core';
import { auditKey, auditPath } from '../crew/permissions.mjs';
import { receiptsPath } from '../crew/night.mjs';
import { HOURS, receiptMismatches } from './check-claims.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILES = ['tool-journal.json', 'proof-receipts.json', 'audit.json', 'audit.json.anchor', 'plan.json', 'log.jsonl'];
const SHIFT_LOG = 'runs/shift2/night-shift.log';

// A copy of what the checks read: Omega's files, the plan and the batch journals the receipts are compared with.
function copyNight(dir, into) {
  const to = join(into, basename(dir)); // receipts name their night by the folder's name
  mkdirSync(to);
  for (const f of FILES) if (existsSync(join(dir, f))) cpSync(join(dir, f), join(to, f));
  const batches = join(dir, 'batches');
  if (existsSync(batches)) cpSync(batches, join(to, 'batches'), { recursive: true, filter: (src) => statSync(src).isDirectory() || src.endsWith('.json') });
  return to;
}

async function steps(night) {
  if (!existsSync(join(night, 'tool-journal.json'))) return [false, 'no tool journal'];
  const records = await new FileOmegaDurableTaskJournalStore(join(night, 'tool-journal.json')).list();
  const done = records.filter((r) => r.status === 'succeeded').length;
  return [records.length > 0, `${records.length} steps recorded in Omega's tool journal, ${done} succeeded`];
}

// A repair commit is logged with its round; any other second commit of a batch is one too many.
function commits(night) {
  const events = existsSync(join(night, 'log.jsonl')) ? readFileSync(join(night, 'log.jsonl'), 'utf8').split('\n') : [];
  const landed = new Map();
  for (const line of events) {
    let e;
    try { e = JSON.parse(line); } catch { continue; } // a kill can leave a half-written line
    if (e.event === 'land.committed' && !('repair' in e)) landed.set(e.batch, (landed.get(e.batch) ?? 0) + 1);
  }
  const twice = [...landed].filter(([, n]) => n > 1).map(([batch, n]) => `${batch} x${n}`);
  return [twice.length === 0, `${twice.length} batches with more than one landed commit that no repair explains${twice.length ? `: ${twice.join(', ')}` : ''}`];
}

async function receipts(night) {
  if (!existsSync(receiptsPath(night))) return [null, 'no proof receipts: made before they existed'];
  const count = (await new FileOmegaProofReceiptStore(receiptsPath(night)).list().catch(() => [])).length;
  const wrong = await receiptMismatches(night);
  return [wrong.length === 0, wrong.length ? `receipts: ${wrong.join('; ')}` : `${count} receipts present and unchanged`];
}

async function audit(night) {
  const path = auditPath(night);
  if (!existsSync(path)) return [null, 'no audit log: made before it existed'];
  const key = auditKey(basename(night));
  let entries;
  try { entries = await new FileOmegaAuditLogStore(path, key).list(); } catch (error) { return [false, `the audit log cannot be read: ${error.message}`]; }
  entries.sort((a, b) => a.entryId.localeCompare(b.entryId)); // list() is newest first; the id holds the position
  const v = verifyOmegaAuditLogChain(entries, { key, anchor: await readAuditChainAnchor(path, key) });
  if (!v.ok) return [false, `audit chain broken at entry ${v.firstBreak.index}: ${v.firstBreak.message}`];
  const denied = entries.filter((e) => e.authorization.decision === 'deny').length;
  return [true, `audit chain whole: ${entries.length} decisions, ${denied} denied`];
}

/** [ok, text] per check of one night's run folder; ok is null for what cannot be checked. */
export async function verifyNight(dir) {
  const into = mkdtempSync(join(tmpdir(), 'landing-crew-verify-'));
  try {
    const night = copyNight(dir, into);
    const checks = [() => steps(night), () => commits(night), () => receipts(night), () => audit(night)];
    const results = [];
    for (const check of checks) results.push(await Promise.resolve().then(check).catch((error) => [false, error.message]));
    return results;
  } finally {
    rmSync(into, { recursive: true, force: true });
  }
}

// The watchdog restarts a stopped shift and says so first; a start with no restart line since the last start
// was made by hand. A stretch runs from a start by hand to the last line before the next one.
export function longestUnattended(text) {
  let from = null;
  let last = null;
  let restarted = false;
  let longest = { ms: 0 };
  const close = () => { if (from !== null && last - from > longest.ms) longest = { ms: last - from, from, to: last }; };
  for (const line of text.split(/\r?\n/).filter((l) => /^\d{4}-\d\d-\d\dT/.test(l))) {
    const at = Date.parse(line.slice(0, line.indexOf(' ')));
    const what = line.slice(line.indexOf(' ') + 1);
    if (what.startsWith('shift started') || what.startsWith('shift resumed')) {
      if (!restarted) { close(); from = at; }
      restarted = false;
    } else if (what.startsWith('watchdog: shift ended') && what.includes('; restart ')) {
      restarted = true;
    }
    // written by the next start itself, before its own start line
    if (!what.startsWith('the run before this one died') && !what.startsWith('watchdog: started')) last = at;
  }
  close();
  return longest;
}

function unattended(path) {
  if (!existsSync(path)) return [false, `${SHIFT_LOG} is missing`];
  const { ms, from, to } = longestUnattended(readFileSync(path, 'utf8'));
  const hours = (ms / 3_600_000).toFixed(1);
  const span = from ? `, ${new Date(from).toISOString()} to ${new Date(to).toISOString()}` : '';
  return [ms >= HOURS, `longest unattended stretch in ${SHIFT_LOG}: ${hours} hours${span}; ${ms >= HOURS ? '' : 'not '}6 hours or more`];
}

const LABEL = { true: 'ok      ', false: 'FAILED  ', null: 'missing ' };

const nightsIn = (runs) => readdirSync(runs).map((n) => join(runs, n)).filter((d) => existsSync(join(d, 'tool-journal.json'))).sort((a, b) => a.localeCompare(b));

const isMain = import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const dirs = process.argv.length > 2 ? process.argv.slice(2).map((d) => resolve(d)) : nightsIn(join(ROOT, 'runs'));
  let failed = false;
  for (const dir of dirs) {
    console.log(dir);
    for (const [ok, text] of await verifyNight(dir)) {
      failed ||= ok === false;
      console.log(`  ${LABEL[ok]}${text}`);
    }
  }
  const [ok, text] = unattended(join(ROOT, SHIFT_LOG));
  failed ||= !ok;
  console.log(`${LABEL[ok]}${text}`);
  if (failed) process.exitCode = 1;
}
