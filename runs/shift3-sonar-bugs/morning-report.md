# READY FOR REVIEW: all 1 batch landed, verified and passed the SonarQube gate

Landing Crew morning report for `shift3-sonar-bugs`, package `typeorm`. 1 of 1 batch landed. Base [`6eb03a5`](<https://github.com/Dakshhhhh-ops/seerr/commit/6eb03a5>), head [`9abb8de2`](<https://github.com/Dakshhhhh-ops/seerr/commit/9abb8de210c1ac5b2cd73aec5787a2b4112cb282>).
Time worked: **24 min 17 s**

The night ran without a stop.

![Morning comic](morning-comic.svg)

## Proven
- 1 batch landed with 0 TypeScript errors on record
- 1 batch landed with their related tests passing
- 1 batch passed the SonarQube gate
- The full test suite passed on the final commit

## Not proven
- 1 batch landed without a behaviour comparison: b01

## Your decision
- [ ] b01: landed without an old/new behaviour comparison. Is that enough for these files?

## Landed
- **b01** [`9abb8de2`](<https://github.com/Dakshhhhh-ops/seerr/commit/9abb8de210c1ac5b2cd73aec5787a2b4112cb282>): 3 SonarQube bugs in `server/subscriber/IssueSubscriber.ts`. Tirion session `sess_81d4f925e1ff5223`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (26 files), SonarQube: passed, behaviour: not measured

## Not landed
None.

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 3 | 0 |
| TypeScript errors | not measured | 0 (at b01, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #5: 0 |
| SonarQube bugs | main: 392 | main: 392; PR #5: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #5: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #5: 0 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #5: 59.8 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #5: 11.6 |

## The night
- Start: 2026-12-21 12:45 UTC. Last event: 2026-12-21 13:10 UTC.
- Unattended work: **24 min 17 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 1.
- Batches tried: 1. Extra attempts: 3. Model switches: 1.
- Tirion tokens: 390,428, all attempts.
- b01: `gemini-3-flash-preview` (`quota`), then `gemini-2.5-flash` (`ok`), then `gemini-2.5-flash` (`ok`), then `gemini-2.5-flash` (`ok`)

## Handoffs
10 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 12:46 scout -> migrator b01: `3 SonarQube bugs in 1 file`
- 12-21 12:48 migrator -> verifier b01: `2 files changed`
- 12-21 12:49 verifier -> migrator b01: `4 checks failed: diff guard: subscriber as any,; diff guard: subscriber as any,; diff guard: subscriber as any,; lint failed (exit 1): C:\Users\daksh\OneDrive\D...`
- 12-21 12:49 migrator -> verifier b01: `repair 1 done`
- 12-21 12:50 verifier -> migrator b01: `1 check failed: tsc: 6 errors: server/subscriber/IssueSubscriber.test.ts(16,41): error TS2769: No overload matches this call. | server/subscriber/IssueSubscribe...`
- 12-21 12:50 migrator -> verifier b01: `repair 2 done`
- 12-21 12:55 verifier -> lander b01: `checks passed, 26 test files run`
- 12-21 12:56 lander -> gate b01: `commit 9abb8de2`
- 12-21 13:01 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-21 13:10 herald -> human: `READY FOR REVIEW: 1 of 1 batches landed, 0 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
