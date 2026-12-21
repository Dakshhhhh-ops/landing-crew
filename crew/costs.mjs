// What each night cost next to what it landed, from the spend ledger and the nights' logs. Reads only.
// Usage: node crew/costs.mjs [--ledger <path>] [<run dir>...]   (ledger default: ~/.landing-crew-spend.json)
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPEND_CAP_USD } from './providers.mjs';

const usd = (n) => `$${n.toFixed(4)}`;
const per = (money, n) => (n ? usd(money / n) : '—');
const or = (v, f = String) => (v == null ? '—' : f(v));

// runs: [{ name, events }]. A night with no report yet counts land.committed lines and leaves fixed and hours open.
export function nightCost(entries, night) {
  return entries.filter((e) => e.night === night).reduce((cost, e) => {
    cost[e.status === 'reserved' ? 'usdOpen' : 'usd'] += e.usd;
    return cost;
  }, { usd: 0, usdOpen: 0 });
}

export function costTable(entries, runs) {
  const nights = new Map();
  const night = (name) => nights.get(name) ?? nights.set(name, { name, calls: 0, settled: 0, reserved: 0, landed: null, fixed: null, activeMs: null }).get(name);
  for (const e of entries) {
    const n = night(e.night ?? '(no night)');
    if (e.status !== 'never started') n.calls += 1;
    // 'corrected' is a reservation set by hand to what was really spent, so it counts as settled
    if (e.status === 'reserved') n.reserved += e.usd; else n.settled += e.usd;
  }
  for (const { name, events } of runs) {
    const n = night(events.find((e) => e.night)?.night ?? name);
    const rep = events.findLast((e) => e.event === 'report.written');
    n.landed = rep ? rep.committed : new Set(events.filter((e) => e.event === 'land.committed').map((e) => e.batch)).size;
    n.noReport = !rep;
    n.fixed = rep?.fixed ?? null;
    n.activeMs = rep?.activeMs ?? null;
  }
  const rows = [...nights.values()];
  // a ratio in the totals only uses the nights that have that measure
  const sum = (k, of = rows) => of.reduce((t, r) => t + (r[k] ?? 0), 0);
  const known = (k) => rows.filter((r) => r[k] != null);
  const hours = (ms) => ms / 3_600_000;
  const line = (r, t = r) => `| ${r.name}${r.noReport ? ' *' : ''} | ${r.calls} | ${usd(r.settled)} | ${usd(r.reserved)} | ${or(r.landed)} | ${or(r.fixed)} | ${per(t.landedUsd ?? r.settled, r.landed)} | ${per(t.fixedUsd ?? r.settled, r.fixed)} | ${or(r.activeMs, (ms) => hours(ms).toFixed(2))} | ${per(t.hourUsd ?? r.settled, r.activeMs && hours(r.activeMs))} |`;
  const total = { name: '**total**', calls: sum('calls'), settled: sum('settled'), reserved: sum('reserved'), landed: known('landed').length ? sum('landed') : null, fixed: known('fixed').length ? sum('fixed') : null, activeMs: known('activeMs').length ? sum('activeMs') : null };
  const spent = total.settled + total.reserved;
  return [
    '| Night | Paid calls | $ settled | $ still reserved | Batches landed | Issues fixed | $ per landed batch | $ per fixed item | Active hours | $ per active hour |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...rows.map((r) => line(r)),
    line(total, { landedUsd: sum('settled', known('landed')), fixedUsd: sum('settled', known('fixed')), hourUsd: sum('settled', known('activeMs')) }),
    '',
    'Per-item and per-hour figures use settled money only.',
    ...(rows.some((r) => r.noReport) ? ['\\* no morning report yet: landed counts land.committed lines; fixed items and hours are not known.'] : []),
    `Spend cap ${usd(SPEND_CAP_USD)}: ${usd(total.settled)} settled + ${usd(total.reserved)} still reserved = ${usd(spent)} counted against it, ${usd(Math.max(0, SPEND_CAP_USD - spent))} left.`,
  ].join('\n');
}

const readEvents = (dir) => {
  const path = join(dir, 'log.jsonl');
  if (!existsSync(path)) throw new Error(`no log.jsonl in ${dir}`);
  return readFileSync(path, 'utf8').split('\n').filter(Boolean)
    .flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); // a kill can leave a half-written line
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--ledger');
  const ledger = at >= 0 ? args.splice(at, 2)[1] : process.env.LANDING_CREW_SPEND_FILE ?? join(homedir(), '.landing-crew-spend.json');
  const entries = existsSync(ledger) ? JSON.parse(readFileSync(ledger, 'utf8')) : [];
  if (!Array.isArray(entries) || entries.some((e) => !(Number.isFinite(e.usd) && e.usd >= 0))) throw new Error(`spend ledger is damaged: ${ledger}`);
  console.log(costTable(entries, args.map((dir) => ({ name: basename(dir), events: readEvents(dir) }))));
}
