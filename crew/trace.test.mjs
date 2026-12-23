import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { traceEvent } from '@future-agi/omega-core';
import { nightTrace, withRedactedTrace } from './trace.mjs';

test('the night trace is an Omega trace file in the run folder', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lc-trace-'));
  try {
    const { sink } = nightTrace(dir);
    await sink.record(traceEvent('trace1', 'run1', 'workflow.step.started', { nodeId: 'migrate_b01' }));
    const events = JSON.parse(readFileSync(join(dir, 'trace.json'), 'utf8'));
    assert.deepEqual(events.map((e) => [e.kind, e.traceId, e.data.nodeId]), [['workflow.step.started', 'trace1', 'migrate_b01']]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('every text value of a trace event is masked, and nothing else changes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lc-trace-'));
  try {
    const key = ['sk', 'lcfake0123456789abcdefghij'].join('-');
    const own = 'night-own-secret-value';
    const data = { nodeId: 'migrate_b01', ok: true, n: 3, none: null, out: [`printed ${key}`, { deep: `and ${own}` }] };
    const { sink } = nightTrace(dir);
    await withRedactedTrace([own], () => sink.record(traceEvent('trace1', 'run1', 'tool.finished', data)));
    const [event] = JSON.parse(readFileSync(join(dir, 'trace.json'), 'utf8'));
    assert.deepEqual(event.data, { nodeId: 'migrate_b01', ok: true, n: 3, none: null, out: [event.data.out[0], { deep: event.data.out[1].deep }] });
    assert.ok(![key, own].some((s) => JSON.stringify(event).includes(s)), JSON.stringify(event.data));
    assert.match(event.data.out[0], /^printed \S*redacted/);
    assert.equal(data.out[0], `printed ${key}`, 'the source is not changed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
