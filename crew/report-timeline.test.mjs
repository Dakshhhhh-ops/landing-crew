import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { timeline } from './report-timeline.mjs';

const ev = (iso, event, data = {}) => ({ ts: iso, event, ...data });
const rowsOf = (lines) => lines.filter((l) => /^\| (?!Hour|---)/.test(l)).map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
const idsIn = (rows, column) => rows.flatMap((r) => (r[column] ? r[column].split(', ') : []));

test('shift8: the columns add up to what landed, what the gate took out and what was refused', () => {
  const events = readFileSync(new URL('../runs/shift8-sonar-bugs/log.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const lines = timeline(events);
  assert.equal(lines[0], '## The night, hour by hour (UTC)');
  const rows = rowsOf(lines);
  assert.equal(idsIn(rows, 1).length, 9);
  assert.equal(idsIn(rows, 2).length, 5);
  assert.equal(idsIn(rows, 3).length, 2);
  assert.equal(new Set([...idsIn(rows, 1), ...idsIn(rows, 2), ...idsIn(rows, 3)]).size, 16, 'each batch once');
  assert.ok(rows.some((r) => r[4].includes('model quota ran out once (`gemini-3.5-flash-lite`)')));
  assert.ok(rows.at(-1)[4].includes('full tests passed at 20:48'));
});

test('resumes, silences, quiet hours, midnight and a log that just stops', () => {
  const lines = timeline([
    ev('2026-12-22T22:10:00Z', 'night.started'),
    ev('2026-12-22T22:20:00Z', 'land.committed', { batch: 'b01', status: 'committed' }),
    ev('2026-12-22T22:30:00Z', 'land.committed', { batch: 'b01', status: 'committed', repair: 1 }),
    ev('2026-12-22T23:05:00Z', 'land.committed', { batch: 'b02', status: 'committed' }),
    ev('2026-12-22T23:40:00Z', 'gate.reverted', { batch: 'b02' }),
    ev('2026-12-23T00:08:00Z', 'night.resumed'),
    ev('2026-12-23T00:10:00Z', 'migrate.retryable', { outcome: 'quota', model: 'm1' }),
    ev('2026-12-23T00:11:00Z', 'migrate.retryable', { outcome: 'quota', model: 'm1' }),
    ev('2026-12-23T00:12:00Z', 'migrate.retryable', { outcome: 'error' }),
    ...['00:40', '01:10', '01:40', '02:10', '02:40', '03:10', '03:30'].map((t) => ev(`2026-12-23T${t}:00Z`, 'checkpoint')),
    ev('2026-12-23T07:15:00Z', 'land.refused', { batch: 'b03' }),
  ]);
  assert.deepEqual(rowsOf(lines).map((r) => r.join('|')), [
    '22 Dec 22:00|b01|||night started at 22:10',
    '23:00||b02||',
    '23 Dec 00:00||||resumed at 00:08 after 28 min, model quota ran out 2 times (`m1`), 1 other failed Tirion call tried again',
    '01:00 to 03:00||||working, nothing finished',
    '03:00||||silent from 03:30 for 3 h 45 min',
    '04:00 to 07:00||||no log lines',
    '07:00|||b03|the log stops at 07:15, with no finish event',
  ]);
  assert.deepEqual(timeline([]), []);
  assert.match(timeline([ev('2026-12-22T22:10:00Z', 'tests.full', { status: 'not run' })])[4], /full tests not run at 22:10/);
});
