# READY FOR REVIEW: all 1 batch landed, verified and passed the SonarQube gate

Landing Crew morning report for `sonar-judge4`, package `typeorm`. 1 of 1 batch landed. Base [`62f45d2`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2>), head [`664d77bc`](<https://github.com/Dakshhhhh-ops/seerr/commit/664d77bc369e594e86ea2af92b7cd9b92d3c1aa1>).
Time worked: **19 min 27 s**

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
- **b01** [`664d77bc`](<https://github.com/Dakshhhhh-ops/seerr/commit/664d77bc369e594e86ea2af92b7cd9b92d3c1aa1>): 1 SonarQube bug in `server/lib/email/openpgpEncrypt.ts`. Tirion session `sess_5b55415104093614`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (19 files), SonarQube: passed, behaviour: not measured

## Not landed
None.

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=8>)

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 1 | 0 |
| TypeScript errors | not measured | 0 (at b01, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #8: 0 |
| SonarQube bugs | main: 392 | main: 392; PR #8: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #8: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #8: 0 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #8: 55.5 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #8: 11.6 |

## The night
- Start: 2026-12-21 16:48 UTC. Last event: 2026-12-21 17:07 UTC.
- Unattended work: **19 min 27 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 0. Model switches: 0.
- Tirion tokens: 182,870, all attempts.

## Handoffs
6 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 16:48 scout -> migrator b01: `1 SonarQube bug in 1 file`
- 12-21 16:54 migrator -> verifier b01: `0 files changed`
- 12-21 17:01 verifier -> lander b01: `checks passed, 19 test files run`
- 12-21 17:01 lander -> gate b01: `commit 664d77bc`
- 12-21 17:03 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-21 17:07 herald -> human: `READY FOR REVIEW: 1 of 1 batches landed, 0 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
