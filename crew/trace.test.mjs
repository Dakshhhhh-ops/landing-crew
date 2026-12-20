import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { nightTrace } from './trace.mjs';

test('workflow events land in the run folder as an Omega trace, without checkpoint bodies or model streams', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lc-trace-'));
  try {
    const { onEvent } = nightTrace(dir);
    const base = { timestamp: new Date().toISOString(), workflowId: 'landing-crew-n', workflowRunId: 'run1', traceId: 'trace1' };
    await onEvent({ ...base, kind: 'workflow.step.started', nodeId: 'migrate_b01', attempt: 1, superstep: 2 });
    await onEvent({ ...base, kind: 'workflow.model.stream' });
    await onEvent({ ...base, kind: 'workflow.checkpointed', superstep: 2, nextNodeIds: ['verify_b01'], checkpoint: { phase: 'after_superstep', state: { big: 'x'.repeat(1000) } } });
    const events = JSON.parse(readFileSync(join(dir, 'trace.json'), 'utf8'));
    assert.deepEqual(events.map((e) => e.kind), ['workflow.step.started', 'workflow.checkpointed']);
    assert.equal(events[0].data.nodeId, 'migrate_b01');
    assert.equal(events[0].traceId, 'trace1');
    assert.deepEqual(events[1].data, { workflowId: 'landing-crew-n', superstep: 2, nextNodeIds: ['verify_b01'], phase: 'after_superstep' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
