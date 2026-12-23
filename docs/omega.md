# How Landing Crew uses Omega

Landing Crew uses `@future-agi/omega-core` 1.4.2, pinned in `package.json`. Omega makes a night durable. A night can be killed at any moment, and the same command picks it up again. Nothing that already finished runs twice, and no handoff between roles is lost or repeated.

Line numbers in our code are those of commit `ccc61ec`, except where a function is named instead. Omega's are in `node_modules/@future-agi/omega-core/dist/`.

## Every part, and what goes wrong without it

Everything below is imported from `@future-agi/omega-core` 1.4.2 and runs in the crew or its checks. The last column says since when, because the 6-hour run on 20 December did not have all of it.

| Omega part | Where | What goes wrong without it | Since |
|---|---|---|---|
| `defineWorkflow`, `inputStep`, `toolStep`, `workflowEdge`, `outputStep` | `crew/night.mjs` | The night is a script, and a kill means starting over | the 6-hour run |
| `AgentWorkflowRunner` with checkpoints and `resume`, on `OmegaRuntime`, `ToolRegistry`, `ProviderRegistry` | `crew/night.mjs` | A restart does not know which steps are finished | the 6-hour run |
| `FileOmegaDurableTaskJournalStore` | `crew/night.mjs` | A finished step runs, commits or gets paid for twice | the 6-hour run |
| `FileAgentMailboxStore` | `crew/handoffs.mjs` | A handoff between roles is lost or handled twice | the 6-hour run |
| `SubagentSupervisor`, `FileSubagentSessionStore` | `crew/night.mjs` | Nobody knows which Tirion call the kill cut off | the 6-hour run |
| `LocalSandbox` | `crew/night.mjs` | A hanging Tirion holds up the night, and it could see our SonarQube token | 21 December |
| `createOmegaEvidenceProofReceipt`, `FileOmegaProofReceiptStore` | `crew/night.mjs` | "Landed" is only a word in our own log | 22 December |
| `FileTraceSink` | `crew/trace.mjs` | A slow or failed step cannot be traced afterwards | 21 December |
| `authorizeOmegaOperation` | `crew/permissions.mjs` | Any role could push, revert or open a PR. Now only the named role can, and a merge is denied | 23 December |
| `FileOmegaAuditLogStore` | `crew/permissions.mjs` | An edited record of who did what looks like the real one | 23 December |
| `redactSecretsInText`, `withTracePayloadRedaction` | `crew/night.mjs`, `crew/trace.mjs` | A key printed by a tool ends up in a published log or trace | 23 December |
| `runOmegaDurableTaskEpoch`, `compensateOmegaDurableTaskEpoch`, `omegaDurableTaskCompensationReceiptToJson` | `crew/night.mjs` | Nobody can prove that a batch taken out of the PR was really undone, once | 23 December |
| `createOmegaWorktreeLease`, `evaluateOmegaWorktreeScopeHandoff`, `transitionOmegaWorktreeLease` | `crew/night.mjs` | Tirion can edit files that were not given to it. Each batch now holds a lease on its files, and an edit outside it is refused | 23 December |
| `FileMemoryStore`, `fenceUntrustedMemoryData` | `crew/memory.mjs` | Every night makes the last night's mistakes again. A refused batch leaves a lesson, and Tirion reads it before it gets the same file | 23 December |
| `createSpendBudgetLedger`, `evaluateSpendBudget`, `settleSpendBudgetCall` | `crew/budget.mjs` | A night can use any number of tokens. `LC_NIGHT_TOKENS` sets a limit that a restart does not reset | 23 December |
| `ToolHealthLedger`, `FileToolHealthStore`, `isUnhealthy` | `crew/model-health.mjs` | A model that keeps failing is asked first every time. After 3 calls, one that mostly failed or changed nothing goes behind the other free models | 23 December |
| `makeVerifiedHandoff`, `buildReconciliationPrompt` | `crew/repair-prompt.mjs` | A refusal is one more message in the chat. Now Tirion gets it as proof against its own work, to be fixed or answered | 23 December |
| `verifyOmegaAuditLogChain`, `readAuditChainAnchor` | `evaluation/verify.mjs` | You have to trust our records instead of checking them | 23 December |
| `replayOmegaDurableTaskEpoch`, `createSubagentSessionReplay`, `compareSubagentSessionReplays` | `evaluation/replay.mjs` | The report could say something the journal does not | 23 December |
| `toOtelSpans` | `evaluation/replay.mjs` | The trace opens only in our own tools | 23 December |
| `WorkflowEvalRunner`, `createWorkflowRegressionSuiteFromTraceEvents` | `evaluation/preflight.mjs` | A change that breaks the night shows up during the night instead of before it (`npm run preflight`) | 23 December |

