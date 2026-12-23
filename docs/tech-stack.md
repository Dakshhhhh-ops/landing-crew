# Landing Crew’s technology stack

[Home](../README.md) · [Interactive overview](https://dakshhhhh-ops.github.io/landing-crew/#stack) · [Sponsor evidence](sponsors/README.md) · [How to run it](how-it-works.md#your-own-night)

Tirion edits files. The other five roles run deterministic checks or take actions in the fork. Omega drives the workflow. A change can fail locally before it reaches a commit, or fail on the pull request after it has been pushed.

```mermaid
flowchart TD
  A["Scout · TypeScript and behavior checks"] --> B["Migrator · Tirion"]
  B --> C["Verifier · types, lint, tests, behavior"]
  C -->|pass| D["Lander · Git commit"]
  C -->|return evidence| B
  D --> E["Gate · GitHub PR and SonarQube Cloud"]
  E -->|repair permitted| B
  E -->|pass or revert| F["Herald · morning report"]
  C -->|refuse| F
  F --> G["Human review"]
  O["Omega · runner, mailbox, journal, checkpoints"] -.-> B
  O -.-> E
  O -.-> F
```

## During a night

Before starting a shift, use the [npm scanner](../packages/scan/README.md) to preview the work. Its [TypeScript analysis](../packages/scan/src/scan.mjs) groups deprecated uses and compiler failures into batches. The command reads the target project without editing it. [See the CLI tests](../packages/scan/scan.test.mjs).

| Technology | Job | Inspect it |
|---|---|---|
| Node.js 24, JavaScript modules and child processes | Run a shift, supervise commands and stop a command tree at its deadline | [Shift](../crew/shift.mjs) · [Command limits](../crew/limit.mjs) |
| Future AGI Omega Core 1.4.2 | Define steps and workflow edges, persist checkpoints, deliver messages and resume after interruption | [Runner](../crew/night.mjs) · [Mailbox](../crew/handoffs.mjs) · [Recorded steps](../runs/shift2-behaviour/tool-journal.json) |
| Tirion CLI | Edit one batch in a supervised session, receive failed checks and repair the same batch | [Session trail](journeys/shift2-behaviour.md) · [Repair prompt](../crew/repair-prompt.mjs) |
| Model providers through Tirion | Shift 2 used gpt-6-luna. Shifts 8 and 9 used Gemini. The router tracks failure and budget state. | [Run comparison](three-runs.md) · [Provider routing](../crew/providers.mjs) · [Health record](../runs/shift9-sonar-bugs/model-health.json) |
| TypeScript compiler API and `tsc` | Trace changed imports to routes, collect compiler errors and verify repairs | [Impact analysis](../crew/impact.mjs) · [Compiler scout](../crew/scout-tsc.mjs) |
| ESLint, `node:test`, LCOV | Check edited files, run relevant tests and identify uncovered changed lines | [Lint result](../runs/final-check/lint.log) · [Parallel tests](../crew/fast-tests.cjs) · [Coverage logic](../crew/coverage.mjs) |
| Git and GitHub CLI | Commit reviewed batches, push to the fork and open a pull request for a person | [Lander and Gate](../crew/night.mjs) · [Fork PR #5](https://github.com/Dakshhhhh-ops/seerr/pull/5) |
| SonarQube Cloud, SonarScanner and web API | Read outstanding issues, trigger a scan and wait for the specific PR analysis | [Scout](../crew/scout-sonar.mjs) · [Gate](../crew/sonar-gate.mjs) · [Failures and repairs](sonar-repair-evidence.md) |
| Omega worktree leases, permissions and audit records | Restrict files by batch and actions by role. Record approvals, refusals and reversals. | [Authorization](../crew/permissions.mjs) · [Scope refusal](../runs/shift9/night-shift.log#L93) · [Undo receipts](../runs/shift9-sonar-bugs/undo.json) |
| Omega memory and budget stores | Save lessons after a refusal, bound tokens when configured and retain spend across restarts | [Memory](../crew/memory.mjs) · [Budget](../crew/budget.mjs) · [Settlement records](../runs/shift9-sonar-bugs/budget.json) |

The [Omega API map](omega.md) dates each integration. The first run predates the newer file, memory and budget controls. The [dependency manifest](../package.json) and [lockfile](../package-lock.json) identify installed packages. The CLI tools and target applications have separate environments.

## Target applications and experiments

| Target | How it was exercised | Boundary |
|---|---|---|
| seerr · TypeORM 0.3.31 → 1.1.4 | Run real route code against SQLite. The [comparison](../crew/behaviour/compare.mjs) separates the driver change from the ORM upgrade and checks HTTP responses and state. | [38 scenarios](behaviour-findings.md), written for seerr |
| `sqlite3` → `better-sqlite3` | [Reopen a populated database](../crew/behaviour/database-check.mjs) and compare its tables and queries | [14 tables and eight queries](../runs/final-check/database.json). No Postgres run. |
| TypeORM codemod 1.0.5 | Apply the published recipe to the same starting PR and count the remaining compiler errors | [Comparison baseline](migration-verification.md). No measured behavior for this non-compiling build. |
| PlayCanvas editor MCP server · Zod 3 → 4 | [Exercise 54 fixed tool calls](../crew/zod-behaviour/run.mjs) against the project’s handlers | [Second target](second-target.md). No editor connection and no landed batches. |
| Planted faults and guard tests | Measure the original checks, then retest specific misses after adding guards | [Results and misses](evaluation-results.md) · [Guard tests](../crew/cheats.test.mjs) |

## What reviewers can inspect after a run

| Technology | Role and scope | Evidence |
|---|---|---|
| JSONL, Omega journals and proof receipts | Recount claims, compare journal entries with checkpoints, check receipts and audit decisions | [Verification](../evaluation/verify.mjs) · [Public replay](../evaluation/replay.mjs) |
| Omega traces and OpenTelemetry | Capture a trace locally during a shift. Export spans on demand afterward. | [Trace sink](../crew/trace.mjs) · [Saved trace](../runs/shift9-sonar-bugs/trace.json) · [Export command](experiments.md#inspect-a-trace) |
| Markdown, SVG and JSON | Produce the original [morning report](../crew/report.mjs), [comic](../crew/comic.mjs) and generated [certificate](../crew/certificate.mjs) | [Actual handover](../runs/shift2-behaviour/morning-report.md) · [Dashboard data](certificate/seerr-typeorm.json) |
| Offline HTML and log processing | Compare the three recorded windows and rebuild individual reports without editing the original logs | [Dashboard builder](morning/build.mjs) · [Six rebuilt reports](morning-reports/README.md) · [Report generator](../crew/report-again.mjs) |
| Discord webhook | Optional notification with the verdict, evidence gaps and decisions | [Formatter and transport](../crew/discord.mjs). No delivery claim for the published nights. |
| GitHub Actions, Pages and REST API | Run tests on Ubuntu, serve the site and read public checks on `main` when the monitor is in view | [CI workflow](../.github/workflows/test.yml) · [Monitor](monitor.js) |
| HTML, CSS, JavaScript and SVG | Replay six log highlights, then inspect recorded batches, timestamps and claim sources locally | [Flight path](flight.js) · [Dashboard renderer](../crew/certificate-page.mjs) · [Timeline controls](certificate/replay.js) |

Only the monitor queries GitHub for current check results. It does not observe a running migration. Recorded evidence remains readable if GitHub is unavailable. The exported certificate reports the exact commit it measured.

## Omega imports

The crew and its verification scripts import **46 distinct Omega names**, including the mailbox subpath. Count each name once, even if more than one file uses it. Test fixtures are excluded. This inventory groups each by one source location. The [implementation notes](omega.md) explain when the parts were added.

| Source | Imported names |
|---|---|
| [crew/budget.mjs](../crew/budget.mjs) | `createSpendBudgetLedger`, `evaluateSpendBudget`, `settleSpendBudgetCall` |
| [crew/handoffs.mjs](../crew/handoffs.mjs) | `FileAgentMailboxStore` |
| [crew/memory.mjs](../crew/memory.mjs) | `FileMemoryStore`, `fenceUntrustedMemoryData` |
| [crew/model-health.mjs](../crew/model-health.mjs) | `FileToolHealthStore`, `ToolHealthLedger`, `isUnhealthy` |
| [crew/night.mjs](../crew/night.mjs) | `AgentWorkflowRunner`, `FileOmegaDurableTaskJournalStore`, `FileOmegaProofReceiptStore`, `FileSubagentSessionStore`, `LocalSandbox`, `OmegaRuntime`, `ProviderRegistry`, `SubagentSupervisor`, `ToolRegistry`, `compensateOmegaDurableTaskEpoch`, `createOmegaEvidenceProofReceipt`, `createOmegaWorktreeLease`, `defineWorkflow`, `evaluateOmegaWorktreeScopeHandoff`, `omegaDurableTaskCompensationReceiptToJson`, `redactSecretsInText`, `inputStep`, `outputStep`, `runOmegaDurableTaskEpoch`, `tool`, `toolStep`, `transitionOmegaWorktreeLease`, `workflowEdge` |
| [crew/permissions.mjs](../crew/permissions.mjs) | `FileOmegaAuditLogStore`, `authorizeOmegaOperation` |
| [crew/repair-prompt.mjs](../crew/repair-prompt.mjs) | `buildReconciliationPrompt`, `makeVerifiedHandoff` |
| [crew/trace.mjs](../crew/trace.mjs) | `FileTraceSink`, `withTracePayloadRedaction` |
| [evaluation/preflight.mjs](../evaluation/preflight.mjs) | `WorkflowEvalRunner`, `createWorkflowRegressionSuiteFromTraceEvents` |
| [evaluation/replay.mjs](../evaluation/replay.mjs) | `compareSubagentSessionReplays`, `createSubagentSessionReplay`, `replayOmegaDurableTaskEpoch`, `toOtelSpans` |
| [evaluation/verify.mjs](../evaluation/verify.mjs) | `readAuditChainAnchor`, `verifyOmegaAuditLogChain` |

The public journal-only replay leaves private worker comparisons out. OpenTelemetry export and the regression suite run after a shift or during verification. The older runs did not exercise all 46 imports.
