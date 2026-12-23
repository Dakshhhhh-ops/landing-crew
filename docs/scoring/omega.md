# What survives a crash?

[All criteria](README.md) · [Omega API map](../omega.md) · [Crash and recovery records](../recovery-evidence.md)

Follow [four consecutive events](../../runs/night2/log.jsonl#L18-L21). Tirion began batch b02. A force-kill interrupted the edit. The operator restarted the process and Omega skipped the Scout and the four completed b01 steps. Batch b02 continued in `sess_71d18673a1674207`.

| Responsibility | Implementation | What to inspect |
|---|---|---|
| Resume a workflow | [Runner and tool journal](../../crew/night.mjs) | [Checkpoint](../../runs/shift2-behaviour/checkpoint.json) and [step results](../../runs/shift2-behaviour/tool-journal.json) |
| Deliver findings to the right role | [Mailbox](../../crew/handoffs.mjs) | [Claims and acknowledgements](../journeys/shift2-behaviour.md) |
| Record the cost of a restart | [Report](../../crew/report.mjs) | [11 Shift 2 resumes and 360 steps skipped](https://dakshhhhh-ops.github.io/landing-crew/certificate/#c-resumes2) |
| Record an undo | [Compensation in the workflow](../../crew/night.mjs) | [Shift 9 undo receipts](../../runs/shift9-sonar-bugs/undo.json) |

**Try it.** Run `npm run plug-test` after [setup](../experiments.md). These tests interrupt fixtures. The real session above comes from a separate night.

**Limit.** A checkpoint saves progress. It does not guarantee a process will restart. The watchdog sometimes died with the terminal. Five silent stops remain unexplained. A tool journal can retain only a started record, so [replay](../../evaluation/replay.mjs) also checks the per-batch record and resume events. [Stop history](../shift2-stops.md).
