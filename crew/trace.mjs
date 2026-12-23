// The night as an Omega trace: runs/<night>/trace.json, written by Omega's own FileTraceSink.
// The same sink goes to the runtime (tool and workflow events) and to the SubagentSupervisor (one record per Tirion call).
import { join } from 'node:path';
import { FileTraceSink, redactSecretsInText, withTracePayloadRedaction } from '@future-agi/omega-core';

export const nightTrace = (runDir) => ({ sink: new FileTraceSink(join(runDir, 'trace.json')) });

// A key a tool printed must not reach trace.json: every text value is masked, the shape around it stays as it was.
const plain = (value) => typeof value === 'object' && value !== null && [Object.prototype, null].includes(Object.getPrototypeOf(value));
function redactValue(value, values) {
  if (typeof value === 'string') return redactSecretsInText(value, { values });
  if (Array.isArray(value)) return value.map((v) => redactValue(v, values));
  if (!plain(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactValue(v, values)]));
}

// Trace events made inside run are masked; values: exact secrets to mask as well, such as the night's own keys.
export const withRedactedTrace = (values, run) => withTracePayloadRedaction((value) => redactValue(value, values), run);
