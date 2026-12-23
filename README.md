# Landing Crew

[![Landing Crew. Replay the overnight TypeORM migration.](docs/assets/cover.webp)](https://dakshhhhh-ops.github.io/landing-crew/)

**Landing Crew repairs breaking dependency upgrades overnight and checks whether the app still behaves the same way.** In the morning you get one pull request in your fork, a report of what passed and a list of decisions. You control the merge.

**[Replay the night](https://dakshhhhh-ops.github.io/landing-crew/)** · **[Two minutes for judges](JUDGES.md)** · **[Watch the film · 2:55](https://youtu.be/6ndPotyeu_Y)** · [Morning dashboard](https://dakshhhhh-ops.github.io/landing-crew/morning/) · [Docs](https://dakshhhhh-ops.github.io/landing-crew/docs/)

## One upgrade, three builds

[seerr’s dependency PR #3660](https://github.com/seerr-team/seerr/pull/3660) proposed moving TypeORM from 0.3.31 to 1.1.4. We worked in a [fork, PR #5](https://github.com/Dakshhhhh-ops/seerr/pull/5). The final build includes a supervised follow-up and a manual correction.

| Version bump | With TypeORM’s codemod | Final build at [`8a328633`](runs/final-check/) |
|---|---|---|
| 76 TypeScript errors in 18 files | 8 errors left | **0 errors · 378/378 tests passed** |

**Why keep checking after it compiles?** A user added a title that was already blocked. The old app replied `412 · Item already blocklisted`. A compiling upgrade replied `409 · Something wrong`. The driver had changed how it reported duplicates. [Tirion’s repair](https://github.com/Dakshhhhh-ops/seerr/commit/cfc93f287533e13ea1570110e466fff1f24ccd8d) restored the 412.

Of 38 scenarios, 35 matched the original, two now return 400 by human decision and one synthetic case still differs. All 14 SQLite tables and 8 queries matched. [Compare the builds](docs/migration-verification.md) · [Inspect the routes](docs/behaviour-findings.md)

## Judge's 2-minute tour

| What to check | Where to look |
|---|---|
| The tools working together | [52.9% → 94.4% coverage in 4m 26s](docs/scoring/integration.md). Omega carried a SonarQube rejection back to the same Tirion session. |
| Recovery during an edit | [A real force-kill](docs/recovery-evidence.md). The same session resumed 12 seconds later. |
| What a person still had to catch | [The unsafe setting that got through](docs/finishing-the-upgrade.md), the manual fix and the new checks. |
| How we built it | [Tirion’s contribution](docs/built-with-tirion.md) · [Omega in code](docs/omega.md) · [SonarQube repairs](docs/sonar-repair-evidence.md) · [Build journal](docs/build-journal.md) |

[Migration certificate](https://dakshhhhh-ops.github.io/landing-crew/certificate/) · [Tech stack](docs/tech-stack.md) · [SonarQube](https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_landing-crew) · [All judging criteria and demo evidence](docs/scoring/README.md) · [CI](https://github.com/Dakshhhhh-ops/landing-crew/actions/workflows/test.yml) · [Run monitor](https://dakshhhhh-ops.github.io/landing-crew/#monitor)

## Try the scanner

From a TypeScript project, preview which files need work. The [published scanner](https://www.npmjs.com/package/landing-crew) reads the project without editing it. No model key is needed.

```sh
npx landing-crew scan --pkg typeorm
```

Replace `typeorm` with your package. Add `--tsconfig server/tsconfig.json` to check a specific config. [Scan options](packages/scan/README.md) · [Try the recorded behavior check](https://dakshhhhh-ops.github.io/landing-crew/walkthrough.html#bench)

## Verify the records

With Node 24 and Git, from a fresh checkout of this repository, verify the published records without model credentials. Installation needs network access.

```sh
npm ci --ignore-scripts
npm run judge-verify
```

The checks recount seven claims, inspect Omega’s public records and compare the Shift 8 journal with its checkpoint. Encrypted worker sessions are excluded. [Reproduce the checks](docs/experiments.md) or [start a real shift](docs/how-it-works.md#your-own-night).

## Three long runs

| Continuous window | What happened |
|---|---|
| [Shift 2 · 8h 04m](runs/shift2/night-shift.log#L76-L403) | The first six hours ran unattended. The behavior report said [NOT READY](runs/shift2-behaviour/morning-report.md). |
| [Shift 8 · 4h 20m](runs/shift8/README.md) | SonarQube rejected eight batches. Three passed after repair, five were reverted. This was a separate run on server bugs. |
| [Shift 9 · 6h 30m](runs/shift9/night-shift.log) | Three batches stayed in the fork. [The crew refused two attempts to restore the old Zod version](runs/shift9/README.md). No Zod batch landed. [Why it stalled](docs/second-target.md). |

[Replay all three on one clock](https://dakshhhhh-ops.github.io/landing-crew/walkthrough.html#runs) · [Six rebuilt morning reports](docs/morning-reports/README.md) · [Original reports and logs](runs/README.md)

The crew never merges. Set `LC_SHIFT_HOURS` to finish the current batch and stop taking new work at the time limit. The recorded nights predate this option.

## Review the evidence

Shift 3 called a build ready with an unsafe database setting. A person removed it before the final checks. Postgres remains untested. [What got through](docs/finishing-the-upgrade.md) · [All limitations](docs/how-it-works.md#limits-in-full)

<details>
<summary><strong>Architecture, Tirion, SonarQube, Omega and crash recovery</strong></summary>

## How the crew works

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

Tirion writes the changes. Omega runs all six roles and keeps their checkpoints. The other five roles are ordinary code. [Architecture and safeguards](docs/how-it-works.md) · [One batch, every handoff](docs/journeys/shift2-behaviour.md)

## What each tool does

### Tirion

Tirion gets one small batch at a time and keeps its session through repairs and restarts. The Verifier then checks that only allowed files changed and nothing was silenced, and runs `tsc`, ESLint and the related tests. If more than 20% of the changed lines are not run by any test, Tirion has to add one. Without Tirion nothing writes a fix. [Every session on our own code](docs/built-with-tirion.md).

### When SonarQube says no

SonarQube's findings go back to the Tirion session that wrote the batch, and a batch that still fails is reverted. The crew has no code that can mute an issue or change a gate. Without SonarQube a batch lands marked "NOT scanned by SonarQube".

All 8 rejections in run 2 were about coverage; SonarQube found no wrong logic. Two of the three passes are weaker than they look: one new test asserts nothing, and another checks only the status code. [Every rejection](docs/sonar-repair-evidence.md) · [five small nights before it](docs/small-nights.md), in which no rejection ended in a pass.

### What Omega does here

Everything is imported from `@future-agi/omega-core` 1.4.2, and the night does not run without it. The first three rows ran in run 1, except the sandbox. The rest came between 21 and 23 December. [All parts, with files and dates](docs/omega.md#every-part-and-what-goes-wrong-without-it).

| Job | Main Omega parts | What goes wrong without it |
|---|---|---|
| Run the night | `defineWorkflow`, `AgentWorkflowRunner`, `FileOmegaDurableTaskJournalStore` | A kill means starting over, or a finished step gets paid for twice |
| Hand work over | `FileAgentMailboxStore` | A handoff between roles is lost or handled twice |
| Start Tirion | `SubagentSupervisor`, `LocalSandbox` | Nobody knows which call a kill cut off, and Tirion could see our SonarQube token |
| Keep edits in bounds | `createOmegaWorktreeLease` | Tirion can edit files that were not given to it |
| Undo a batch, once | `compensateOmegaDurableTaskEpoch` | Nobody can prove that it was really taken out |
| Permissions, audit | `authorizeOmegaOperation`, `FileOmegaAuditLogStore` | Any role could push or open a PR. A merge is now denied |
| Learn, stay in budget | `FileMemoryStore`, `createSpendBudgetLedger` | Every night repeats the last one's mistakes and can use any number of tokens |
| Prove it afterwards | `createOmegaEvidenceProofReceipt`, `replayOmegaDurableTaskEpoch` | The report could say something the journal does not |

In [run 3](docs/omega.md#where-to-see-them-in-run-3) the lease refused an edit outside its files 4 times, 7 batches were taken out, and 54 pushes, commits and undos were allowed and recorded.

### Pull the plug

In `night2` the process tree was force-killed while Tirion was editing batch 2. 12 seconds later the night went on in the same session ([log](runs/night2/log.jsonl), [timeline](docs/recovery-evidence.md)). In shift2, Omega resumed the nights 11 times and skipped 360 finished steps; no call or commit was repeated. `npm run plug-test` kills the crew 16 times with a stand-in for Tirion.

</details>

<details>
<summary><strong>The three recorded windows, supervised finish and planted bugs</strong></summary>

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

</details>

<details>
<summary><strong>Morning reports, spending limits, stop time and known gaps</strong></summary>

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

</details>

<details>
<summary><strong>Run a night in your fork</strong></summary>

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

</details>

<details>
<summary><strong>Tools, versions and project credits</strong></summary>

## Tools used

| Tool | Version | What it does here |
|---|---|---|
| [Tirion](https://www.tirioncode.com/) by Sonar | 0.5.0 | The Migrator: the only model-driven role. It wrote every seerr fix; one setting it had added was [taken out by hand](docs/finishing-the-upgrade.md). Landing Crew's own code is built with it, too: [documented sessions](docs/built-with-tirion.md). |
| [Omega](https://github.com/future-agi/omega) by Future AGI | `@future-agi/omega-core` 1.4.2 | The workflow, checkpoints, tool journal, mailbox, worker supervisor, sandbox that starts Tirion, and trace. |
| [SonarQube Cloud](https://sonarcloud.io/) | | The Gate: a PR scan after every landed batch; also the source of the bugs phase. |
| OpenAI gpt-6-luna | | The model Tirion used in shift2, behind a hard spending cap (`crew/providers.mjs`). |
| Google Gemini (free tier) | gemini-3.6-flash in shift2; mostly gemini-3.5-flash-lite in shift3 | Tirion's fallback model in shift2, its only one in shift3. Google often answered with gemini-3.5-flash-lite when another model was asked for; `served_model` in each `*.tirion.json` says which one answered. |
| Claude Code | | Wrote most of Landing Crew's own code until 21 December 2026. On 21 December it still wrote more new lines than Tirion, among them the certificate and the Zod check. The [session ledger](docs/built-with-tirion.md) distinguishes what each tool wrote. It also writes the prompts for Tirion, reviews and tests what comes back, makes small edits and writes the docs. It wrote `crew/cheats.test.mjs`, because [Tirion's version](runs/tirion-build/cheats.json) never ran the Verifier. It also wrote `evaluation/check-claims.mjs`, because [Tirion's version](runs/tirion-build/check-claims.json) compared nothing. It also watched shift 3 and the small SonarQube nights, stopped and restarted them, and found and removed the [unsafe setting](docs/finishing-the-upgrade.md). |
| Claude Opus 5.5 | | The model Tirion used from 22 December for Landing Crew's own code, through Tirion's Claude plan provider. The nights do not use it. |
| OpenRouter (free models) | flint-v1.1, glm-5.3 | Tried as Tirion's model at the start of sonar-judge5. No change came out of it. |
| Node.js, pnpm, TypeScript, ESLint, git, GitHub CLI | Node 24 | The checks the Verifier runs, and the commits and PR. |

The [session ledger](docs/built-with-tirion.md) documents Tirion’s contributions. The runway website, dashboard redesign, judging guide and public journal-only replay are outside that ledger.

</details>

## Team

[Daksh](https://github.com/Dakshhhhh-ops), [Ayush Agarwal](https://github.com/ayushagarwalhere) and [Harsh Bhushan Pathak](https://github.com/harshbpathak).

## License

MIT
