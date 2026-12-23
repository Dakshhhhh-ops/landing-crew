# Finishing the upgrade, and testing the checks

What happened after the 6-hour run: the shift that fixed what it had left open, the final check, and ten bugs planted on purpose.

## Shift 3: finishing the upgrade

[Shift 3](../shifts/shift3.json) ran on 21 December 2026, 16:20 to 18:40 IST, to finish what shift2 had left open. It was not an unattended night: it was watched, stopped twice and started again by hand.

| Piece | Result |
|---|---|
| An issue without `mediaId` | Landed. Answers 400 with a clear message |
| Linking Jellyfin without a username | Landed after two repairs. Answers 400 |
| Deleted requests lost their season ids (2 scenarios) | Landed. TypeORM 1.1 reads `cascade: true` as "also remove", so it now says `['insert', 'update']` |
| 3 SonarQube bugs in `IssueSubscriber.ts` | Landed after two repairs. All 47 bugs of that phase are now fixed |

The first two were bugs before the upgrade too. We decided that both must answer 400, and [the scenarios](../crew/behaviour/scenarios.cjs) name that decision. Reports: [behaviour](../runs/shift3-behaviour/morning-report.md), [SonarQube bugs](../runs/shift3-sonar-bugs/morning-report.md).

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

The raw output is in [runs/final-check/](../runs/final-check/). Run the database check yourself with `node crew/behaviour/database-check.mjs <repo on 0.3> <repo on 1.1> <out.json>`.

### Ten planted bugs: 7 caught

To see where the checks are blind, we put ten bugs we chose beforehand into the final code, one at a time. The behaviour comparison caught 6, and SonarQube 1 that nothing else saw. seerr's own tests failed for 4 of those 6, but its test runner ends with exit code 0 even when tests fail, and our check only read that code. It reads the printed count now. A second list of 24 faults, with its misses, is in [docs/evaluation-results.md](evaluation-results.md).

Three got past everything: a missing owner check (a security hole: anyone who may create issues can edit other people's comments), a wrong field in a notification, and a copy-paste mistake in a default. The full table is in [runs/planted-bugs/](../runs/planted-bugs/). Ten hand-made bugs are not a detection rate.

Afterwards we tried [a Skeptic](../runs/skeptic/) on those three: a second, read-only Tirion session proposes requests, and plain code compares the answers before and after. It found the copy-paste mistake and missed the other two, the security hole included. We knew the bugs when we wrote its prompt, so this does not change the 7 of 10. Since 22 December `--skeptic <the project before the upgrade>` runs it at the end of a night. No real night has used that option yet.
