// "The night, hour by hour": one table row per clock hour of the log, from the log alone. Pure.
import { GAP_MS, code, count, plain } from './report-text.mjs';

const HOUR = 3_600_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const clock = (ms) => new Date(ms).toISOString().slice(11, 16);
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayName = (ms) => `${new Date(ms).getUTCDate()} ${MONTHS[new Date(ms).getUTCMonth()]}`;
const span = (ms) => {
  const m = Math.round(ms / 60_000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const cell = (list) => list.join(', ').replaceAll('|', '\\|');

// Each batch once: landed in the hour of its first commit, or taken out in the hour the gate reverted it, or refused.
function outcomes(events) {
  const reverted = new Map();
  for (const e of events) if (e.event === 'gate.reverted' && !reverted.has(e.batch)) reverted.set(e.batch, e.at);
  const seen = new Set();
  const out = [];
  for (const e of events) {
    if (seen.has(e.batch)) continue;
    if (e.event === 'land.committed' && (e.status ?? 'committed') === 'committed') {
      seen.add(e.batch);
      out.push(reverted.has(e.batch) ? { at: reverted.get(e.batch), batch: e.batch, column: 'out' } : { at: e.at, batch: e.batch, column: 'landed' });
    } else if (e.event === 'land.refused') {
      seen.add(e.batch);
      out.push({ at: e.at, batch: e.batch, column: 'refused' });
    }
  }
  return out;
}

// What one log line tells a person, or nothing; prev: the time of the line before it
function note(e, prev) {
  const at = clock(e.at);
  const tests = { passed: 'passed', failed: `failed (exit ${e.exit ?? 'not recorded'})`, 'not run': 'not run' }[e.status] ?? code(e.status ?? 'no status');
  const said = {
    'night.started': `night started at ${at}`,
    'night.resumed': prev === undefined ? `resumed at ${at}` : `resumed at ${at} after ${span(e.at - prev)}`,
    'night.finished': `night finished at ${at} (${code(e.status ?? 'status not recorded')})`,
    'tests.full': `full tests ${tests} at ${at}`,
    'network.down': `network down at ${at}`,
    'night.waiting': `waited for deferred batches from ${at}`,
    'migrate.waiting': `${plain(e.batch ?? 'a batch')} waited for its model from ${at}`,
  };
  return said[e.event];
}

const blank = () => ({ landed: [], out: [], refused: [], notes: [], quota: new Map(), retried: 0, deferred: [], lines: 0 });
function hourOf(hours, ms) {
  const key = Math.floor(ms / HOUR);
  if (!hours.has(key)) hours.set(key, blank());
  return hours.get(key);
}

function collect(events) {
  const hours = new Map();
  let prev;
  for (const e of events) {
    const h = hourOf(hours, e.at);
    h.lines += 1;
    if (prev !== undefined && e.at - prev > GAP_MS && e.event !== 'night.resumed') hourOf(hours, prev).notes.push(`silent from ${clock(prev)} for ${span(e.at - prev)}`);
    const said = note(e, prev);
    if (said) h.notes.push(said);
    if (e.event === 'migrate.retryable' && e.outcome === 'quota') h.quota.set(e.model, (h.quota.get(e.model) ?? 0) + 1);
    else if (e.event === 'migrate.retryable') h.retried += 1;
    if (e.event === 'migrate.deferred') h.deferred.push(plain(e.batch));
    prev = e.at;
  }
  for (const o of outcomes(events)) hourOf(hours, o.at)[o.column].push(plain(o.batch));
  if (events.findLast((e) => String(e.event).startsWith('night.'))?.event !== 'night.finished') {
    hourOf(hours, prev).notes.push(`the log stops at ${clock(prev)}, with no finish event`);
  }
  return hours;
}

const elseWords = (h) => [
  ...h.notes,
  ...[...h.quota].map(([model, n]) => `model quota ran out ${n === 1 ? 'once' : `${n} times`} (${code(model ?? 'model not recorded')})`),
  h.retried && `${count(h.retried, 'other failed Tirion call')} tried again`,
  h.deferred.length && `deferred: ${h.deferred.join(', ')}`,
].filter(Boolean);
const isEmpty = (h) => !h.landed.length && !h.out.length && !h.refused.length && !elseWords(h).length;

// Hours in a row with nothing to show become one row; the date goes in the first row of each day when the log crosses midnight.
function rows(hours, first, last) {
  const runs = [];
  for (let key = first; key <= last; key++) {
    const h = hours.get(key) ?? blank();
    const quiet = isEmpty(h) && (h.lines ? 'working, nothing finished' : 'no log lines');
    const prior = runs.at(-1);
    if (quiet && prior?.quiet === quiet) prior.end = key;
    else runs.push({ start: key, end: key, h, quiet });
  }
  const dated = dayOf(first * HOUR) !== dayOf(last * HOUR);
  return runs.map((r, i) => {
    const start = r.start * HOUR;
    const newDay = dated && (i === 0 || dayOf(runs[i - 1].start * HOUR) !== dayOf(start));
    const label = `${newDay ? `${dayName(start)} ` : ''}${clock(start)}${r.end > r.start ? ` to ${clock((r.end + 1) * HOUR)}` : ''}`;
    const what = r.quiet || cell(elseWords(r.h));
    return `| ${label} | ${cell(r.h.landed)} | ${cell(r.h.out)} | ${cell(r.h.refused)} | ${what} |`;
  });
}

export function timeline(events = []) {
  const timed = events.map((e) => ({ ...e, at: Date.parse(e.ts) })).filter((e) => !Number.isNaN(e.at));
  if (!timed.length) return [];
  const hours = collect(timed);
  return [
    '## The night, hour by hour (UTC)',
    '',
    '| Hour | Landed | Taken out again | Refused | What else happened |',
    '|---|---|---|---|---|',
    ...rows(hours, Math.floor(timed[0].at / HOUR), Math.floor(timed.at(-1).at / HOUR)),
  ];
}
