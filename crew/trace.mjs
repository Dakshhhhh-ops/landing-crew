// The night as an Omega trace: runs/<night>/trace.json, written by Omega's own FileTraceSink.
// The same sink goes to the runtime (tool and workflow events) and to the SubagentSupervisor (one record per Tirion call).
import { join } from 'node:path';
import { FileTraceSink } from '@future-agi/omega-core';

export const nightTrace = (runDir) => ({ sink: new FileTraceSink(join(runDir, 'trace.json')) });
