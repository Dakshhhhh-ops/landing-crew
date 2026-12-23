# The three long runs in detail

Hour by hour and step by step, with what went wrong. The short version is [in the README](../README.md#three-long-runs).

## Three long runs

We ran the crew for a long stretch three times, each time on harder work or with more of Omega in it. All three logs are published whole.

| | [Run 1](#the-6-hour-run): 20 December | [Run 2](#run-2-22-december): 22 December | [Run 3](#run-3-23-december): 23 December |
|---|---|---|---|
| Log | [shift2](../runs/shift2/night-shift.log), lines 76 to 403 | [shift8](../runs/shift8/night-shift.log) | [shift9](../runs/shift9/night-shift.log) |
| Work | the TypeORM upgrade in seerr | 47 SonarQube bugs in seerr's old code | Zod 3 to 4 in a second project, then the server bugs run 2 could not fix, then bugs in seerr's web pages |
| Without a restart | **8 h 4 min**, the first 6 with nobody touching it | **4 h 20 min**, until the work ran out | **6 h 30 min**, then we stopped it between two batches |
| Batches that passed SonarQube and stayed | 16 | 9 | 3 |
| Taken out after SonarQube said no | 0 | 5 | 7 |
| Refused by our own checks | 1 | 2 | 12 |
| Tirion's model | gpt-6-luna, behind a spending cap | Gemini, free | Gemini, free |
| What it shows | the crew can carry a real upgrade through the night | a SonarQube rejection goes back to Tirion and comes back as a pass | the crew keeps bad and untested work out, with Omega's newest parts running |

Run 1 counts the 8 h 4 min only; [all of shift2](#the-6-hour-run) landed 27 of 29 batches.

## The 6-hour run

`shift2` worked on seerr without a stop from 18:10 IST on 20 December to past 00:10 IST on 21 December 2026 (12:40 to 18:40 UTC, 20 December). Nobody touched the crew in that time and the watchdog had nothing to restart. It ran on without a restart until 02:14 IST, 8 hours and 4 minutes in all. The proof is [the log](../runs/shift2/night-shift.log), lines 76 to 403. In those first 6 hours the longest silence in it is 21.5 minutes, while seerr's tests ran.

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
| Deprecations | 9 of 9 batches landed, all 72 deprecated uses gone | [READY FOR REVIEW](../runs/shift2-deprecations/morning-report.md) |
| Compile errors | 1 of 1 landed; 2 errors were left after the bump, 76 without phase 1 | [READY FOR REVIEW](../runs/shift2-compile-errors/morning-report.md) |
| Behaviour | 2 of 3 landed, 1 refused | [NOT READY](../runs/shift2-behaviour/morning-report.md) |
| SonarQube bugs | 15 of 16 landed, 1 refused, 44 of 47 bugs fixed. At the 6-hour mark it was 5 batches and 13 bugs; the rest came after | [NOT READY](../runs/shift2-sonar-bugs/morning-report.md) |

Every gate that finished passed with 0 open issues. One scan, for b09 of the SonarQube bugs, broke off on a network error; the next one, after b10, covered the same PR and passed. seerr's test step also ended without an error after each of the four phases, but our check then read only the exit code, which seerr's runner leaves at 0 even when a test fails. The count that holds is [the final check](finishing-the-upgrade.md#the-final-check). Four of the deprecation batches had landed before these 6 hours began, so 13 landed inside them.

What did not work:

- **The upgrade is not finished.** The behaviour phase recorded 6 differences and 3 are unresolved. Approving a request for a show without a TVDB id still loses the season id after two repairs, so the Lander refused that batch. The fix for deleting a user was in the same batch and did not land either. Two others were bugs before the upgrade, so a person has to decide what is right.
- **Batch b15 of the SonarQube bugs was refused**, with 3 bugs in `IssueSubscriber.ts`. The last of its two repairs broke a lint rule that needed one word (`import type`). The limit is two repairs, so it did not land.
- Four landed batches have no related test: b01 of the behaviour phase, and b05, b13 and b14 of the SonarQube bugs. The type check, ESLint and the full suite cover them, and the reports ask a person to read them.
- 18 of the 29 batches were sent back at least once, mostly because no test ran the changed lines. Once Tirion deleted lines from an existing test file; the Verifier sent it back.

The shift also stopped 4 times before those 6 hours and 8 times after them. Seven of the later restarts were made by hand, one by the watchdog; the cause of five silent stops is still unknown.
Every restart resumed from its checkpoint. The full list, with log lines: [docs/shift2-stops.md](shift2-stops.md).

**Side-by-side test files.** seerr's suite took 2,018 s with one test file at a time. With `--test-files-at-once 4` it took 455 s. Each file got its own config folder (`--test-private-dir CONFIG_DIRECTORY`), so files could not share `settings.json`. Both runs passed 351 of 351 tests, and a test-by-test comparison found no difference. See `crew/fast-tests.cjs`.

## Run 2: 22 December

[Shift 8](../runs/shift8/README.md) started at 21:58 IST and ended at 02:18, when the work ran out. It is not a 6-hour night and we do not count it as one. We moved its processes to faster cores in the first 3 minutes; nobody touched it after that.

- **9 of 16 batches landed** and fixed 17 bugs. The full test suite passed on the final commit.
- **SonarQube rejected 8 batches**, all for untested code. Three were repaired in the same Tirion session and passed; five were taken out again. [Batch by batch](sonar-repair-evidence.md#inside-a-night-with-nobody-at-the-keyboard).
- At 00:07 the first free model ran out of its daily quota. The crew went on with the next one by itself.
- The report said [NOT READY](../runs/shift8-sonar-bugs/morning-report.md).

## Run 3: 23 December

[Shift 9](../runs/shift9/README.md) started at 15:26 IST and ran 6 h 30 min without a restart. Nobody touched the crew in that time. The crew had no setting to stop after some hours, so we stopped it by hand between two batches; its last step has no morning report for that reason.

| Step | Landed | Taken out after SonarQube | Refused by our own checks |
|---|---:|---:|---:|
| zod-compile-errors | 0 | 0 | 1 |
| zod-behaviour | 0 | 0 | 4 |
| sonar-bugs | 2 | 3 | 2 |
| web-bugs | 1 | 4 | 5 |

**Little landed, and that is the honest result.** We chose the work badly. The server files were the ones run 2 had already failed on, and no test reaches seerr's web pages. In seerr, SonarQube took out 7 batches, all because too few of the new lines were tested. Our own checks refused 7 more: in 6 of them the bug was still there. In the second project our checks refused all 5 batches, and twice Tirion had put Zod back from 4.6.7 to 3.25.76 instead of fixing the code. [The crew refused both](../runs/shift9/night-shift.log#L102). The other Zod batches could not pass one by one, because the type check wants the whole project clean.

One batch went round the whole loop with nobody stepping in. SonarQube refused `downloadtracker.ts` at 76.3% coverage, the same Tirion session wrote more tests, the Verifier sent those back once, and [SonarQube passed the next version](../runs/shift9/night-shift.log#L293). When the first free model ran out of quota at 20:29 IST, the crew went on with the next one by itself.

| Hour | Tirion calls | Verifier passed / sent back | Commits | SonarQube answers |
|---|---|---|---|---|
| 1 | 13 | 0 / 12 | 0 | 0 |
| 2 | 8 | 2 / 6 | 2 | 3 |
| 3 | 8 | 3 / 6 | 3 | 2 |
| 4 | 10 | 3 / 6 | 3 | 6 |
| 5 | 11 | 4 / 7 | 4 | 4 |
| 6 | 14 | 2 / 11 | 2 | 3 |
| 7 | 2 | 3 / 0 | 3 | 3 |

What the newest Omega parts did in this run: [where to see them in run 3](omega.md#where-to-see-them-in-run-3).
