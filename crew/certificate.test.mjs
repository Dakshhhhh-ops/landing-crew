import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { certificate, JUDGED, refusedIn } from './certificate.mjs';
import { readLog, replay } from './certificate-nights.mjs';
import { esc, renderPage } from './certificate-page.mjs';
import '../docs/certificate/replay.js';

const { clockAt, duration, indexAt } = globalThis.nightReplay;

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
// the certificate with one source file changed in memory
const changed = (file, change) => certificate((f) => (f === file ? change(read(f)) : read(f)));
const result = (data, id) => data.claims.find((c) => c.id === id).result;
const data = certificate();

test('a changed source changes the claim, or stops the certificate', () => {
  const cases = [
    ['types', 'docs/day1-measurements.md', (t) => t.replace('gives 76 errors', 'gives 75 errors'), '75 -> 0'],
    ['types', 'runs/final-check/types.log', () => 'a.ts(1,1): error TS1: x\n', '76 -> 1'],
    ['tests', 'runs/final-check/tests.log', (t) => t.replace('ℹ pass 378', 'ℹ pass 377'), '377 of 378 passed'],
    ['tests', 'runs/final-check/tests.log', (t) => t.replace('ℹ tests 378', ''), 'not measured'],
    ['behaviour', 'runs/final-check/behaviour.log', (t) => t.replace('38 scenarios, 0', '38 scenarios, 2'), '38 scenarios, 2 left to fix'],
    ['database', 'runs/final-check/database.json', (t) => t.replace('"blocklist": "same"', '"blocklist": "different"'), '13 of 14 tables and 8 of 8 queries the same'],
    ['sonar', 'runs/final-check/sonar.json', (t) => t.replace('"status": "OK",\n  "reason"', '"status": "ERROR",\n  "reason"'), 'failed, 0 issues'],
    ['sonar-new_coverage', 'runs/final-check/sonar.json', (t) => t.replace('96.7', '12.3'), '12.3%'],
    ['deprecated', 'runs/shift2-deprecations/plan.json', (t) => t.replace('"total": 72', '"total": 71'), '71 -> 0'],
    ['versions', 'docs/certificate/sources/packages-after.txt', (t) => t.replace('"typeorm": "1.1.4"', '"typeorm": "1.2.0"'), 'typeorm 0.3.31 -> 1.2.0; sqlite3 ^6.0.1 -> better-sqlite3 13.2.0'],
    ['resumes2', 'runs/shift2-sonar-bugs/log.jsonl', (t) => t.replaceAll('night.resumed', 'night.nothing'), '4 resumes, 51 finished steps skipped'],
    ['refusals', 'runs/sonar-judge2/log.jsonl', (t) => `${t}{"event":"gate.done","batch":"b05","status":"OK"}\n`, '4 of 16'],
  ];
  for (const [id, file, change, expected] of cases) {
    assert.notEqual(result(data, id), expected, `${id} already says that`);
    assert.equal(result(changed(file, change), id), expected);
  }
  assert.throws(() => changed('runs/final-check/commit.txt', () => 'f'.repeat(40)), /sonar\.json is about/);
  assert.throws(() => changed('runs/final-check/tests.log', () => undefined), /missing source/);
});

test('every published night of the seerr upgrade with a refusal of the quality gate is counted', () => {
  const has = (night, f) => existsSync(new URL(`../runs/${night}/${f}`, import.meta.url));
  const seerr = (night) => has(night, 'plan.json') && JSON.parse(read(`runs/${night}/plan.json`)).pkg === 'typeorm';
  const refused = readdirSync(new URL('../runs/', import.meta.url))
    .filter((night) => has(night, 'log.jsonl') && seerr(night) && refusedIn(read(`runs/${night}/log.jsonl`)).length);
  assert.ok(refused.length, 'no refusal found in runs/');
  assert.deepEqual(refused.filter((night) => !JUDGED.includes(night)), [], 'add these nights to JUDGED in crew/certificate.mjs');
});

test('the verdict follows the checks', () => {
  assert.equal(data.ready, true);
  for (const [file, change, name] of [
    ['runs/final-check/tests.log', (t) => t.replace('ℹ fail 0', 'ℹ fail 1'), 'tests'],
    ['runs/final-check/lint.log', (t) => t.replace('(0 errors', '(3 errors'), 'lint'],
    ['runs/final-check/behaviour.json', (t) => t.replace('"needsHuman": []', '"needsHuman": [{}]'), 'behaviour'],
  ]) assert.equal(changed(file, change).verdict, `Not ready: ${name} did not pass on the final commit.`);
});

