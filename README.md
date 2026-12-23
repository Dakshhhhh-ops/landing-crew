# Landing Crew

**Landing Crew finishes the breaking upgrades that survive the codemod, the compiler and the tests.** Dependency bots open upgrade PRs and leave them red. This crew migrates the code overnight, compares the app's answers before and after, checks every change before it lands, and leaves one PR and a report to read in the morning.

Evidence: [built with Tirion](docs/built-with-tirion.md) · [SonarQube rejections and repairs](docs/sonar-repair-evidence.md) · [recovery after a kill](docs/recovery-evidence.md) · [the same upgrade, three ways](docs/migration-verification.md) · [migration certificate with a replay of the nights](https://dakshhhhh-ops.github.io/landing-crew/certificate/)

**In five lines**

1. **The job:** seerr's stuck upgrade from TypeORM 0.3 to 1.1, a major version with 76 compile errors.
2. **The crew:** Tirion writes every fix. Omega runs the night and the handoffs. SonarQube scans the PR after every landed batch. Tirion also wrote [46% of Landing Crew's own code](docs/built-with-tirion.md#how-much-of-it-counted), and all but one line added since 01:00 IST on 22 December.
3. **The runs:** [three long ones](#three-long-runs): 8 h 4 min, 4 h 20 min and 6 h 30 min, each without a restart. In the first, 27 of 29 batches landed in the end (committed after every check passed, then scanned by SonarQube; a person still merges) and 18 of the 29 were sent back at least once first.
4. **The catch:** it compares the app's answers before and after the upgrade, and found a bug that compiles fine (the table below).
5. **The finish:** that run ended NOT READY. [Shift 3](#shift-3-finishing-the-upgrade) fixed what was left. The final code passes [every check in a clean copy](#the-final-check), and a person still has to review and merge it.

| Adding a title that is already blocklisted | seerr answers |
|---|---|
| Before the upgrade | 412, "Item already blocklisted" |
| After the upgrade, with a clean compile | **409, "Something wrong"** |
| After Tirion's fix | 412, "Item already blocklisted" |

A bot such as Renovate can open that PR and run a codemod, but it does not fix what the codemod misses. The PR goes red and waits. That is where this crew starts.

First target: [seerr-team/seerr#3660](https://github.com/seerr-team/seerr/pull/3660), TypeORM 0.3.31 to 1.1.4, with 76 TypeScript errors in 18 files. All work happens in a fork, never upstream.

## Judge's 2-minute tour

`npm run judge-verify` runs the quick checks below (check-claims, verify, replay) in one go, after `npm ci`, with no keys and no model, and ends with one PASS, FAIL or SKIPPED line for each. `npm run judge-verify -- --full` also runs preflight, which takes seconds, and plug-test, which takes minutes.

One row for each thing you score. Every claim links to its proof.

| You score | What we have | Shortest proof | Without it |
|---|---|---|---|
| **Tirion + SonarQube** | Tirion wrote every fix in seerr. SonarQube rejected 8 batches in [shift 8](runs/shift8/README.md) with nobody at the keyboard, and each one went back to the Tirion session that wrote it. 3 were repaired and passed, 5 were taken out again. Landing Crew itself is built with Tirion, too: it repaired 7 of our own pull requests after SonarQube rejected them. Nothing was planted. | Batch b03: [failed at 52.9% coverage](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057), [passed at 94.4%](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504) less than 5 minutes later. [Every rejection](docs/sonar-repair-evidence.md) · [every Tirion session on our code](docs/built-with-tirion.md) | Without Tirion nothing writes a fix; without SonarQube a batch lands marked "NOT scanned by SonarQube" and no finding sends it back. |
| **Omega** | It runs the whole night: steps, checkpoints, the handoffs between roles, the Tirion processes, undo, permissions and the records. [Each part, its file, and what goes wrong without it](#what-omega-does-here). | [A real kill](#pull-the-plug) in the middle of a Tirion edit, resumed in the same session. `npm run plug-test` repeats it with a stand-in for Tirion, no keys needed | The night does not run: its workflow, checkpoints, mailbox and records are all Omega's. |
| **The three as one crew** | Omega's workflow sends every code change through Tirion, and no batch stays in the PR unless SonarQube passes it. A rejection travels back the same way: SonarQube, Omega's mailbox, the same Tirion session. | [One night's issues](docs/journeys/shift2-behaviour.md), followed from Tirion to the commit and SonarQube | A SonarQube rejection stays a red check: nothing takes it back to the Tirion session that wrote the batch. |
| **Would a team leave it running?** | [Three long runs](#three-long-runs), two of them 6 hours or more with nobody touching the crew, a spending cap, limits on everything, and it [never merges](#what-keeps-it-safe-to-leave-alone). We [planted ten bugs](#ten-planted-bugs-7-caught) to test the checks and publish the three they missed. | [The 6-hour log](runs/shift2/night-shift.log), from line 76 on. `npm run check-claims` recounts this page's main numbers from the logs, offline | A killed shift stays down until someone starts it again, and without `LC_NIGHT_TOKENS` a night can use any number of tokens. |
| **Morning report** | One page: proven, not proven, your decision. The first line is a verdict, and it says NOT READY when it is not. | [A bad night](runs/shift8-sonar-bugs/morning-report.md) and [a good one](runs/shift3-behaviour/morning-report.md), whose verdict was wrong, and [we say how](#shift-3-finishing-the-upgrade) | Someone has to read the logs to know whether the PR is ready for review. |

Four commands, no keys and no accounts, after `npm ci`:

```bash
npm run check-claims                         # this page's main numbers against the logs
npm run verify                               # what each published night recorded, read with Omega's own stores
npm run replay -- runs/shift8-sonar-bugs     # Omega replays that night's journal and compares it with what was reported
npm run plug-test                            # kills the crew again and again; no finished step may repeat
```

## What Omega does here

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

[Run 3](#run-3-23-december) ran with the parts from 23 December. Where to see each one:

| Part | In run 3 |
|---|---|
| File lease | held 22 times; [refused an edit outside its files](runs/shift9/night-shift.log#L93) 4 times |
| Memory | 19 lessons saved, [read again](runs/shift9/night-shift.log#L53) 2 times |
| Token budget | [settled after every Tirion call](runs/shift9/night-shift.log#L12), 66 times |
| Undo with a receipt | 7 batches [taken out](runs/shift9/night-shift.log#L227); receipts in [undo.json](runs/shift9-sonar-bugs/undo.json) |
| Permissions and audit log | 54 pushes, commits and undos allowed and recorded in [audit.json](runs/shift9-sonar-bugs/audit.json) and [the web one](runs/shift9-web-bugs/audit.json); nothing had to be denied |
| Model health | [kept for each model](runs/shift9-sonar-bugs/model-health.json); no model was bad enough to go last |

Replay, trace export, the eval runner and the audit check run in our checks after a night, not during one. On run 3 the replay agrees with the report for every batch in all four steps, and the audit chain is whole: 54 decisions. Run `npm run verify` and `npm run replay -- runs/shift9-sonar-bugs` to see it.

The roles' rules, the stall rule for Tirion's provider retries, the spend cap and the locks are our own code.

The morning report counts what resuming saved. Counted afterwards from the shift2 logs, Omega resumed the nights 11 times and skipped 360 finished steps; 2 Tirion calls cut off by a kill were resumed in their own sessions, and 0 calls or commits were repeated. Details, with line numbers: [docs/omega.md](docs/omega.md).

One limit we found: a step that was running at a kill keeps only its `started` record in Omega's journal, even after the resumed night finishes it. Our per-batch journal covers that.

## What it found

The 412 that became a 409 [at the top of this page](#landing-crew) compiles in both cases. The new database driver that TypeORM 1.x requires reports errors in a different shape, so seerr's check for duplicates stops matching.

Landing Crew runs seerr's own routes on both versions and compares the answers: 38 scenarios, 7 differences. The comparison uses fixes we wrote by hand, to prove the cause. Having Tirion fix them is phase 4 of the [shift](#a-whole-shift). In the [6-hour run](#the-6-hour-run) its own fix brought the blocklist answer back to 412 and landed. [Shift 3](#shift-3-finishing-the-upgrade) fixed the rest. Details and limits: [docs/behaviour-findings.md](docs/behaviour-findings.md).

## The crew

The roles work in one durable [Omega](https://github.com/future-agi/omega) workflow and share one durable Omega mailbox. [Tirion](https://www.tirioncode.com/) is the only model in the crew and the only thing that edits the target's code. The other roles are plain code.

```mermaid
flowchart LR
  S[Scout<br/>finds the work] --> M[Migrator<br/>Tirion edits one batch]
  M --> V{Verifier<br/>code, not a model}
  V -- rejected, max 2 repairs --> M
  V -- passed --> L[Lander<br/>commits]
  L --> Q{Gate<br/>SonarQube on the PR}
  Q -- findings, max 2 repairs,<br/>4 while coverage rises --> M
  Q -- still failing: revert --> H[Herald<br/>morning report]
  Q -- passed --> H
  H --> P([A person])
```

| Role | What it does |
|---|---|
| Scout | Finds work with the target's own type checker: deprecated uses before the upgrade, compile errors after it, then scenarios that behave differently, then bugs SonarQube already reports. It sees deprecated type aliases that SonarQube rule S1874 does not (72 uses against 8 expected in seerr). |
| Migrator | Sends one small batch to `tirion --prompt`. Its session id is saved as soon as Tirion prints it. |
| Verifier | Checks that only allowed files changed and that nothing was silenced (`eslint-disable`, `@ts-ignore`, `NOSONAR`, `any`, skipped tests, TypeORM's check for missing search values). Then it runs `tsc`, ESLint, the Scout again, and every test that imports a changed file. If more than 20% of the changed lines are not run by any test, Tirion has to add one. |
| Lander | One commit per batch, with the Tirion session id in the message. |
| Gate | Scans the PR with SonarQube. Findings go back to the same Tirion session and the result is scanned again, at most twice; up to four times when untested code is all that is left and the last repair raised the coverage. A batch that still fails is reverted. A scan that does not finish is repeated, 3 scans at most; then the night stops instead of counting it as passed. |
| Herald | Writes the [morning report](#the-morning-report) from the logs. Fixed rules decide the verdict. |

### Handoffs

Work moves between roles as deliveries in the mailbox, including what is sent back for repair and the last handoff to a person. A role has to claim and acknowledge a delivery before it starts, and its answer is the next delivery. Each one carries the batch, the Tirion session, and the evidence: commit, failed checks or SonarQube issue keys. In the log it is one line, here from [sonar-judge2](runs/sonar-judge2/log.jsonl):

```
handoff gate -> migrator b02: 0 SonarQube issues, failed condition new_coverage 30.0 (limit 80)
```

The id of an answer follows from the id it answers, so a restarted night can see which work is already done and never sends, commits or pays for it twice. The morning report ends with the whole chain. To take over a night: `node crew/handoffs.mjs accept runs/<night>`.

## Pull the plug

Kill it at any moment and run the same command again. Finished steps are skipped, and Tirion reopens the session that was cut off.

This happened for real in `night2`: the process tree was force-killed while Tirion was editing batch 2. From [the log](runs/night2/log.jsonl):

```
14:49:59 migrate.session  b02  sess_71d18673a1674207
14:50:22 (killed)
14:50:34 night.resumed    skipping scout, migrate_b01, verify_b01, land_b01, gate_b01
14:50:34 migrate.started  b02  resume=sess_71d18673a1674207
14:50:47 migrate.done     b02
```

Check it yourself, without any key:

```bash
npm run plug-test
```

It uses a stand-in for Tirion and kills the crew 16 times: before a claim, after a claim, around the answers, in the middle of a repair, and in the middle of a batch. It checks that no finished call, commit or handoff is repeated. Then it kills a shift and checks that the watchdog starts it again.

## What keeps it safe to leave alone

- **Spending:** a hard cap for the whole project ($3 here; it was $2 until 20 December). The worst case is reserved before each paid call, and a crashed call keeps its reservation.
- **Quota:** when a model runs out, the next one takes over. If none is left, the batch is deferred and the same command picks it up later.
- **Limits:** capped model requests, time, crashes and repairs for each batch.
- **Scope:** a batch may edit only its own files. Your repo's scripts never see the crew's keys.
- **No merging:** it opens a PR inside your fork and stops. A person reviews and merges.
- **No hiding:** it has no code that can accept, mute or close a SonarQube issue, or change a gate.

### Bad patches it refuses

A model can make checks go quiet instead of fixing the code. [`crew/cheats.test.mjs`](crew/cheats.test.mjs) tries eleven ways to do that. A stand-in for Tirion makes the right migration, adds one bad edit and repeats it on every repair. The real Scout, Verifier and Lander do the rest. Each one must be refused with nothing committed, and the same migration without a bad edit must land.

| A patch that... | Refused by |
|---|---|
| silences the linter, the compiler or SonarQube, or casts to `any` | diff guard |
| switches a test off with `.skip` | diff guard |
| turns off TypeORM's check for missing search values | diff guard |
| deletes an assertion from an existing test | test check |
| deletes a test file | test check |
| edits a file it was not given | scope check |
| leaves a type error | TypeScript |
| changes nothing and says it is done | empty-change check |

These are the cheats we know of. For bugs that hide better, see the [ten planted bugs](#ten-planted-bugs-7-caught), where three got through.

## The morning report

The first line is a verdict: `READY FOR REVIEW`, `NOT READY` or `NOTHING LANDED`, with the reason. Next come the time and cost and three boxes: **Proven**, **Not proven** and **Your decision**. Then what landed, what did not and why, behaviour differences, gate results, and how long it really worked. Anything not measured says "not measured". With `DISCORD_WEBHOOK_URL` set, the boxes are also sent to a Discord channel. The shift2 reports were written before the boxes existed.

![The morning comic of the deprecations night: nine batches, each one a panel of real handoffs from Scout to Tirion, the Verifier, the Lander and the Gate](runs/shift2-deprecations/morning-comic.svg)

A comic of the deprecations night, drawn by code from the real handoffs, one panel per batch. The [behaviour night](runs/shift2-behaviour/morning-comic.svg) shows a refused batch. The comic was added after the 6-hour run, so these two were drawn later from the same logs.

An honest bad one: [night0](runs/night0/morning-report.md), where the free model quota ran out.

## Run it

You need Node 24, git, the [GitHub CLI](https://cli.github.com/) (signed in) and [Tirion](https://www.tirioncode.com/) 0.5 or later.

```bash
git clone https://github.com/Dakshhhhh-ops/landing-crew && cd landing-crew
npm ci
npm test             # about a minute, no keys needed
npm run plug-test    # kills the crew again and again, no keys needed
npm run test:all     # every night scenario, several minutes
```

A night on your own fork, checked out at `work/<repo>` with its dependencies installed:

```bash
cp .env.example .env   # add your keys
node --env-file=.env crew/night.mjs \
  --repo work/seerr --night night1 --pkg typeorm --tsconfig server/tsconfig.json \
  --tsc "pnpm -s typecheck:server" --lint "pnpm -s exec eslint" --test "pnpm -s test" \
  --pr-repo <you>/<fork> --pr-base develop --push-remote fork
```

- It uses the free Gemini Flash tier by default. `--config-set luna` picks a paid Tirion config set, under the cap.
- Without `--pr-repo` nothing is pushed and the report says that the gate did not run.
- `--coverage-judge sonarqube` leaves the coverage rule to SonarQube. A gate that fails on coverage alone then also goes back to Tirion.
- Tell SonarQube which files are tests, or it counts them as product code: [docs/sonarqube-setup.md](docs/sonarqube-setup.md).
- `npm run costs -- runs/<night>` shows what a night cost. `node crew/journey.mjs runs/<night>` writes the path of each issue through the crew ([example](docs/journeys/shift2-behaviour.md)).
- To leave it running overnight: [docs/run-overnight.md](docs/run-overnight.md).
- Another package needs a short replacement guide in [crew/migrations/](crew/migrations/). All other options are at the top of [crew/night.mjs](crew/night.mjs).

## A whole shift

[crew/shift.mjs](crew/shift.mjs) runs these phases one after another. The seerr shift is [shifts/shift2.json](shifts/shift2.json).

1. **Deprecations**, on the old TypeORM version, where the app still works.
2. **Bump** to TypeORM 1.1.4 and the new driver.
3. **Compile errors** that are left.
4. **Behaviour**: scenarios that answer differently than before.
5. **SonarQube bugs** that were already in the server code: 47, of which 42 are promises whose failure nobody handles.

A watchdog keeps it going:

```bash
node --env-file=.env crew/watchdog.mjs shifts/<shift>.json runs/<shift>
```

If the shift ends before it is done, [crew/watchdog.mjs](crew/watchdog.mjs) writes the reason to the log and runs the same command again after 30 seconds, then 60, 120 and so on, at most 5 times in a row. When the internet is down the crew checks every 30 seconds and goes on once it is back; that time is not counted as work. Locks make sure that a shift, or two nights in one checkout, never run twice at once. The watchdog dies with the terminal that started it, so use one that stays open.

## Three long runs

We ran the crew for a long stretch three times, each time on harder work or with more of Omega in it. All three logs are published whole.

| | [Run 1](#the-6-hour-run): 20 December | [Run 2](#run-2-22-december): 22 December | [Run 3](#run-3-23-december): 23 December |
|---|---|---|---|
| Log | [shift2](runs/shift2/night-shift.log), lines 76 to 403 | [shift8](runs/shift8/night-shift.log) | [shift9](runs/shift9/night-shift.log) |
| Work | the TypeORM upgrade in seerr | 47 SonarQube bugs in seerr's old code | Zod 3 to 4 in a second project, then the server bugs run 2 could not fix, then bugs in seerr's web pages |
| Without a restart | **8 h 4 min**, the first 6 with nobody touching it | **4 h 20 min**, until the work ran out | **6 h 30 min**, then we stopped it between two batches |
| Batches that passed SonarQube and stayed | 16 | 9 | 3 |
| Taken out after SonarQube said no | 0 | 5 | 7 |
| Refused by our own checks | 1 | 2 | 12 |
| Tirion's model | gpt-6-luna, behind a spending cap | Gemini, free | Gemini, free |
| What it shows | the crew can carry a real upgrade through the night | a SonarQube rejection goes back to Tirion and comes back as a pass | the crew keeps bad and untested work out, with Omega's newest parts running |

Run 1 counts the 8 h 4 min only; [all of shift2](#the-6-hour-run) landed 27 of 29 batches.

## The 6-hour run

`shift2` worked on seerr without a stop from 18:10 IST on 20 December to past 00:10 IST on 21 December 2026 (12:40 to 18:40 UTC, 20 December). Nobody touched the crew in that time and the watchdog had nothing to restart. It ran on without a restart until 02:14 IST, 8 hours and 4 minutes in all. The proof is [the log](runs/shift2/night-shift.log), lines 76 to 403. In those first 6 hours the longest silence in it is 21.5 minutes, while seerr's tests ran.

Who worked in each hour, counted from those lines (a batch can land, or get its SonarQube verdict, in the hour after its check):

| Hour | Tirion calls | Verifier passed / sent back | Batches landed | SonarQube verdicts |
|---|---|---|---|---|
| 1 | 5 | 3 / 2 | 4 | 3 |
| 2 | 2 | 2 / 0 | 2 | 3 |
| 3 | 9 | 3 / 6 | 3, and 1 refused | 2 |
| 4 | 3 | 1 / 1 | 1 | 2 |
| 5 | 4 | 1 / 3 | 1 | 1 |
| 6 | 4 | 2 / 2 | 2 | 2 |
| 7 | 4 | 2 / 2 | 2 | 2 |
| 8, and 4 minutes | 3 | 2 / 2 | 2 | 1 |

| Phase | Result | Report |
|---|---|---|
| Deprecations | 9 of 9 batches landed, all 72 deprecated uses gone | [READY FOR REVIEW](runs/shift2-deprecations/morning-report.md) |
| Compile errors | 1 of 1 landed; 2 errors were left after the bump, 76 without phase 1 | [READY FOR REVIEW](runs/shift2-compile-errors/morning-report.md) |
| Behaviour | 2 of 3 landed, 1 refused | [NOT READY](runs/shift2-behaviour/morning-report.md) |
| SonarQube bugs | 15 of 16 landed, 1 refused, 44 of 47 bugs fixed. At the 6-hour mark it was 5 batches and 13 bugs; the rest came after | [NOT READY](runs/shift2-sonar-bugs/morning-report.md) |

Every gate that finished passed with 0 open issues. One scan, for b09 of the SonarQube bugs, broke off on a network error; the next one, after b10, covered the same PR and passed. seerr's test step also ended without an error after each of the four phases, but our check then read only the exit code, which seerr's runner leaves at 0 even when a test fails. The count that holds is [the final check](#the-final-check). Four of the deprecation batches had landed before these 6 hours began, so 13 landed inside them.

What did not work:

- **The upgrade is not finished.** The behaviour phase recorded 6 differences and 3 are unresolved. Approving a request for a show without a TVDB id still loses the season id after two repairs, so the Lander refused that batch. The fix for deleting a user was in the same batch and did not land either. Two others were bugs before the upgrade, so a person has to decide what is right.
- **Batch b15 of the SonarQube bugs was refused**, with 3 bugs in `IssueSubscriber.ts`. The last of its two repairs broke a lint rule that needed one word (`import type`). The limit is two repairs, so it did not land.
- Four landed batches have no related test: b01 of the behaviour phase, and b05, b13 and b14 of the SonarQube bugs. The type check, ESLint and the full suite cover them, and the reports ask a person to read them.
- 18 of the 29 batches were sent back at least once, mostly because no test ran the changed lines. Once Tirion deleted lines from an existing test file; the Verifier sent it back.

The shift also stopped 4 times before those 6 hours and 8 times after them. Seven of the later restarts were made by hand, one by the watchdog; the cause of five silent stops is still unknown.
Every restart resumed from its checkpoint. The full list, with log lines: [docs/shift2-stops.md](docs/shift2-stops.md).

**Side-by-side test files.** seerr's suite took 2,018 s with one test file at a time. With `--test-files-at-once 4` it took 455 s. Each file got its own config folder (`--test-private-dir CONFIG_DIRECTORY`), so files could not share `settings.json`. Both runs passed 351 of 351 tests, and a test-by-test comparison found no difference. See `crew/fast-tests.cjs`.

## Run 2: 22 December

[Shift 8](runs/shift8/README.md) started at 21:58 IST and ended at 02:18, when the work ran out. It is not a 6-hour night and we do not count it as one. We moved its processes to faster cores in the first 3 minutes; nobody touched it after that.

- **9 of 16 batches landed** and fixed 17 bugs. The full test suite passed on the final commit.
- **SonarQube rejected 8 batches**, all for untested code. Three were repaired in the same Tirion session and passed; five were taken out again. [Batch by batch](#when-sonarqube-says-no).
- At 00:07 the first free model ran out of its daily quota. The crew went on with the next one by itself.
- The report said [NOT READY](runs/shift8-sonar-bugs/morning-report.md).

## Run 3: 23 December

[Shift 9](runs/shift9/README.md) started at 15:26 IST and ran 6 h 30 min without a restart. Nobody touched the crew in that time. The crew has no setting to stop after some hours, so we stopped it by hand between two batches; its last step has no morning report for that reason.

| Step | Landed | Taken out after SonarQube | Refused by our own checks |
|---|---:|---:|---:|
| zod-compile-errors | 0 | 0 | 1 |
| zod-behaviour | 0 | 0 | 4 |
| sonar-bugs | 2 | 3 | 2 |
| web-bugs | 1 | 4 | 5 |

**Little landed, and that is the honest result.** We chose the work badly. The server files were the ones run 2 had already failed on. No test reaches seerr's web pages, so SonarQube's 80% coverage limit stopped fixes in which it found no issue. The Zod batches could not pass one by one, because the type check wants the whole project clean.

One batch went round the whole loop with nobody stepping in. SonarQube refused `downloadtracker.ts` at 76.3% coverage, the same Tirion session wrote more tests, the Verifier sent those back once, and [SonarQube passed the next version](runs/shift9/night-shift.log#L293). When the first free model ran out of quota at 20:29 IST, the crew went on with the next one by itself.

| Hour | Tirion calls | Verifier passed / sent back | Commits | SonarQube answers |
|---|---|---|---|---|
| 1 | 13 | 0 / 12 | 0 | 0 |
| 2 | 8 | 2 / 6 | 2 | 3 |
| 3 | 8 | 3 / 6 | 3 | 2 |
| 4 | 10 | 3 / 6 | 3 | 6 |
| 5 | 11 | 4 / 7 | 4 | 4 |
| 6 | 14 | 2 / 11 | 2 | 3 |
| 7 | 2 | 3 / 0 | 3 | 3 |

What the newest Omega parts did in this run: [the table under What Omega does here](#what-omega-does-here).

## Shift 3: finishing the upgrade

[Shift 3](shifts/shift3.json) ran on 21 December 2026, 16:20 to 18:40 IST, to finish what shift2 had left open. It was not an unattended night: it was watched, stopped twice and started again by hand.

| Piece | Result |
|---|---|
| An issue without `mediaId` | Landed. Answers 400 with a clear message |
| Linking Jellyfin without a username | Landed after two repairs. Answers 400 |
| Deleted requests lost their season ids (2 scenarios) | Landed. TypeORM 1.1 reads `cascade: true` as "also remove", so it now says `['insert', 'update']` |
| 3 SonarQube bugs in `IssueSubscriber.ts` | Landed after two repairs. All 47 bugs of that phase are now fixed |

The first two were bugs before the upgrade too. We decided that both must answer 400, and [the scenarios](crew/behaviour/scenarios.cjs) name that decision. Reports: [behaviour](runs/shift3-behaviour/morning-report.md), [SonarQube bugs](runs/shift3-sonar-bugs/morning-report.md).

**The crew's own "READY FOR REVIEW" was wrong here.** In the Jellyfin batch, Tirion also set `invalidWhereValuesBehavior` to `ignore` for the whole database, which lets a missing value match any row again.

1. No rule covered that. A review outside the crew noticed it and stopped the crew before it landed, and the Verifier got [a rule for it](https://github.com/Dakshhhhh-ops/landing-crew/pull/2).
2. With the rule, the Verifier refused the setting and Tirion took it out of the file. But Tirion had already staged it. The Verifier looked at the files and the Lander committed what was staged, so the setting landed in `3ac11dd3`.
3. The review of the final diff found it, and it was removed by hand (`8a328633`). The Verifier now clears the staged copy first, so it checks [exactly what gets committed](https://github.com/Dakshhhhh-ops/landing-crew/pull/3). The new test fails without that line.

No other forbidden line is in the upgrade's 53 changed files. The logs and reports of the shift are unchanged.

SonarQube passed all four batches at the first scan, so in this shift it never sent work back. `--coverage-judge sonarqube` was on.

### The final check

Because the shift had checked some work with that setting on, everything ran again on the final commit `8a328633`, in a fresh clone:

| Check | Result |
|---|---|
| TypeScript | 0 errors |
| ESLint on the changed files | 0 errors, 2 warnings |
| seerr's whole test suite | 378 of 378 passed |
| Behaviour, before and after the upgrade | 35 of 38 scenarios the same; 2 answer 400 because a person decided it; 1 still differs, a constructed case that no seerr code does |
| A filled 0.3 database opened with 1.1 | 14 of 14 tables the same, 8 of 8 queries the same, no migration needed |
| SonarQube, the whole PR | passed: 0 issues, 96.7% coverage on new code |

The raw output is in [runs/final-check/](runs/final-check/). Run the database check yourself with `node crew/behaviour/database-check.mjs <repo on 0.3> <repo on 1.1> <out.json>`.

### Ten planted bugs: 7 caught

To see where the checks are blind, we put ten bugs we chose beforehand into the final code, one at a time. The behaviour comparison caught 6, and SonarQube 1 that nothing else saw. seerr's own tests failed for 4 of those 6, but its test runner ends with exit code 0 even when tests fail, and our check only read that code. It reads the printed count now. A second list of 24 faults, with its misses, is in [docs/evaluation-results.md](docs/evaluation-results.md).

Three got past everything: a missing owner check (a security hole: anyone who may create issues can edit other people's comments), a wrong field in a notification, and a copy-paste mistake in a default. The full table is in [runs/planted-bugs/](runs/planted-bugs/). Ten hand-made bugs are not a detection rate.

Afterwards we tried [a Skeptic](runs/skeptic/) on those three: a second, read-only Tirion session proposes requests, and plain code compares the answers before and after. It found the copy-paste mistake and missed the other two, the security hole included. We knew the bugs when we wrote its prompt, so this does not change the 7 of 10. Since 22 December `--skeptic <the project before the upgrade>` runs it at the end of a night. No real night has used that option yet.

## When SonarQube says no

[Shift 8](runs/shift8/README.md) worked through 47 real SonarQube bugs on 22 December, in seerr's old code. SonarQube rejected 8 of its 16 batches because tests ran too little of the new code. Each one went back to the Tirion session that had written it:

| Batch | Coverage of the new code (80% needed) | End |
|---|---|---|
| b03 | [52.9%](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057), then [94.4%](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504) | passed |
| b05 | [58.6%](https://github.com/Dakshhhhh-ops/seerr/runs/157870446187), [78.0%](https://github.com/Dakshhhhh-ops/seerr/runs/157874419960), then [87.7%](https://github.com/Dakshhhhh-ops/seerr/runs/157878477689) | passed |
| b13 | [77.8%](https://github.com/Dakshhhhh-ops/seerr/runs/157944802855), then [83.5%](https://github.com/Dakshhhhh-ops/seerr/runs/157952310072) | passed |
| b01, b04, b07, b12, b15 | between 56.3% and 77.0% | taken out again |

Two of the three passes are weaker than they look. One test Tirion wrote for b05 asserts nothing, and the test for b13 checks only the status code. SonarQube passed both. It found no wrong logic in this night; all 8 rejections were about coverage. The upgrade PR already fixes the same bugs, so this was a test of the loop, not new work.

### The small nights before it

In the upgrade itself, the Verifier caught problems before SonarQube saw them. To see SonarQube reject real work, we first ran small nights on the same SonarQube bugs, with `--coverage-judge sonarqube`. No fault was planted.

| Night | Result |
|---|---|
| [sonar-judge](runs/sonar-judge/morning-report.md) | The Verifier refused the only batch after two repairs. SonarQube never judged it. |
| [sonar-judge2](runs/sonar-judge2/morning-report.md) | 1 of 6 batches landed. SonarQube rejected four others for untested code, and every one was taken out again. |
| [sonar-judge3](runs/sonar-judge3/morning-report.md) | One of those four again, alone. Nothing landed: Tirion ran `git reset HEAD~1`, which undid an unrelated seerr commit, and the Verifier refused the result. SonarQube never judged it. |
| [sonar-judge4](runs/sonar-judge4/morning-report.md) | The same bug once more, after [a rule against that](https://github.com/Dakshhhhh-ops/landing-crew/pull/10). It landed, and SonarQube passed it at the first scan. |
| [sonar-judge5](runs/sonar-judge5/morning-report.md) | Six bugs in `MediaRequest.ts`. SonarQube rejected the fix at 26% coverage and both repairs, at 37.3% and 38.8%, so it was taken out again. |

In these five nights no rejection ended in a pass. Shift 8 was the first night where that happened.

What those nights taught us, and which faults in our own code they showed: [docs/small-nights.md](docs/small-nights.md).

**The pass of sonar-judge4 is weaker than it looks.** SonarQube shows 100% coverage on the new code, but no test runs it. Node counts the functions inside a class as covered even when no test ever creates that class. The crew does not catch this yet. In the upgrade PR it concerns 5 of 343 changed lines, all in the same class.

### On our own pull requests

SonarQube checks this repository too. Once we did not wait for it: [PR #15](https://github.com/Dakshhhhh-ops/landing-crew/pull/15) was merged on 21 December, 32 seconds before its SonarQube check failed. [PR #16](https://github.com/Dakshhhhh-ops/landing-crew/pull/16) fixed the findings 6 minutes later.

## Logs

Everything in [runs/](runs/) is raw output, failures included.

| Run | What happened |
|---|---|
| [night0](runs/night0/), [night1](runs/night1/) | Free quota ran out; then seerr's interactive commit prompt stopped the night. |
| [night2](runs/night2/) | Full loop with real SonarQube scans, including the force-kill above. |
| [trial1](runs/trial1/), [trial2](runs/trial2/) | One batch was refused because our prompt contradicted itself. On the second try SonarQube sent it back at 47.8% coverage. |
| [shift1](runs/shift1/) | Stopped by hand after 47 minutes: we counted coverage on the wrong lines, so good work was refused. Fixed since. |
| [rehearsal](runs/rehearsal/), [2](runs/rehearsal2/), [3](runs/rehearsal3/) | Practice for the later phases, without SonarQube. |
| [shift2](runs/shift2/) | [The 6-hour run](#the-6-hour-run), with the stops before it. One folder for each phase: `runs/shift2-*`. |
| [shift3](runs/shift3/) | [Finishing the upgrade](#shift-3-finishing-the-upgrade). Watched, and restarted by hand twice. |
| [sonar-judge](runs/sonar-judge/), [2](runs/sonar-judge2/), [3](runs/sonar-judge3/), [4](runs/sonar-judge4/), [5](runs/sonar-judge5/) | [Small nights](#when-sonarqube-says-no) to see SonarQube reject real work. |
| [shift4](runs/shift4/), [5](runs/shift5/), [6](runs/shift6/), [7](runs/shift7/) | New tries at an unattended night on 22 December. We stopped all four by hand. The Verifier had missed failing tests, an old git lock blocked every commit, a package was missing in our second checkout, and the crew gave up a batch without asking its other models. The three faults in the crew are fixed. |
| [shift8](runs/shift8/) | 4 hours 20 minutes with nobody at the keyboard, until the work ran out. [SonarQube rejected 8 batches](#when-sonarqube-says-no). |
| [shift9](runs/shift9/) | 6 h 30 min on 23 December with nobody touching the crew and no restart. [Little landed](#run-3-23-december). One folder for each step: `runs/shift9-*`. |
| [planted-bugs](runs/planted-bugs/) | Not a night: [ten bugs planted on purpose](#ten-planted-bugs-7-caught). |
| [skeptic](runs/skeptic/) | Not a night: a second Tirion session tries to break the finished change. |
| [zod-compile-errors](runs/zod-compile-errors/) | A second project, [Zod 3 to 4](docs/second-target.md). Nothing landed: the last repair left a syntax error and the Verifier refused it. |
| [final-check](runs/final-check/) | Not a night: every check again on the final commit, in a fresh clone. |
| [tirion-build](runs/tirion-build/) | The Tirion sessions that changed Landing Crew itself, from 21 December. |

## Limits

- Only TypeScript repos. Only the seerr upgrade is finished; [one night on a second project](docs/second-target.md) landed nothing.
- The behaviour scenarios were written for seerr by hand. Another repo needs its own.
- Behaviour was compared on SQLite, not Postgres.
- The night cannot tell yet when Tirion commits its own work, which our prompt forbids. We reported some of those runs [to the Tirion team](https://github.com/tirioncode/tirion/discussions/8#discussioncomment-20656100) as "no file changed", and that was wrong. From our logs they found the cause, a fault in Tirion's own reminder, and said the fix comes with the next release.
- AI tools that fix breaking upgrades already exist. In the docs we read (GitLab Duo, GitHub's agents, AWS Transform, bumpgen), we did not find one that compares old and new behaviour.

## Tools used

| Tool | Version | What it does here |
|---|---|---|
| [Tirion](https://www.tirioncode.com/) by Sonar | 0.5.0 | The Migrator: the only model-driven role. It wrote every seerr fix; one setting it had added was [taken out by hand](#shift-3-finishing-the-upgrade). Landing Crew's own code is built with it, too: [every session, and how much of the code is Tirion's](docs/built-with-tirion.md#how-much-of-it-counted). |
| [Omega](https://github.com/future-agi/omega) by Future AGI | `@future-agi/omega-core` 1.4.2 | The workflow, checkpoints, tool journal, mailbox, worker supervisor, sandbox that starts Tirion, and trace. |
| [SonarQube Cloud](https://sonarcloud.io/) | | The Gate: a PR scan after every landed batch; also the source of the bugs phase. |
| OpenAI gpt-6-luna | | The model Tirion used in shift2, behind a hard spending cap (`crew/providers.mjs`). |
| Google Gemini (free tier) | gemini-3.6-flash in shift2; mostly gemini-3.5-flash-lite in shift3 | Tirion's fallback model in shift2, its only one in shift3. Google often answered with gemini-3.5-flash-lite when another model was asked for; `served_model` in each `*.tirion.json` says which one answered. |
| Claude Code | | Wrote most of Landing Crew's own code until 21 December 2026. On 21 December it still wrote more new lines than Tirion, among them the certificate and the Zod check. From 22 December every change to the crew's code is written by Tirion, as [docs/built-with-tirion.md](docs/built-with-tirion.md) lists, and Claude Code only reviews it. It also writes the prompts for Tirion, reviews and tests what comes back, makes small edits and writes the docs. It wrote `crew/cheats.test.mjs`, because [Tirion's version](runs/tirion-build/cheats.json) never ran the Verifier. It also wrote `evaluation/check-claims.mjs`, because [Tirion's version](runs/tirion-build/check-claims.json) compared nothing. It also watched shift 3 and the small SonarQube nights, stopped and restarted them, and found and removed the [unsafe setting](#shift-3-finishing-the-upgrade). |
| Claude Opus 5.5 | | The model Tirion used from 22 December for Landing Crew's own code, through Tirion's Claude plan provider. The nights do not use it. |
| OpenRouter (free models) | flint-v1.1, glm-5.3 | Tried as Tirion's model at the start of sonar-judge5. No change came out of it. |
| Node.js, pnpm, TypeScript, ESLint, git, GitHub CLI | Node 24 | The checks the Verifier runs, and the commits and PR. |

## Team

[Daksh](https://github.com/Dakshhhhh-ops), [Ayush Agarwal](https://github.com/ayushagarwalhere) and [Harsh Bhushan Pathak](https://github.com/harshbpathak).

## License

MIT
