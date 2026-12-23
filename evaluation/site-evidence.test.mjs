import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { decisions, renderEvents } from './site-evidence.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('the homepage data matches every decision in the three recorded windows', () => {
  const events = decisions();
  assert.equal(read('docs/recorded-batches.js'), renderEvents(events));
  for (const [shift, ...expected] of [[2,16,0,1], [8,9,5,2], [9,3,7,12]]) {
    const rows = events.filter(e => e.shift === shift);
    const totals = ['Kept', 'Reverted', 'Refused'].map(s => rows.filter(e => e.status === s).length);
    assert.deepEqual(totals, expected);
    assert.equal(new Set(rows.map(e => e.phase + e.batch)).size, rows.length);
    const lines = read(`runs/shift${shift}/night-shift.log`).split('\n');
    for (const event of rows) assert.ok(lines[event.line - 1].includes('batch=' + event.batch));
  }
});

test('the six clickable times in the overview are the local times of their source events', () => {
  const lines = read('runs/shift2/night-shift.log').split('\n');
  const stops = [...read('docs/flight.js').matchAll(/\[(\d+), '(\d\d:\d\d)'/g)];
  assert.equal(stops.length, 6);
  for (const [,line,time] of stops) {
    const utc = Date.parse(lines[Number(line) - 1].split(' ')[0]);
    assert.equal(new Date(utc + 330 * 60_000).toISOString().slice(11, 16), time);
  }
});

test('dashboard metrics and navigation are built from the checked-in certificate', () => {
  const page = read('docs/certificate/index.html');
  const data = JSON.parse(read('docs/certificate/seerr-typeorm.json'));
  assert.ok(page.includes(data.final) && page.includes(data.verdict));
  assert.equal(page.match(/<tr id="c-/g).length, data.claims.length);
  assert.equal(page.match(/aria-label="Reviewed — /g).length, 5);
  assert.ok(page.includes('id="find"'));
});
