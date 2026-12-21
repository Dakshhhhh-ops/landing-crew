# READY FOR REVIEW: all 3 batches landed, verified and passed the SonarQube gate

Landing Crew morning report for `shift3-behaviour`, package `typeorm`. 3 of 3 batches landed. Base [`2daf5d8`](<https://github.com/Dakshhhhh-ops/seerr/commit/2daf5d8>), head [`6eb03a56`](<https://github.com/Dakshhhhh-ops/seerr/commit/6eb03a561f373ac4977ff0a4256d882c010f85a3>).
Time worked: **1 h 40 min**

Omega resumed this night 2 times and skipped 7 finished steps. Repeated work: 0 finished Tirion calls run again, 0 batches committed twice. 5 Tirion calls cut off by a stop resumed in their own session; 0 handoffs taken up again.

![Morning comic](morning-comic.svg)

## Proven
- 3 batches landed with 0 TypeScript errors on record
- 3 batches landed with their related tests passing
- 3 batches passed the SonarQube gate
- The full test suite passed on the final commit
- 4 behaviour differences fixed

## Not proven
Nothing on record.

## Your decision
Nothing beyond normal code review.

## Landed
- **b01** [`684f3acf`](<https://github.com/Dakshhhhh-ops/seerr/commit/684f3acf80b834a81b4b4c4728837e519ee7144a>): 1 behaviour change in `server/routes/issue.ts`. Tirion session `sess_65384493b817985a`.<br>TypeScript errors: 0, behaviour changes left: 0, tests: passed (1 file), SonarQube: passed, behaviour: 1 check
- **b02** [`3ac11dd3`](<https://github.com/Dakshhhhh-ops/seerr/commit/3ac11dd395e0613879336cac1ad8fd67c1c5f9b3>): 1 behaviour change in `server/routes/user/usersettings.ts`. Tirion session `sess_b473359a196310af`.<br>TypeScript errors: 0, behaviour changes left: 0, tests: passed (2 files), SonarQube: passed, behaviour: 1 check
- **b03** [`6eb03a56`](<https://github.com/Dakshhhhh-ops/seerr/commit/6eb03a561f373ac4977ff0a4256d882c010f85a3>): 2 behaviour changes in `server/routes/user/index.ts`, `server/subscriber/MediaRequestSubscriber.ts`. Tirion session `sess_350885c9d1991ec3`.<br>TypeScript errors: 0, behaviour changes left: 0, tests: passed (25 files), SonarQube: passed, behaviour: 2 checks

## Not landed
None.

## Behaviour differences
4 checks recorded, 4 different or incomplete, 0 unresolved.

- b01 `issue-create-without-mediaId` (`loud`), used in `server/routes/issue.ts:117`: fixed<br>old `a person decided: answer 400 (before the upgrade: result.status = 201; result.body.createdBy = {"permissions":2,"warnings":[],"id":1,"email":"u1@x.dev","plexUse...`, upgraded `result.status = 500; result.body.createdBy = missing; result.body.issueType = missing; result.body.problemSeason = missing; result.body.problemEpisode = missing...`, patched `a person decided: answer 400 (before the upgrade: result.status = 201; result.body.createdBy = {"permissions":2,"warnings":[],"id":1,"email":"u1@x.dev","plexUse...`
- b02 `jellyfin-link-without-username` (`loud`), used in `server/routes/user/usersettings.ts:398`: fixed<br>old `a person decided: answer 400 (before the upgrade: result.status = 422; result.body.message = "The specified account is already linked to a Seerr user")`, upgraded `result.status = 500; result.body.message = "Undefined value encountered in property 'User.jellyfinUsername' of a where condition. Set 'invalidWhereValuesBehavio...`, patched `a person decided: answer 400 (before the upgrade: result.status = 422; result.body.message = "The specified account is already linked to a Seerr user")`
- b03 `user-delete` (`silent`), used in `server/routes/user/index.ts:658`: fixed<br>old `result.body.requests.0.seasons.0.id = 2`, upgraded `result.body.requests.0.seasons.0.id = missing`, patched `result.body.requests.0.seasons.0.id = 2`
- b03 `request-approve-without-tvdb-id` (`silent`), used in `server/subscriber/MediaRequestSubscriber.ts:663`: fixed<br>old `result.body.seasons.0.id = 2`, upgraded `result.body.seasons.0.id = missing`, patched `result.body.seasons.0.id = 2`

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b02: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b03: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)

## Before and after
| | Before | After |
|---|---|---|
| Planned behaviour changes | 4 | 0 |
| TypeScript errors | not measured | 0 (at b03, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #5: 0 |
| SonarQube bugs | main: 392 | main: 392; PR #5: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #5: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #5: 0 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #5: 59.7 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #5: 11.6 |

## The night
- Start: 2026-12-21 10:50 UTC. Last event: 2026-12-21 12:45 UTC.
- Unattended work: **1 h 40 min** active. Not counted: 14 min 27 s in 2 gaps.
- Resumes: 2 (2 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 4.
- Batches tried: 3. Extra attempts: 7. Model switches: 4.
- Tirion tokens: 1,546,376, all attempts.
- b01: `gemini-3.8-flash` (`connection`), then `gemini-3.7-flash` (`connection`), then `gemini-3.8-flash` (`connection`), then `gemini-3-flash-preview` (`quota`), then `gemini-2.5-flash` (`ok`)
- b02: `gemini-2.5-flash` (`incomplete`), then `gemini-2.5-flash` (`incomplete`), then `gemini-2.5-flash` (`ok`)

## Handoffs
20 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 10:50 scout -> migrator b01: `1 behaviour change in 1 file`
- 12-21 10:50 scout -> migrator b02: `1 behaviour change in 1 file`
- 12-21 10:50 scout -> migrator b03: `2 behaviour changes in 2 files`
- 12-21 11:12 migrator -> verifier b01: `2 files changed`
- 12-21 11:14 verifier -> lander b01: `checks passed, 1 test file run`
- 12-21 11:15 lander -> gate b01: `commit 684f3acf`
- 12-21 11:17 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-21 11:28 migrator -> verifier b02: `1 file changed`
- 12-21 11:28 verifier -> migrator b02: `1 check failed: still broken: server/routes/user/usersettings.ts:398 jellyfin-link-without-username: Before the upgrade, a missing username matched another link...`
- 12-21 11:39 migrator -> verifier b02: `repair 1 done`
- 12-21 11:55 verifier -> migrator b02: `5 checks failed: diff guard: undefined: 'ignore',; diff guard: undefined: 'ignore',; diff guard: undefined: 'ignore',; diff guard: undefined: 'ignore',; diff gu...`
- 12-21 11:57 migrator -> verifier b02: `repair 2 done`
- 12-21 12:00 verifier -> lander b02: `checks passed, 2 test files run`
- 12-21 12:03 lander -> gate b02: `commit 3ac11dd3`
- 12-21 12:11 gate -> herald b02: `SonarQube gate passed, 0 issues`
- 12-21 12:17 migrator -> verifier b03: `0 files changed`
- 12-21 12:35 verifier -> lander b03: `checks passed, 25 test files run`
- 12-21 12:37 lander -> gate b03: `commit 6eb03a56`
- 12-21 12:41 gate -> herald b03: `SonarQube gate passed, 0 issues`
- 12-21 12:45 herald -> human: `READY FOR REVIEW: 3 of 3 batches landed, 0 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
