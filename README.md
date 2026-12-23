# Landing Crew

[![Landing Crew: a runway at night with the flight path of the first long run](docs/assets/cover.webp)](https://dakshhhhh-ops.github.io/landing-crew/)

**Landing Crew finishes the breaking upgrades that survive the codemod, the compiler and the tests.** Dependency bots open upgrade PRs and leave them red. This crew migrates the code overnight, checks every change, and leaves one PR and a report to read in the morning.

**[Watch the film (2:55)](https://youtu.be/6ndPotyeu_Y)** · [Two minutes for judges](JUDGES.md) · [Website](https://dakshhhhh-ops.github.io/landing-crew/) · [Docs](https://dakshhhhh-ops.github.io/landing-crew/docs/) · [Morning dashboard for the three long runs](https://dakshhhhh-ops.github.io/landing-crew/morning/) · [npm](https://www.npmjs.com/package/landing-crew) · [**All links**](#all-links)

Evidence: [built with Tirion](docs/built-with-tirion.md) · [SonarQube rejections and repairs](docs/sonar-repair-evidence.md) · [recovery after a kill](docs/recovery-evidence.md) · [the same upgrade, three ways](docs/migration-verification.md) · [migration certificate with a replay of the nights](https://dakshhhhh-ops.github.io/landing-crew/certificate/) · [every raw log](runs/README.md)

## Look at these first

- **A hard upgrade, finished.** 76 type errors down to 0 and [378 of 378 tests passing](#the-final-check) in a real open source app that a bot had left stuck.
- **A bug the compiler missed.** The upgraded app gave a wrong answer with 0 type errors. We found it by [asking the old and the new app the same questions](docs/behaviour-findings.md), and Tirion fixed it.
- **SonarQube's no goes back to the author.** One real batch went from [52.9% coverage, refused](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057), to [94.4%, passed](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504) in less than 5 minutes, in the same Tirion session. Nothing was planted.
- **Omega carries the whole night.** [46 of its parts](docs/omega.md#every-part-and-what-goes-wrong-without-it) are in the crew and its checks. After [a real kill in the middle of an edit](#pull-the-plug) the night went on in the same session.
- **Three long runs, every log published whole:** [8 h 4 min, 4 h 20 min and 6 h 30 min](#three-long-runs), each without a restart.
- **A report that admits it.** Its first line says [NOT READY](runs/shift8-sonar-bugs/morning-report.md) when the night is not ready.

**The job:** [seerr's stuck upgrade](https://github.com/seerr-team/seerr/pull/3660) from TypeORM 0.3 to 1.1, with 76 compile errors in 18 files. We work in a fork. The first long run ended NOT READY, [shift 3](#shift-3-finishing-the-upgrade) fixed what was left, and the final code passes [every check in a clean copy](#the-final-check). A person still has to review and merge it.

This is the bug that compiled fine:

| Adding a title that is already blocklisted | seerr answers |
|---|---|
| Before the upgrade | 412, "Item already blocklisted" |
| After the upgrade, with a clean compile | **409, "Something wrong"** |
| After Tirion's fix | 412, "Item already blocklisted" |

The crew runs seerr's own routes on both versions and compares the answers: 38 scenarios, 7 differences. [Details](docs/behaviour-findings.md).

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

Tirion is the only model in the crew. The other roles are plain code. [What each role does](docs/how-it-works.md#the-crew).

## Judge's 2-minute tour

More: [every judging criterion with its evidence](docs/scoring/README.md) · [tech stack](docs/tech-stack.md) · [build journal](docs/build-journal.md)

| You score | What we have | Shortest proof |
|---|---|---|
| **Tirion + SonarQube** | Tirion wrote every fix in seerr. SonarQube rejected 8 batches in [run 2](#run-2-22-december), and each went back to its Tirion session: 3 were repaired and passed, 5 were taken out. Tirion also repaired 7 of our own pull requests after SonarQube rejected them. Nothing was planted. | Batch b03: [failed at 52.9% coverage](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057), [passed at 94.4%](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504) less than 5 minutes later |
| **Omega** | It runs the whole night. [Each part](#what-omega-does-here). | [A real kill](#pull-the-plug) in the middle of a Tirion edit, resumed in the same session |
| **The three as one crew** | Tirion makes every change, SonarQube judges what lands, and Omega carries a rejection back to the same Tirion session. | [One night's issues](docs/journeys/shift2-behaviour.md), followed from Tirion to SonarQube |
| **Would a team leave it running?** | Two runs of 6 hours or more with nobody touching the crew, limits on everything, and it [never merges](#what-keeps-it-safe-to-leave-alone). | [The 6-hour log](runs/shift2/night-shift.log), from line 76 on |
| **Morning report** | One page, and the first line is a verdict. It says NOT READY when it is not. | [A bad night](runs/shift8-sonar-bugs/morning-report.md) and [a good one](runs/shift3-behaviour/morning-report.md), whose verdict was wrong, and [we say how](#shift-3-finishing-the-upgrade) |

### Try it on your own repo

```bash
npx landing-crew scan --pkg typeorm    # any package you want to upgrade
```

Run it inside the repo; add `--tsconfig server/tsconfig.json` if the code has its own. It counts the type errors and the deprecated uses, and shows the batches a night would make of them. It needs no key and changes nothing in your repo. [More](packages/scan/README.md).

### Check it yourself

No keys, no accounts and no model. `judge-verify` took 37 seconds on our laptop.

```bash
npm ci
npm run judge-verify    # one PASS, FAIL or SKIPPED line for each check
npm run plug-test       # kills the crew 16 times, takes minutes
```

`judge-verify` recounts this page's main numbers from the logs, reads each published night with Omega's own stores, and compares a night's report with Omega's replay. [More checks](docs/how-it-works.md#checks-you-can-run).

## What each tool does

### Tirion

Tirion gets one small batch at a time and keeps its session through repairs and restarts. The Verifier then checks that only allowed files changed and nothing was silenced, and runs `tsc`, ESLint and the related tests. If more than 20% of the changed lines are not run by any test, Tirion has to add one. Without Tirion nothing writes a fix. [Every session on our own code](docs/built-with-tirion.md).

### When SonarQube says no

SonarQube's findings go back to the Tirion session that wrote the batch, and a batch that still fails is reverted. The crew has no code that can mute an issue or change a gate. Without SonarQube a batch lands marked "NOT scanned by SonarQube".

All 8 rejections in run 2 were about coverage; SonarQube found no wrong logic. Two of the three passes are weaker than they look: one new test asserts nothing, and another checks only the status code. [Every rejection](docs/sonar-repair-evidence.md) · [five small nights before it](docs/small-nights.md), in which no rejection ended in a pass.

### What Omega does here

Everything is imported from `@future-agi/omega-core` 1.4.2, and the night does not run without it. Not every part was there in run 1; most came between 21 and 23 December. [All parts, with files and dates](docs/omega.md#every-part-and-what-goes-wrong-without-it).

| Job | Omega parts (46) | What goes wrong without them |
|---|---|---|
| Run the night | `defineWorkflow`, `inputStep`, `toolStep`, `workflowEdge`, `outputStep`, `AgentWorkflowRunner`, `OmegaRuntime`, `ToolRegistry`, `ProviderRegistry`, `tool` | A kill means starting over |
| Never repeat a finished step | `FileOmegaDurableTaskJournalStore` | A finished step gets paid for twice |
| Hand work over | `FileAgentMailboxStore`, `makeVerifiedHandoff`, `buildReconciliationPrompt` | A handoff between roles is lost or handled twice |
| Start Tirion | `SubagentSupervisor`, `FileSubagentSessionStore`, `LocalSandbox` | Nobody knows which call a kill cut off, and Tirion could see our SonarQube token |
| Keep edits in bounds | `createOmegaWorktreeLease`, `evaluateOmegaWorktreeScopeHandoff`, `transitionOmegaWorktreeLease` | Tirion can edit files that were not given to it |
| Undo a batch, once | `runOmegaDurableTaskEpoch`, `compensateOmegaDurableTaskEpoch`, `omegaDurableTaskCompensationReceiptToJson` | Nobody can prove that it was really taken out |
| Permissions, audit | `authorizeOmegaOperation`, `FileOmegaAuditLogStore`, `verifyOmegaAuditLogChain`, `readAuditChainAnchor` | Any role could push or open a PR. A merge is now denied |
| Learn from past nights | `FileMemoryStore`, `fenceUntrustedMemoryData` | Every night repeats the last one's mistakes |
| Stay in budget | `createSpendBudgetLedger`, `evaluateSpendBudget`, `settleSpendBudgetCall` | A night can use any number of tokens |
| Watch the model | `ToolHealthLedger`, `FileToolHealthStore`, `isUnhealthy` | The night keeps calling a model that is failing |
| Record the night | `FileTraceSink`, `withTracePayloadRedaction`, `redactSecretsInText`, `toOtelSpans` | No trace to read, or one with secrets in it |
| Prove each batch | `createOmegaEvidenceProofReceipt`, `FileOmegaProofReceiptStore` | The report could say something the journal does not |
| Replay and rehearse | `replayOmegaDurableTaskEpoch`, `createSubagentSessionReplay`, `compareSubagentSessionReplays`, `WorkflowEvalRunner`, `createWorkflowRegressionSuiteFromTraceEvents` | A change to the crew is first tried on a real night |

In [run 3](docs/omega.md#where-to-see-them-in-run-3) the lease refused an edit outside its files 4 times, 7 batches were taken out, and 54 pushes, commits and undos were allowed and recorded.

### Pull the plug

In `night2` the process tree was force-killed while Tirion was editing batch 2. 12 seconds later the night went on in the same session ([log](runs/night2/log.jsonl), [timeline](docs/recovery-evidence.md)). In shift2, Omega resumed the nights 11 times and skipped 360 finished steps; no call or commit was repeated. `npm run plug-test` kills the crew 16 times with a stand-in for Tirion.

## Three long runs

All three logs are published whole. [Hour by hour](docs/three-runs.md).

| | [Run 1](#the-6-hour-run): 20 December | [Run 2](#run-2-22-december): 22 December | [Run 3](#run-3-23-december): 23 December |
|---|---|---|---|
| Log | [shift2](runs/shift2/night-shift.log), lines 76 to 403 | [shift8](runs/shift8/night-shift.log) | [shift9](runs/shift9/night-shift.log) |
| Work | the TypeORM upgrade in seerr | 47 SonarQube bugs in seerr's old code | Zod 3 to 4 in a second project, then the server bugs run 2 could not fix, then bugs in seerr's web pages |
| Without a restart | **8 h 4 min**, the first 6 with nobody touching it | **4 h 20 min**, until the work ran out | **6 h 30 min**, then we stopped it between two batches |
| Batches that passed SonarQube and stayed | 16 | 9 | 3 |
| Taken out after SonarQube said no | 0 | 5 | 7 |
| Refused by our own checks | 1 | 2 | 12 |
| Tirion's model | gpt-6-luna, behind a spending cap | Gemini, free | Gemini, free |

### The 6-hour run

Run 1, `shift2`, worked on seerr from 18:10 IST on 20 December to 02:14 the next morning. For the first 6 hours nobody touched the crew and the watchdog had nothing to restart. The proof is the log: in those hours the longest silence in it is 21.5 minutes.

The table counts those 8 h 4 min only. In all of shift2, 27 of 29 batches landed (all checks passed, committed, then scanned by SonarQube), and 18 of the 29 were sent back at least once first, mostly because no test ran the changed lines.

It ended NOT READY, with 3 behaviour differences unresolved. The shift also stopped 4 times before those hours and 8 times after them; the cause of five silent stops is still unknown. [Every stop](docs/shift2-stops.md).

### Run 2: 22 December

[Shift 8](runs/shift8/README.md) is not a 6-hour night and we do not count it as one. We moved its processes to faster cores in the first 3 minutes; nobody touched it after that. 9 of 16 batches landed and fixed 17 bugs, and the full test suite passed. It was the first night in which a SonarQube rejection ended in a pass. The upgrade PR already fixes the same bugs, so this was a test of the loop, not new work. The report said [NOT READY](runs/shift8-sonar-bugs/morning-report.md).

### Run 3: 23 December

[Shift 9](runs/shift9/README.md) ran with Omega's newest parts and nobody touching the crew. We stopped it by hand, because the crew had no setting for that then, so its last step has no morning report. It has one now, `LC_SHIFT_HOURS`; no published night has used it yet.

**Little landed: 3 of 22 batches.** We chose hard work badly: server files that run 2 had already failed on, and web pages that no test reaches. In seerr, SonarQube took out 7 batches, all because too few of the new lines were tested. Our own checks refused 7 more: in 6 of them the bug was still there. In the second project our checks refused all 5 batches, and twice Tirion had put Zod back from 4.6.7 to 3.25.76 instead of fixing the code. [The crew refused both](runs/shift9/night-shift.log#L102).

One batch went round the whole loop alone: SonarQube refused `downloadtracker.ts` at 76.3% coverage, the same Tirion session wrote more tests, and [SonarQube passed the next version](runs/shift9/night-shift.log#L293).

## Shift 3: finishing the upgrade

Shift 3 fixed what run 1 had left open. It was watched, and stopped and restarted twice by hand.

**The crew's own "READY FOR REVIEW" was wrong here.** Tirion had also turned off a database-wide safety check, so a missing value could match any row. A review outside the crew noticed it and we added a rule. The Verifier then refused the setting, but a staged copy still got committed, and it was removed by hand. The Verifier now checks exactly what gets committed. [The whole story](docs/finishing-the-upgrade.md).

### The final check

Everything ran again on the final commit `8a328633`, in a fresh clone ([raw output](runs/final-check/)):

| Check | Result |
|---|---|
| TypeScript, and ESLint on the changed files | 0 errors, 2 ESLint warnings |
| seerr's whole test suite | 378 of 378 passed |
| Behaviour, before and after the upgrade | 35 of 38 scenarios the same; 2 answer 400 because a person decided it; 1 still differs, in a case no seerr code uses |
| A filled 0.3 database opened with 1.1 | 14 of 14 tables and 8 of 8 queries the same, no migration needed |
| SonarQube, the whole PR | passed: 0 issues, 96.7% coverage on new code |

### Ten planted bugs: 7 caught

We put ten bugs into the final code, one at a time. The behaviour comparison caught 6, and SonarQube 1 that nothing else saw. Three got past everything: a missing owner check (a security hole), a wrong field in a notification, and a copy-paste mistake in a default. This is not a detection rate. [The full table](runs/planted-bugs/) · [a second list of 24 faults](docs/evaluation-results.md).

## The morning report

The first line is `READY FOR REVIEW`, `NOT READY` or `NOTHING LANDED`, with the reason. Then come at most three things to do first, the night hour by hour, and three boxes: **Proven**, **Not proven** and **Your decision**. Anything not measured says "not measured".

See [run 2's report in this form](docs/morning-reports/run-2-sonar-bugs.md), made again later from its records, and [the one written that night](runs/shift8-sonar-bugs/morning-report.md). The [dashboard](https://dakshhhhh-ops.github.io/landing-crew/morning/) puts all three long runs on one page.

![The morning comic of the deprecations night: one panel for each of its nine batches](runs/shift2-deprecations/morning-comic.svg)

Code draws this comic from the real handoffs. This one was drawn later, from the night's logs.

## What keeps it safe to leave alone

- **Spending:** a hard cap for the whole project ($3 here). The worst case is reserved before each paid call.
- **Limits:** on requests, time, crashes and repairs for each batch. A night has no token limit unless you set `LC_NIGHT_TOKENS`.
- **Stop time:** set `LC_SHIFT_HOURS` and it takes no new batch after that. It finishes the one it is on, writes the report and stops.
- **Scope:** a batch may edit only its own files. Your repo's scripts never see the crew's keys.
- **No merging:** it opens a PR inside your fork and stops. A person reviews and merges.
- **No cheating:** [a test](crew/cheats.test.mjs) tries eleven ways to make checks go quiet. [Each must be refused](docs/how-it-works.md#bad-patches-it-refuses).

## Limits

- Only TypeScript repos. Only the seerr upgrade is finished; [the second project](docs/second-target.md) landed nothing.
- The behaviour scenarios were written for seerr by hand; another repo needs its own. They ran on SQLite, not Postgres.
- Coverage can look better than it is: Node counts a class's functions as covered even when no test creates that class. In the upgrade PR it concerns 5 of 343 changed lines.
- AI tools that fix breaking upgrades already exist. In the docs we read, we found none that compares old and new behaviour.
- The night cannot tell yet when Tirion commits its own work, which our prompt forbids. [More on this](docs/how-it-works.md#limits-in-full).

## Run it

You need Node 24, git, the [GitHub CLI](https://cli.github.com/) (signed in) and [Tirion](https://www.tirioncode.com/) 0.5 or later. For a night on your own fork, checked out at `work/<repo>` with its dependencies installed:

```bash
git clone https://github.com/Dakshhhhh-ops/landing-crew && cd landing-crew
npm ci && npm test     # no keys needed
cp .env.example .env   # add your keys
node --env-file=.env crew/night.mjs \
  --repo work/seerr --night night1 --pkg typeorm --tsconfig server/tsconfig.json \
  --tsc "pnpm -s typecheck:server" --lint "pnpm -s exec eslint" --test "pnpm -s test" \
  --pr-repo <you>/<fork> --pr-base develop --push-remote fork
```

It uses the free Gemini Flash tier by default. Without `--pr-repo` nothing is pushed and the gate does not run. Another package needs a short guide in [crew/migrations/](crew/migrations/). More: [options and whole shifts](docs/how-it-works.md#a-whole-shift) · [SonarQube setup](docs/sonarqube-setup.md) · [leaving it on overnight](docs/run-overnight.md).

## All links

| | |
|---|---|
| **See it** | [Film](https://youtu.be/6ndPotyeu_Y) · [Website](https://dakshhhhh-ops.github.io/landing-crew/) · [Docs site](https://dakshhhhh-ops.github.io/landing-crew/docs/) · [Judge page](https://dakshhhhh-ops.github.io/landing-crew/docs/JUDGES.html) · [Walkthrough](https://dakshhhhh-ops.github.io/landing-crew/walkthrough.html) · [Morning dashboard](https://dakshhhhh-ops.github.io/landing-crew/morning/) · [Certificate](https://dakshhhhh-ops.github.io/landing-crew/certificate/) |
| **Use it** | [npm package](https://www.npmjs.com/package/landing-crew) · [Scanner guide](packages/scan/README.md) · [Run it overnight](docs/run-overnight.md) · [Set up SonarQube](docs/sonarqube-setup.md) |
| **Live checks** | [SonarQube project](https://sonarcloud.io/project/overview?id=Dakshhhhh-ops_landing-crew) · [Test runs](https://github.com/Dakshhhhh-ops/landing-crew/actions/workflows/test.yml) |
| **Run logs** | [Run 1](runs/shift2/night-shift.log#L76-L403) · [Run 2](runs/shift8/night-shift.log) · [Run 3](runs/shift9/night-shift.log) · [Hour by hour](docs/three-runs.md) · [Every stop in run 1](docs/shift2-stops.md) · [All runs](runs/README.md) |
| **Morning reports** | [All reports](docs/morning-reports/README.md) · [Shift 3](runs/shift3-behaviour/morning-report.md) · [Run 2](runs/shift8-sonar-bugs/morning-report.md) |
| **Proof** | [Behaviour findings](docs/behaviour-findings.md) · [The upgrade, three ways](docs/migration-verification.md) · [SonarQube repairs](docs/sonar-repair-evidence.md) · [Recovery](docs/recovery-evidence.md) · [Evaluation](docs/evaluation-results.md) · [Second project](docs/second-target.md) |
| **How it is made** | [How it works](docs/how-it-works.md) · [Omega](docs/omega.md) · [Built with Tirion](docs/built-with-tirion.md) · [Tech stack](docs/tech-stack.md) · [Build journal](docs/build-journal.md) · [Experiments](docs/experiments.md) · [Finishing the upgrade](docs/finishing-the-upgrade.md) |
| **For judges** | [Two minutes](JUDGES.md) · [Scoring](docs/scoring/README.md) · [Sponsors](docs/sponsors/README.md) |
| **The upgrade** | [The stuck PR](https://github.com/seerr-team/seerr/pull/3660) · our fork: [PR 5](https://github.com/Dakshhhhh-ops/seerr/pull/5), [PR 10](https://github.com/Dakshhhhh-ops/seerr/pull/10) |
| **Given back** | Omega pull requests [809](https://github.com/future-agi/omega/pull/809) and [810](https://github.com/future-agi/omega/pull/810) · [Tirion discussion 8](https://github.com/tirioncode/tirion/discussions/8) |

## Tools used

| Tool | Version | What it does here |
|---|---|---|
| [Tirion](https://www.tirioncode.com/) by Sonar | 0.5.0 | The Migrator: the only model-driven role. It wrote every seerr fix; one setting it had added was [taken out by hand](#shift-3-finishing-the-upgrade). Landing Crew's own code is built with it, too: [every session](docs/built-with-tirion.md). |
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
