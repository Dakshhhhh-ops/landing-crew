// The night as an Omega trace: runs/<night>/trace.json, written by Omega's own FileTraceSink.
// The same sink goes to the runtime (tool events), to the SubagentSupervisor (one record per Tirion call) and, through
// the workflow runner's onEvent, gets every step start, retry, finish and failure.
import { join } from 'node:path';
import { FileTraceSink, traceEvent } from '@future-agi/omega-core';

export function nightTrace(runDir) {
  const sink = new FileTraceSink(join(runDir, 'trace.json'));
  const onEvent = (e) => {
    if (e.kind === 'workflow.model.stream') return undefined;
    // the checkpoint itself is large and already in checkpoint.json; its position is enough here
    const data = { workflowId: e.workflowId, superstep: e.superstep, nodeId: e.nodeId, attempt: e.attempt, nextNodeIds: e.nextNodeIds, error: e.error, phase: e.checkpoint?.phase };
    return sink.record(traceEvent(e.traceId, e.workflowRunId, e.kind, JSON.parse(JSON.stringify(data))));
  };
  return { sink, onEvent };
}
