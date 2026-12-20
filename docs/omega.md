# How Landing Crew uses Omega

Landing Crew uses `@future-agi/omega-core` 1.4.2, pinned in `package.json`. Omega makes a night durable. A night can be killed at any moment, and the same command picks it up again. Nothing that already finished runs twice, and no handoff between roles is lost or repeated.

Line numbers in our code are those of commit `ccc61ec`. Omega's are in `node_modules/@future-agi/omega-core/dist/`.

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
| `NoopSandbox` | `crew/night.mjs:397` | The base class of `TirionHost`. Our `run()` replaces the one that refuses to run anything (`sandbox.js:188-194`). See the next section for why. |

### Roles hand work over through a mailbox

| Omega API (`@future-agi/omega-core/agent-mailbox`) | Where we use it | What it gives us |
|---|---|---|
| `FileAgentMailboxStore` | `crew/handoffs.mjs:41` | **Exactly-once handoffs.** One durable mailbox per night, in `mailbox.json`. Every write holds a file lock and reloads the file first (`agent-mailbox.js:108`), then writes a tmp file and renames it (`agent-mailbox.js:238-247`). |
| `saveSession`, `getSession` | `crew/handoffs.mjs:48-50` | The crew is the session's participant list. `requireAcknowledgement: true` means a delivery only counts as done once it is acknowledged. |
| `appendDelivery`, `getDelivery` | `crew/handoffs.mjs:60-73` | A handoff is a delivery with a fixed id, `<night>/<batch>/<step>`. Sending it again returns the one that is already there, so a resend never makes a duplicate. Commit shas, Tirion sessions and SonarQube issue keys go in as `evidenceRefs`. |
| `claimNextDelivery` | `crew/handoffs.mjs:80` | A role works only on a delivery it has claimed. A claim is a lease, 5 minutes by default (`agent-mailbox.js:512-524`, `agent-mailbox-policy.js:22`). A lease that has run out can be claimed again (`agent-mailbox.js:510`). |
| `acknowledgeDelivery` (`received`, then `handled`) | `crew/handoffs.mjs:82`, `:87` | Together with "the answer's id is the question's id plus one", these two marks tell a restarted night exactly which step was cut off (`crew/handoffs.mjs:3-8`). |
| `listDeliveries`, `listSessions` | `crew/handoffs.mjs:53`, `:112` | Used by the morning report, by `crew/journey.mjs`, and by `node crew/handoffs.mjs accept`, where a person takes over the night. |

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

## Why our code starts the Tirion process

`crew/night.mjs:393-396` says Omega's own command runner cannot do three things. I read the Omega source to check each one. **Two of the three are wrong, and the third is only half right.**

**1. "Save the session id the moment it is printed": wrong.**

Omega streams a command's output while it runs:

- `SubagentRunInput` has `onStdoutChunk` and `onStderrChunk` (`subagents.d.ts:58-59`).
- `CommandSubagentRunner` hands both to the sandbox command (`subagents.js:680-681`), then calls `input.sandbox.run(command)` (`:683`).
- The command type says: "Called with each chunk of standard error as it arrives, before the command finishes" (`types.d.ts:2020-2021`).
- `LocalSandbox` wires them to the running child (`sandbox.js:485-486`, `:4973-4974`).

**2. "Stop a call that only repeats provider retries": half right.**

Omega has no timer for "no useful output for N seconds". A command has only a total `timeoutMs`, which sends SIGTERM and then SIGKILL 1.5 s later (`sandbox.js:5004-5012`). The `idleTimeoutMs` options elsewhere in Omega are for HTTP and queue workers.

But the stall rule does not need its own spawn. A stderr callback that aborts the run's `signal` would do the same job: Omega kills the child on abort (`sandbox.js:5013-5020`) and records the worker as `cancelled` (`subagents.js:687-688`). `SubagentSupervisor.cancel` also exists (`subagents.js:507`). The rule itself is ours either way: after a `provider retry N` line, stop the call if nothing else comes within `--retry-stall` seconds (`crew/night.mjs:441-443`).

**3. "Keep the SonarQube token out of it": wrong.**

`LocalSandbox` does not inherit the host environment:

- It starts from `PATH`, `HOME`, `TMPDIR`, `TMP`, `TEMP`, `SystemRoot` and `WINDIR` only (`sandbox.js:534-537`, `:5600-5608`).
- It adds only what the policy's `env` or `secretEnv`, or the command's own `env`, names (`types.d.ts:1278-1288`).
- Even with `inheritEnv: true`, it removes provider and server credentials (`child-env-scrub.js:70-82`).

So Omega keeps tokens out by default. If we switched, Tirion's own model keys would have to be listed in `secretEnv`.

**Why we really start it ourselves.** `TirionHost` came first, and it is what ran the 6-hour shifts. Omega still records every call, sweeps stale ones and limits each one's total time. Moving to `LocalSandbox` with `onStderrChunk`, an `AbortController` and `secretEnv` looks like a small change. It has not been tried, and these points need checking first:

- `LocalSandbox` starts a program directly, never through a shell (`types.d.ts:1998`), and checks it against a command allow-list (`types.d.ts:1290-1295`). Our own spawn has the same no-shell limit.
- Its default timeout, when none is given, is 30 s (`types.d.ts:2002-2005`).

## Tracing

Omega 1.4.2 has tracing built in:

- **A sink interface**, `TraceSink` (`types.d.ts:2339`).
- **A JSON file sink**, `FileTraceSink(filePath)` (`file-trace-sink.d.ts:29`).
- **OTLP export.** `OtelEgressSink` and `resolveOtelEgressFromEnv` (`otel-egress.d.ts:396`, `:541`) read `OTEL_EXPORTER_OTLP_ENDPOINT`.
- **A `trace` option** on `OmegaRuntime` (`runtime.d.ts:641-645`) and on `SubagentSupervisor.start` (`subagents.d.ts:40`).
- **Workflow event kinds** in its trace type: `workflow.step.started`, `workflow.step.retrying`, `workflow.step.finished`, `workflow.step.failed` and `workflow.checkpointed` (`types.d.ts:2263`).

`crew/trace.mjs` sends all three sources to one `FileTraceSink` in `runs/<night>/trace.json`:

- the runtime's tool events;
- the supervisor's events for each Tirion worker;
- the workflow runner's step events.

## Limits we have seen

- Omega's own documentation says of its journal stores: "Neither name is a crash-safety guarantee" (`types.d.ts:1328`).
- In `runs/shift2-deprecations/tool-journal.json`, a step that was running at a kill keeps only its `started` record. For example, `migrate_b04` has the record `dtjr-9f000d16f28050ee`. The resumed night finished that step from the checkpoint, and our per-batch journal made sure nothing was repeated. But the Omega journal never shows that step as finished. `crew/journey.mjs` points this out for each such step.
- The mailbox keeps only the last acknowledgement of a delivery. Once a delivery is `handled`, the time it was `received` is gone. Its claim time is still there.
