# Landing Crew

Dependency bots open upgrade PRs. Landing Crew finishes them overnight: it migrates the code, catches behaviour that changed without a compile error, checks every change before it lands, and leaves one PR and a report to read in the morning.

**In five lines**

1. **The job:** seerr's stuck upgrade from TypeORM 0.3 to 1.1, a major version with 76 compile errors.
2. **The crew:** Tirion writes every fix. Omega runs the night and the handoffs. SonarQube scans the PR after every landed batch.
3. **The run:** [6 hours without a stop](#the-6-hour-run), then more. 27 of 29 batches landed and 18 of the 29 were sent back at least once first.
4. **The catch:** it compares the app's answers before and after the upgrade, and found a bug that compiles fine: a 412 that turned into a 409.
5. **What is left:** 2 batches were refused and 3 behaviour differences are open. The report says NOT READY, and a person decides.

A bot such as Renovate opens a major-version PR and, where an admin allows it, can run your codemod before committing. It does not decide how to fix the code a codemod misses, and it leaves checking behaviour to your CI. So the PR goes red and waits. That waiting PR is where this crew starts.

First target: [seerr-team/seerr#3660](https://github.com/seerr-team/seerr/pull/3660), TypeORM 0.3.31 to 1.1.4. On that upgrade seerr has 76 TypeScript errors in 18 files. All work happens in a fork, never upstream.

![The morning comic of the deprecations night: nine batches, each one a panel of real handoffs from Scout to Tirion, the Verifier, the Lander and the Gate](runs/shift2-deprecations/morning-comic.svg)

The morning report comes with a comic of the night, drawn by code from the real handoffs: one panel per batch, and a stamp for what happened to it. This is the deprecations night of the 6-hour shift. Two batches were sent back to Tirion for missing tests and landed after one repair. The [behaviour night](runs/shift2-behaviour/morning-comic.svg) shows a refused batch. We added the comic after the 6-hour run, so the shift2 reports are still the originals and their comics were drawn afterwards from the same logs.

## What it found

Adding a title that is already blocklisted used to answer "Item already blocklisted" (412). After the upgrade it answers "Something wrong" (409). The code compiles in both cases. The new database driver that TypeORM 1.x requires reports errors in a different shape, so seerr's check for duplicates stops matching.

Landing Crew runs seerr's own routes on both versions and compares the answers: 38 scenarios, 7 differences. The comparison uses fixes we wrote by hand, to prove the cause. Having Tirion fix them is phase 4 of the [shift](#a-whole-shift). In the [6-hour run](#the-6-hour-run) its own fix brought the blocklist answer back to 412 and landed. Details and limits: [docs/behaviour-findings.md](docs/behaviour-findings.md).

## The crew

The roles work in one durable [Omega](https://github.com/future-agi/omega) workflow and share one durable Omega mailbox. [Tirion](https://www.tirioncode.com/) is the only model in the crew and the only thing that edits the target's code. The other roles are plain code.

```mermaid
flowchart LR
  S[Scout<br/>finds the work] --> M[Migrator<br/>Tirion edits one batch]
  M --> V{Verifier<br/>code, not a model}
  V -- rejected, max 2 repairs --> M
  V -- passed --> L[Lander<br/>commits]
  L --> Q{Gate<br/>SonarQube on the PR}
  Q -- findings, max 2 repairs --> M
  Q -- still failing: revert --> H[Herald<br/>morning report]
  Q -- passed --> H
  H --> P([A person])
```

| Role | What it does |
|---|---|
| Scout | Finds work with the target's own type checker: deprecated uses before the upgrade, compile errors after it, then scenarios that behave differently, then bugs SonarQube already reports. It sees deprecated type aliases that SonarQube rule S1874 does not (72 uses against 8 expected in seerr). |
| Migrator | Sends one small batch to `tirion --prompt`. Its session id is saved as soon as Tirion prints it. |
| Verifier | Checks that only allowed files changed and that nothing was silenced (`eslint-disable`, `@ts-ignore`, `NOSONAR`, `any`, skipped tests). Then it runs `tsc`, ESLint, the Scout again, and every test that imports a changed file. If more than 20% of the changed lines are not run by any test, Tirion has to add one. |
| Lander | One commit per batch, with the Tirion session id in the message. |
| Gate | Scans the PR with SonarQube. Findings go back to the same Tirion session and the result is scanned again. A batch that still fails is reverted. |
| Herald | Writes the [morning report](#the-morning-report) from the logs. Fixed rules decide the verdict. |

### Handoffs

Work moves between roles as deliveries in the mailbox, including what is sent back for repair and the last handoff to a person. A role has to claim and acknowledge a delivery before it starts, and its answer is the next delivery. Each one carries the batch, the Tirion session, and the evidence: commit, failed checks or SonarQube issue keys. In the log it is one line:

```
handoff gate -> migrator b03: 2 SonarQube issues: ...
```

The id of an answer follows from the id it answers, so a restarted night can see which work is already done and never sends, commits or pays for it twice. The morning report ends with the whole chain. To take over a night: `node crew/handoffs.mjs accept runs/<night>`.

### What Omega does here

| Job | Done by |
|---|---|
| The night's steps, and resuming after a kill | Omega workflow runner: `defineWorkflow`, checkpoints, `runner.resume` |
| Never running or paying for a finished step twice | Omega durable task journal |
| Handoffs between roles | Omega agent mailbox |
| Starting Tirion, streaming its output, time limits, stopping it | Omega `SubagentSupervisor` with its `LocalSandbox` command runner |
| Knowing which Tirion call a kill cut off | Omega worker store (`tirion-workers.json`, encrypted by Omega); the log says `tirion.interrupted` |
| A trace of the whole night | Omega `FileTraceSink`, in `runs/<night>/trace.json` |
| Our own code | The roles' rules, the stall rule for Tirion's provider retries, the spend cap, the locks |

The morning report counts what resuming saved (added after shift2, so its numbers here come from the same counter run on its logs): how many times Omega resumed the night, how many finished steps it skipped, and how many Tirion calls or commits were repeated. In shift2, Omega resumed the nights 11 times and skipped 360 finished steps; 2 Tirion calls cut off by a kill were resumed in their own sessions, and 0 calls or commits were repeated. Details, with line numbers: [docs/omega.md](docs/omega.md).

One limit we found: a step that was running at a kill keeps only its `started` record in Omega's journal, even after the resumed night finishes it. Our per-batch journal covers that.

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

## The morning report

The first line is a verdict: `READY FOR REVIEW`, `NOT READY` or `NOTHING LANDED`, with the reason. Next come the decisions that need a person, then what landed, what did not and why, behaviour differences, gate results, and how long it really worked. Anything not measured says "not measured".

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
- `--test-files-at-once 4` runs test files side by side. `--parallel 2` lets Tirion edit the next batch in a second checkout while this one is tested; batches still land in order. The shift did not use `--parallel`.
- `--coverage-judge sonarqube` leaves the coverage rule to SonarQube. A gate that fails on coverage alone then also goes back to Tirion.
- `npm run costs -- runs/<night>` shows what a night cost. `node crew/journey.mjs runs/<night>` writes the path of each issue through the crew ([example](docs/journeys/shift2-behaviour.md)).
- To leave it running overnight: [docs/run-overnight.md](docs/run-overnight.md).
- Another package needs a short replacement guide in [crew/migrations/](crew/migrations/).
- All options are at the top of [crew/night.mjs](crew/night.mjs). SonarQube setup: [docs/sonarqube-setup.md](docs/sonarqube-setup.md).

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

## The 6-hour run

`shift2` worked on seerr without a stop from 18:10 to past 00:10 IST on 20 December 2026 (12:40 to 18:40 UTC). Nobody touched the crew in that time and the watchdog had nothing to restart. The proof is [the log](runs/shift2/night-shift.log), from line 76 on. The longest silence in it is 21.5 minutes, while seerr's tests ran.

| Phase | Result | Report |
|---|---|---|
| Deprecations | 9 of 9 batches landed, all 72 deprecated uses gone | [READY FOR REVIEW](runs/shift2-deprecations/morning-report.md) |
| Compile errors | 1 of 1 landed; 2 errors were left after the bump, 76 without phase 1 | [READY FOR REVIEW](runs/shift2-compile-errors/morning-report.md) |
| Behaviour | 2 of 3 landed, 1 refused | [NOT READY](runs/shift2-behaviour/morning-report.md) |
| SonarQube bugs | 15 of 16 landed, 1 refused, 44 of 47 bugs fixed. At the 6-hour mark it was 5 batches and 13 bugs; the rest came after | [NOT READY](runs/shift2-sonar-bugs/morning-report.md) |

Every gate that finished passed with 0 open issues. One scan, for b09 of the SonarQube bugs, broke off on a network error; the next one, after b10, covered the same PR and passed. Also, seerr's whole test suite passed after each of the four phases. Four of the deprecation batches had landed before these 6 hours began, so 13 landed inside them.

What did not work:

- **The upgrade is not finished.** The behaviour phase recorded 6 differences and 3 are unresolved. Approving a request for a show without a TVDB id still loses the season id after two repairs, so the Lander refused that batch. The fix for deleting a user was in the same batch and did not land either. Two others were bugs before the upgrade, so a person has to decide what is right.
- **Batch b15 of the SonarQube bugs was refused**, with 3 bugs in `IssueSubscriber.ts`. The last of its two repairs broke a lint rule that needed one word (`import type`). The limit is two repairs, so it did not land.
- Four landed batches have no related test: b01 of the behaviour phase, and b05, b13 and b14 of the SonarQube bugs. The type check, ESLint and the full suite cover them, and the reports ask a person to read them.
- 18 of the 29 batches were sent back at least once, mostly because no test ran the changed lines. Once Tirion deleted lines from an existing test file; the Verifier sent it back.

The same shift had stopped four times before those 6 hours, and none of that time is counted: it died with the terminal that had started it (20 December, about 00:02 IST), we stopped it by hand (04:05), we force-killed it in the middle of a Tirion call to test the watchdog (17:09, running again after 31 seconds), and the whole process tree ended without an error at 17:59, most likely because its console window was closed. It resumed at the next unfinished step each time.

After the 6 hours the crew kept going with the SonarQube-bugs phase, and it stopped seven more times. The watchdog writes a `watchdog:` line for every restart it makes. These restarts have none, because we made them by hand with the same command. The watchdog had died together with the crew. [The log](runs/shift2/night-shift.log) shows each one as "the run before this one died without an exit line":

| Log line | Stopped (UTC, 20 Dec) | What happened | Started again |
|---|---|---|---|
| 404 | 20:44, silently | The whole process tree, watchdog included, ended without an error. | 20:57, by hand |
| 421-425 | 21:56, by us | We stopped it on purpose to switch on side-by-side test files (below). The restart came too soon: Windows was still ending the old night, so the new one refused to start ("already running"). The old `goOn` rule then saved the step as done, and the shift logged "shift finished". We fixed `crew/shift.mjs` so a failed step stays unfinished, added a test, and removed the wrong entry from `shift-state.json` by hand. | 21:56, by hand, and it ended at 21:57 |
| 426 | | The real restart. | 21:58, by hand |
| 430 | 21:58, silently | Same as line 404. | 22:08, by hand |
| 446 | 22:40, silently | Same as line 404. | 22:40, by hand |
| 467 | 23:12, silently | Same as line 404. | 23:13, by hand |
| 472 | 23:14, silently | Same as line 404, one minute after that restart. | 23:16, by hand |

We do not know why the whole tree died five times. The first three times we had started `node --test` in another checkout on the same machine seconds before, but the last two came with no tests running, so that is not the cause. Neither is Omega's clean-up of left-over sandbox processes, which works through POSIX process groups and never ends a Windows process tree. The silent stops ended with the restart at 23:16. The next stop, at 00:50 on 21 December (line 550), was a different one with a known cause: Omega ends a workflow after 64 supersteps by default, and 16 batches need 69. That time the watchdog was alive and restarted the shift by itself after 30 seconds. We raised the limit in `crew/night.mjs` before it did. Each time it resumed from its checkpoint and repeated no Tirion call, commit or handoff.

**Side-by-side test files.** seerr's suite took 2,018 s with one test file at a time. With `--test-files-at-once 4` it took 455 s. Each file got its own config folder (`--test-private-dir CONFIG_DIRECTORY`), so files could not share `settings.json`. Both runs passed 351 of 351 tests, and a test-by-test comparison found no difference. See `crew/fast-tests.cjs`.

## Logs

Everything in [runs/](runs/) is raw output, failures included.

| Run | What happened |
|---|---|
| [night0](runs/night0/) | Free quota ran out. Nothing landed. |
| [night1](runs/night1/) | First batch verified, then seerr's interactive commit prompt stopped the night. |
| [night2](runs/night2/) | Full loop with real SonarQube scans, including the force-kill above. |
| [trial1](runs/trial1/) | One batch landed. One was refused: we told Tirion to add tests and, in the same message, to edit only another file. It pointed out the conflict. Stopped by hand to fix that. |
| [trial2](runs/trial2/) | The refused batch again. Tirion added the tests, but SonarQube sent it back at 47.8% coverage, partly because we had not uploaded the coverage of the earlier batch. Fixed since. |
| [shift1](runs/shift1/) | Stopped by hand after 47 minutes: coverage of TypeScript was counted on the wrong lines, so good work was refused. Fixed since. |
| [rehearsal](runs/rehearsal/) | The later phases on a free model. The daily quota ran out, so the batch was deferred. |
| [rehearsal2](runs/rehearsal2/), [rehearsal3](runs/rehearsal3/) | A short practice without SonarQube, on a base where a script had already converted most old calls. Tirion fixed the 7 remaining compile errors and seerr's whole test suite passed on TypeORM 1.1.4, with the blocklist bug still in it. Then it tried that bug: see [What it found](#what-it-found). |
| [shift2](runs/shift2/) | [The 6-hour run](#the-6-hour-run), with the stops before it. One folder for each phase: `runs/shift2-*`. |

## Limits

- Only TypeScript repos, and only tried on seerr so far.
- The behaviour scenarios were written for seerr by hand. Another repo needs its own.
- Behaviour was compared on SQLite, not Postgres.
- AI tools that fix breaking upgrades already exist. In the docs we read (GitLab Duo, GitHub's agents, AWS Transform, bumpgen), we did not find one that compares old and new behaviour.

## Tools used

| Tool | Version | What it does here |
|---|---|---|
| [Tirion](https://www.tirioncode.com/) by Sonar | 0.5.0 | The Migrator: the only model-driven role, and the only thing that edits seerr. |
| [Omega](https://github.com/future-agi/omega) by Future AGI | `@future-agi/omega-core` 1.4.2 | The workflow, checkpoints, tool journal, mailbox, worker supervisor, sandbox that starts Tirion, and trace. |
| [SonarQube Cloud](https://sonarcloud.io/) | | The Gate: a PR scan after every landed batch; also the source of the bugs phase. |
| OpenAI gpt-6-luna | | The model Tirion used in the shifts, behind a hard spending cap (`crew/providers.mjs`). |
| Google Gemini (free tier) | gemini-3.6-flash | Tirion's fallback model. |
| Node.js, pnpm, TypeScript, ESLint, git, GitHub CLI | Node 24 | The checks the Verifier runs, and the commits and PR. |

## License

MIT
