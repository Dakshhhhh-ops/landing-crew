# NOT READY: the SonarQube gate did not run for b01

Landing Crew morning report for `rehearsal2-compile-errors`, package `typeorm`. 1 of 1 batch landed. Base [`dd1b473`](<https://github.com/Dakshhhhh-ops/seerr/commit/dd1b473>), head [`89d1e631`](<https://github.com/Dakshhhhh-ops/seerr/commit/89d1e63160c8ae3147bcde615277d279e820e1be>).

## Needs your decision
- [ ] b01: run the SonarQube gate before review.
- [ ] b01: landed without an old/new behaviour comparison. Is that enough for these files?

## Landed
- **b01** [`89d1e631`](<https://github.com/Dakshhhhh-ops/seerr/commit/89d1e63160c8ae3147bcde615277d279e820e1be>): 7 TypeScript errors in `server/datasource.ts`, `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/routes/movie.ts`, `server/routes/tv.ts`, `server/routes/user/index.ts`, `server/utils/nestedTransaction.ts`. Tirion session `sess_5161c0f773388f7a`.<br>TypeScript errors: 0, TypeScript errors left: 0, tests: passed (19 files), SonarQube: **skipped**, behaviour: not measured

## Not landed
None.

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: **skipped**, issues: not measured, rounds: not measured, `no --pr-repo: this batch was NOT scanned by SonarQube`

## Before and after
| | Before | After |
|---|---|---|
| Planned TypeScript errors | 7 | 0 |
| TypeScript errors | not measured | 0 (at b01, the last commit) |
| Full test suite | not measured | passed |

## The night
- Start: 2026-12-19 23:04 UTC. Last event: 2026-12-19 23:27 UTC.
- Unattended work: **23 min 5 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 0. Model switches: 0.
- Tirion tokens: 300,252, all attempts.

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work.
