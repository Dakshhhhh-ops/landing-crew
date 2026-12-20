import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderComic } from './comic.mjs';

const plan = { pkg: 'typeorm', total: 6, batches: ['b01', 'b02', 'b03'].map((id) => ({ id, files: [`src/${id}.ts`], hits: [{}, {}] })) };
const journals = [
  { id: 'b01', attempts: 1, migrated: { exit: 0, changedFiles: ['src/b01.ts'] }, verified: { ok: true, reasons: [] }, landed: { status: 'committed', sha: '587f85e1abbb7383e368410ac32c9a2a13c8857a' }, sonar: { status: 'OK', issues: 0 } },
  { id: 'b02', attempts: 1, migrated: { exit: 0 }, verified: { ok: false, reasons: ['tsc: 2 errors'] }, landed: { status: 'refused', reasons: ['tsc: 2 errors'] } },
  { id: 'b03' },
];
const h = (batch, from, to, text) => ({ at: '2026-12-20T15:00:00Z', batch, from, to, text, handled: true });
const handoffs = [
  h('b01', 'scout', 'migrator', '2 deprecated uses in 1 file'),
  h('b01', 'migrator', 'verifier', '1 file changed'),
  h('b01', 'verifier', 'migrator', 'coverage <47%> & "low"\u0007'),
  h('b01', 'lander', 'gate', 'commit 587f85e1'),
];
const svg = renderComic({ night: 'n<1>', plan, journals, events: [], handoffs });

// A tiny well-formedness check: every tag closes in order and every & starts an entity.
function wellFormed(xml) {
  const stack = [];
  for (const [, close, name, self] of xml.matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
    if (close) assert.equal(stack.pop(), name); else if (!self) stack.push(name);
  }
  assert.deepEqual(stack, []);
  assert.doesNotMatch(xml, /&(?!(amp|lt|gt|quot|#\d+);)/);
  assert.doesNotMatch(xml, /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/);
}

test('one panel per batch, title and morning panels around them', () => {
  for (const id of ['b01', 'b02', 'b03']) assert.ok(svg.includes(`>${id}</tspan>`), id);
  assert.equal(svg.match(/class="panel"/g).length, 3 + 2);
  assert.match(svg, /LANDED 587f85e1/);
  assert.match(svg, /The night ended before this batch\./);
});

test('a refused batch is captioned as refused, from its journal', () => {
  assert.match(svg, />REFUSED</);
  assert.match(svg, /refused: tsc: 2 errors/);
  assert.match(svg, /Back to Tirion: coverage/);
});

test('tool text is escaped and the SVG is well-formed', () => {
  assert.ok(svg.includes('&lt;47%&gt; &amp; &quot;low&quot;'));
  assert.ok(svg.includes('n&lt;1&gt;'));
  assert.doesNotMatch(svg, /<47%>/);
  wellFormed(svg);
});