### Where to see them in run 3

[Run 3](three-runs.md#run-3-23-december) ran with the parts from 23 December. Where to see each one:

| Part | In run 3 |
|---|---|
| File lease | held 22 times; [refused an edit outside its files](../runs/shift9/night-shift.log#L93) 4 times |
| Memory | 19 lessons saved, [read again](../runs/shift9/night-shift.log#L53) 2 times |
| Token budget | [settled after every Tirion call](../runs/shift9/night-shift.log#L12), 66 times |
| Undo with a receipt | 7 batches [taken out](../runs/shift9/night-shift.log#L227); receipts in [undo.json](../runs/shift9-sonar-bugs/undo.json) |
| Permissions and audit log | 54 pushes, commits and undos allowed and recorded in [audit.json](../runs/shift9-sonar-bugs/audit.json) and [the web one](../runs/shift9-web-bugs/audit.json); nothing had to be denied |
| Model health | [kept for each model](../runs/shift9-sonar-bugs/model-health.json); no model was bad enough to go last |

Replay, trace export, the eval runner and the audit check run in our checks after a night, not during one. On run 3 the replay agrees with the report for every batch in all four steps, and the audit chain is whole: 54 decisions. Run `npm run verify` and `npm run replay -- runs/shift9-sonar-bugs --journal-only` to see it.

The roles' rules, the stall rule for Tirion's provider retries, the spend cap and the locks are our own code.

### What resuming saved

The morning report counts what resuming saved. Counted afterwards from the shift2 logs, Omega resumed the nights 11 times and skipped 360 finished steps; 2 Tirion calls cut off by a kill were resumed in their own sessions, and 0 calls or commits were repeated. The logs of every resume are linked in [recovery-evidence.md](recovery-evidence.md).

## What we use, and what it gives us

### The night is one workflow

| Omega API | Where we use it | What it gives us |
|---|---|---|
| `defineWorkflow`, `inputStep`, `toolStep`, `outputStep` | `crew/night.mjs:819-831` | The night is a graph of steps: `scout`, then `migrate_bNN -> verify_bNN -> land_bNN -> gate_bNN` for each batch, then `full_tests`, `report` and `final`. Each step is a node Omega can checkpoint and skip. |
| `toolStep(..., { retry: { maxAttempts, backoffMs } })` | `crew/night.mjs:824` | **Supervision.** When Tirion crashes, the migrate step throws (`night.mjs:293`). Omega runs the step again after a backoff, and the retry resumes the same Tirion session. Retry options are in `framework.d.ts:1089`. |
| `ToolRegistry`, `tool` | `crew/night.mjs:835-854` | Each role's turn is an Omega tool. |
| `AgentWorkflowRunner` with `onEvent` | `crew/night.mjs:857-866` | **Resume.** Each `workflow.checkpointed` event is written to `checkpoint.json` (tmp file, then rename). |
| `AgentWorkflowRunner.resume` | `crew/night.mjs:887` | Continues from that checkpoint: "Completed nodes are not re-run" (`workflow.d.ts:687-688`). |
| `OmegaRuntime`, `ProviderRegistry` | `crew/night.mjs:865` | Runs the tools. The registry is empty, because Landing Crew makes no model calls of its own. |

Our tools are registered with these annotations:

- `annotations.idempotent: true`, at `crew/night.mjs:839`.
- `annotations.idempotencyKeyArgument: 'batchId'`, at `crew/night.mjs:849-852`.

They mean "running this again for the same batch is safe" (`types.d.ts:1786`, `:1836`). Every tool also keeps its own per-batch journal under `runs/<night>/batches/`, so a repeated call skips what that journal says is done.

### Omega's own journal of tool calls

| Omega API | Where we use it | What it gives us |
|---|---|---|
| `FileOmegaDurableTaskJournalStore` with `runId: landing-crew-<night>` | `crew/night.mjs:864-866` | **Exactly-once steps.** Omega writes a `started` record before a tool step and a `succeeded` record after it, in `tool-journal.json`. |

The `runId` stays the same across restarts, and that same id resumes the run (`types.d.ts:1334-1338`). For a recorded step, Omega's rule is: "A succeeded record replays its result; a started or failed one is refused unless the tool may repeat" (`workflow-tool-node-journal.d.ts:32-34`). Each save is keyed by an idempotency key and refuses an illegal status change (`durable-task-journal-store.d.ts:95-99`).

### Tirion runs as a supervised worker

| Omega API | Where we use it | What it gives us |
|---|---|---|
| `SubagentSupervisor` with `FileSubagentSessionStore` | `crew/night.mjs:407-424` | **Supervision.** Every Tirion call is an Omega worker session, recorded in `tirion-workers.json`. That file is encrypted at rest, AES-256-GCM, with the key in `~/.omega/store.key` or `OMEGA_STORE_KEY`. It is written to a tmp file, then renamed (`subagents.js:298-302`). |
| `SubagentSupervisor.start` and `wait` | `crew/night.mjs:414-422` | Starts one Tirion call with its metadata (batch, resumed session) and a total time limit, then waits for it. |
| `SubagentSupervisor.sweepStaleSessions` | `crew/night.mjs:411` | When a night restarts, any worker that was still running when the last night died is marked `failed` (`subagents.js:529`, `canSweepRecord` at `:573-584`). We log that as `tirion.interrupted`. |
| `LocalSandbox`, run by Omega's `CommandSubagentRunner` | `TirionSandbox` and `superviseTirion` in `crew/night.mjs` | **Omega starts Tirion.** Omega spawns the process, streams its stderr to us, enforces the total time limit and kills it when we abort. See "How Tirion is started" below. |

### Roles hand work over through a mailbox

| Omega API (`@future-agi/omega-core/agent-mailbox`) | Where we use it | What it gives us |
|---|---|---|
| `FileAgentMailboxStore` | `crew/handoffs.mjs:41` | **Exactly-once handoffs.** One durable mailbox per night, in `mailbox.json`. Every write holds a file lock and reloads the file first (`agent-mailbox.js:108`), then writes a tmp file and renames it (`agent-mailbox.js:238-247`). |
| `saveSession`, `getSession` | `crew/handoffs.mjs:48-50` | The crew is the session's participant list. `requireAcknowledgement: true` means a delivery only counts as done once it is acknowledged. |
| `appendDelivery`, `getDelivery` | `crew/handoffs.mjs:60-73` | A handoff is a delivery with a fixed id, `<night>/<batch>/<step>`. Sending it again returns the one that is already there, so a resend never makes a duplicate. Commit shas, Tirion sessions and SonarQube issue keys go in as `evidenceRefs`. |
| `claimNextDelivery` | `crew/handoffs.mjs:80` | A role works only on a delivery it has claimed. A claim is a lease, 5 minutes by default (`agent-mailbox.js:512-524`, `agent-mailbox-policy.js:22`). A lease that has run out can be claimed again (`agent-mailbox.js:510`). |
| `acknowledgeDelivery` (`received`, then `handled`) | `crew/handoffs.mjs:82`, `:87` | Together with "the answer's id is the question's id plus one", these two marks tell a restarted night exactly which step was cut off (`crew/handoffs.mjs:3-8`). |
| `listDeliveries`, `listSessions` | `crew/handoffs.mjs:53`, `:112` | Used by the morning report, by `crew/journey.mjs`, and by `node crew/handoffs.mjs accept`, where a person takes over the night. |

**Proof receipts.** Every batch that lands and passes the gate, or is refused, gets one Omega evidence proof receipt (`createOmegaEvidenceProofReceipt`), saved with `FileOmegaProofReceiptStore` in `runs/<night>/proof-receipts.json` under the id `lc-<night>-<batch>`. It names the batch and its commit, lists the Verifier's checks (tsc, deprecated uses, related tests, verdict) and the SonarQube gate result, and keeps the Tirion session id and the final status in its metadata. A restarted night finds an existing receipt and leaves it. `node evaluation/check-claims.mjs receipts runs/<night> <repo>` checks every receipt against the batch journals and git. Nights run before 22 December have no receipts.

## What `npm run plug-test` proves

The test uses a stand-in for Tirion and needs no keys.

**1. A kill in the middle of a batch** (`crew/night.test.mjs:53`)
- The crew is killed with `SIGKILL` while Tirion holds batch 2.
- The same command then finishes the night:
  - The checkpoint says batch 1 was landed.
  - Batch 1 is not sent to Tirion again.
  - Batch 2's Tirion session is resumed, not started again.
  - Each batch has exactly one commit.
  - The working tree ends clean.
- It also checks that Omega really had a durable tool journal: there is no `OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT`.

**2. A kill at each of 14 moments** (`crew/night.test.mjs:95`)
- The kill points are before or after a claim, before or after an answer, for every role, inside a Gate repair and around the handoff to a person.
- Every kill happens, and the night still ends with:
  - one Tirion call per batch, plus one repair that is resumed in the same session;
  - two commits;
  - unique delivery ids;
  - every delivery `handled` by its own addressee, with `attempts: 1`;
  - one open delivery, the one addressed to a person;
  - Omega's worker store marking exactly the cut-off call as `failed`.

**3. The watchdog** (`crew/shift.test.mjs:34`)
- A killed shift is restarted, with the reason in the log.
- A second copy refuses to start.
- After 5 failed restarts in a row, the watchdog gives up.

## How Tirion is started

In the 6-hour shifts, our own `TirionHost` (a `NoopSandbox` with its own `spawn`) started Tirion, and Omega only recorded each call. The comment over it said Omega's runner could not do three things. Reading the Omega source showed that was wrong, so Tirion now runs in Omega's `LocalSandbox`, started by `CommandSubagentRunner` through `SubagentSupervisor.start`:

| What we need | How Omega does it |
|---|---|
| Save Tirion's session id the moment it is printed | `onStderrChunk` is "called with each chunk of standard error as it arrives, before the command finishes" (`types.d.ts:2020-2021`). We match `tirion: session sess_...` in it. |
| Stop a call that only repeats provider retries | Our `onStderrChunk` starts a timer after a `provider retry N` line. If nothing else comes within `--retry-stall` seconds, it aborts the run's `signal`. Omega kills the child (`sandbox.js:5013-5020`) and records the worker as `cancelled` (`subagents.js:687-688`). The rule itself is ours: Omega has no idle timer for commands. |
| Stop a Tirion that hangs | `timeoutMs` on the policy and on the call: SIGTERM, then SIGKILL 1.5 s later (`sandbox.js:5004-5012`). Without it the local sandbox stops every command after 30 s (`types.d.ts:2002-2005`). |
| Keep the SonarQube token away from Tirion | `LocalSandbox` does not inherit the host environment. It starts from `PATH`, `HOME`, `TMPDIR`, `TMP`, `TEMP`, `SystemRoot` and `WINDIR` (`sandbox.js:534-537`) and adds only the `env` we pass: Tirion's model keys, never `SONAR_TOKEN`. |

Two small things stay ours:

- `tempDirectory: 'shared'`, so Tirion keeps the host's temp folder.
- Omega's spawn observer (`sandbox.js:6227-6239`) gives us the pid, which we save in `runs/<night>/tirion-process.json`. A restarted night reads that file and waits for a Tirion left over from the killed one before it resumes the same session.

`npm run test:all` runs these paths with the stand-in Tirion: a kill in the middle of a batch, the stall rule, the hang timeout and a Tirion that cannot start.

## Tracing

Omega 1.4.2 has tracing built in:

- **A sink interface**, `TraceSink` (`types.d.ts:2339`).
- **A JSON file sink**, `FileTraceSink(filePath)` (`file-trace-sink.d.ts:29`).
- **OTLP export.** `OtelEgressSink` and `resolveOtelEgressFromEnv` (`otel-egress.d.ts:396`, `:541`) read `OTEL_EXPORTER_OTLP_ENDPOINT`.
- **A `trace` option** on `OmegaRuntime` (`runtime.d.ts:641-645`) and on `SubagentSupervisor.start` (`subagents.d.ts:40`).
- **Workflow event kinds** in its trace type: `workflow.step.started`, `workflow.step.retrying`, `workflow.step.finished`, `workflow.step.failed` and `workflow.checkpointed` (`types.d.ts:2263`).

`crew/trace.mjs` makes one `FileTraceSink` in `runs/<night>/trace.json` and hands it to both:

- `OmegaRuntime`, which records the tool events and the workflow runner's step events;
- `SubagentSupervisor.start`, which records each Tirion worker. `traceValueFree: true` keeps the prompt out of the trace; only the program name is recorded.

## Limits we have seen

- Omega's own documentation says of its journal stores: "Neither name is a crash-safety guarantee" (`types.d.ts:1328`).
- In `runs/shift2-deprecations/tool-journal.json`, a step that was running at a kill keeps only its `started` record. For example, `migrate_b04` has the record `dtjr-9f000d16f28050ee`. The resumed night finished that step from the checkpoint, and our per-batch journal made sure nothing was repeated. But the Omega journal never shows that step as finished. `crew/journey.mjs` points this out for each such step.
- The mailbox keeps only the last acknowledgement of a delivery. Once a delivery is `handled`, the time it was `received` is gone. Its claim time is still there.