test('every claim is complete, and every source line exists', () => {
  const prefix = 'https://github.com/Dakshhhhh-ops/landing-crew/blob/main/';
  const all = [...data.claims, ...data.humanEdits, ...data.risks];
  for (const c of data.claims) for (const k of ['what', 'result', 'scope', 'revision', 'how']) assert.ok(c[k] && !/undefined|NaN|null/.test(c[k]), `${c.id}.${k}: ${c[k]}`);
  for (const c of all) {
    assert.ok(c.sources.length, c.what);
    for (const s of c.sources.filter((x) => x.url.startsWith(prefix))) {
      const [file, line = '1'] = s.url.slice(prefix.length).replace('?plain=1', '').split('#L');
      assert.ok(read(file).split('\n').length >= Number(line), s.url);
    }
  }
  assert.equal(result(data, 'cost'), 'not measured');
  assert.equal(result(data, 'postgres'), 'not measured');
  assert.equal(data.nearMisses.firstTry.repaired, data.nearMisses.approve.after, 'the first repair changed nothing');
});

test('the published certificate matches the sources; if not, run "npm run certificate"', () => {
  const published = JSON.parse(read('docs/certificate/seerr-typeorm.json'));
  const values = (d) => ({ verdict: d.verdict, claims: d.claims.map((c) => [c.id, c.result]), nearMisses: Object.values(d.nearMisses).map((n) => [n.before, n.after, n.repaired]) });
  assert.deepEqual(values(published), values(data));
});

test('the replay keeps the log lines, cuts out stops and says who was watching', () => {
  const night = data.replay.find((r) => r.id === 'shift2-deprecations');
  const log = read('runs/shift2-deprecations/log.jsonl').split('\n');
  for (const e of night.events) assert.equal(JSON.parse(log[e[6] - 1]).ts, e[1]);
  assert.equal(night.events.length + night.leftOut, log.filter(Boolean).length);
  assert.equal(night.stops.length, 4);
  assert.deepEqual(new Set(night.events.map((e) => e[7])), new Set(['outside', 'unattended']));
  assert.ok(data.replay.filter((r) => r.id.startsWith('shift3')).every((r) => r.events.every((e) => e[7] === 'supervised')));

  const line = (s, more) => JSON.stringify({ ts: new Date(s * 1000).toISOString(), ...more });
  const events = readLog([line(0, { event: 'migrate.started', batch: 'b01', files: ['a'], attempt: 1, model: 'm' }), '{"half', line(10, { event: 'checkpoint' }), line(100, { event: 'night.resumed', skipping: ['input', 'scout'] }), line(105, { event: 'new.event' })].join('\n'));
  const r = replay({ shift: 3, name: 'n', events });
  assert.deepEqual([r.length, r.stops, r.bars], [15, [[10, 90]], [[1, 'Tirion', 0, 10]]]);
  assert.deepEqual(r.events.at(-1).slice(3, 5), ['Crew', 'new.event']);
  assert.equal(indexAt(r.events, 12), 1);
  assert.equal(indexAt(r.events, -1), -1);
  assert.equal(clockAt(r.events, 12), '1970-01-01 00:01:42 UTC');
  assert.deepEqual([duration(20), duration(600), duration(7260)], ['20 s', '10 min', '2 h 1 min']);
});

test('the page is safe, loads only its own script and stays under 1 MB', () => {
  const evil = structuredClone(data);
  evil.claims[0].result = '<img src=x onerror=alert(1)>';
  evil.claims[0].sources = [{ label: 'x', url: 'javascript:alert(1)' }];
  evil.replay[0].events[0][4] = '</script><script>alert(1)</script>';
  const page = renderPage(evil, { css: read('crew/certificate.css') });
  assert.ok(!page.includes('<img') && !page.includes('javascript:') && !page.includes('<script>alert'));
  assert.equal(esc(`<a b="c" d='&'>`), '&lt;a b=&quot;c&quot; d=&#39;&amp;&#39;&gt;');
  assert.ok(Buffer.byteLength(page) < 1_000_000);
  assert.doesNotMatch(page, /<link|<script(?! src=\"replay\.js\">)[^>]{0,80} src=|@import|url\(/);
  const ids = ['briefing', 'nearly', 'impact', 'timeline', 'results', 'map', 'decisions', 'evidence'].map((id) => page.indexOf(`<h2 id="${id}">`));
  assert.deepEqual(ids, ids.toSorted((a, b) => a - b));
  assert.ok(ids[0] > 0);
  const targets = [...page.matchAll(/href="#([\w-]{1,60})"/g)].map((m) => m[1]);
  assert.deepEqual(targets.filter((t) => !page.includes(` id="${t}"`)), []);
});
