import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { traceEvent } from '@future-agi/omega-core';
import { nightTrace } from './trace.mjs';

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
