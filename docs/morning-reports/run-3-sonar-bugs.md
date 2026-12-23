> Made again on 23 December 2026 from this night's records in [runs/shift9-sonar-bugs](<../../runs/shift9-sonar-bugs>), with newer report code. The original: [morning-report.md](<../../runs/shift9-sonar-bugs/morning-report.md>).

# NOT READY: 5 batches refused

The crew tried all 7 batches in 2 h 22 min of work. 2 landed and fixed 5 SonarQube bugs; 5 did not. Why: 3 times SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%); twice the bug SonarQube reported is still there. The full test suite passed on the final commit. The cost was not measured.

Landing Crew morning report for `shift9-sonar-bugs`, package `typeorm`. 2 of 7 batches landed. Base [`a5d10a85`](<https://github.com/Dakshhhhh-ops/seerr/commit/a5d10a85>), head [`ff663390`](<https://github.com/Dakshhhhh-ops/seerr/commit/ff6633900c5b6492febdd11381dcb2f2d3cf16c6>).
Time worked: **2 h 22 min**
Night budget: **3243830** of 12000000 tokens used; 0 batches did not start because of it.

The crew was not restarted during this night.

## Do this first

1. Review the 2 landed batches in [pull request #10](<https://github.com/Dakshhhhh-ops/seerr/pull/10>). Open b01 (no test calls a function in the changed file). Risk: in 1 batch no test calls the changed code.
2. Run b02, b03, b05, b06, b07 again, or do them by hand: [Not landed](#not-landed). Spent so far: 15 Tirion calls.

![Morning comic](../../runs/shift9-sonar-bugs/morning-comic.svg)

## The night, hour by hour (UTC)

| Hour | Landed | Taken out again | Refused | What else happened |
|---|---|---|---|---|
| 11:00 | b01 | b02 | b03 | night started at 11:11 |
| 12:00 | b04 |  | b05 |  |
| 13:00 |  | b06, b07 |  | full tests passed at 13:33, night finished at 13:33 (`succeeded`) |

## Proven

- 2 batches landed with 0 TypeScript errors on record
- 2 batches landed with their related tests passing
- 2 batches passed the SonarQube gate
- The full test suite passed on the final commit

## Not proven

- 5 batches refused
- 2 batches landed without a behaviour comparison: b01, b04

<details><summary>1 batch where no test calls the changed code, 2 commits a hook reformatted</summary>

- b01: server/api/rating/rottentomatoes.ts: no test calls a function in it; line hits may only come from loading the module
- b01: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/api/rating/rottentomatoes.ts`
- b04: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/lib/downloadtracker.test.ts`

</details>

## Your decision

- [ ] b02, b03, b05, b06, b07: try again, or migrate by hand?
- [ ] b01, b04: landed without an old/new behaviour comparison. Is that enough for these files?

## Not checked
The impact map was not made again; see the original report.

## Landed
- **b01** [`044209dd`](<https://github.com/Dakshhhhh-ops/seerr/commit/044209dd8f98c78061759a4cdbd4adc03223c91f>): 1 SonarQube bug in `server/api/rating/rottentomatoes.ts`. Tirion session `sess_493267ca34d23842`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (1 file), regression test: not feasible: the batch changed no test, SonarQube: passed, behaviour: not measured
- **b04** [`b1fbbfb1`](<https://github.com/Dakshhhhh-ops/seerr/commit/b1fbbfb1cc53cc0185c32d11b46147aa8555104b>): 4 SonarQube bugs in `server/lib/downloadtracker.ts`. Tirion session `sess_6d5a16a42d3b0f9d`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured

## Not landed
- **Refused** b02, b06, b07 (10 SonarQube bugs): SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%) (b02 68.0%, b06 77.4%, b07 68.8%).
- **Refused** b03 (13 SonarQube bugs): the bug SonarQube reported is still there (3 times) (b03 S9383 in `server/job/schedule.ts:288`, S9383 in `server/job/schedule.ts:289` and 1 more).
- **Refused** b05 (2 SonarQube bugs): the bug SonarQube reported is still there (b05 S1751 in `server/lib/imageproxy.ts:74`).

<details><summary>Reasons as recorded, files and Tirion sessions</summary>

- b02: `server/entity/MediaRequest.ts`; Tirion session `sess_8254d98d5e148e35`<br>`SonarQube quality gate failed: new_coverage 68.0 (limit 80)`
- b03: `server/job/schedule.ts`; Tirion session `sess_8a636fd9c13f8524`<br>`still broken: server/job/schedule.ts:288 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure where the call is made, wit...`<br>`still broken: server/job/schedule.ts:289 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure where the call is made, wit...`<br>`still broken: server/job/schedule.ts:292 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure where the call is made, wit...`
- b05: `server/lib/imageproxy.ts`; Tirion session `sess_cd23d0ef450724cb`<br>`still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- b06: `server/lib/scanners/plex/index.ts`; Tirion session `sess_53a4c68908c0b17f`<br>`SonarQube quality gate failed: new_coverage 77.4 (limit 80)`
- b07: `server/subscriber/IssueSubscriber.ts`; Tirion session `sess_52bae72632355197`<br>`SonarQube quality gate failed: new_coverage 68.8 (limit 80)`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b02: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 68.0 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b04: passed, issues: 0, rounds: 2, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b06: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 77.4 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b07: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 68.8 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 30 | 25 |
| TypeScript errors | not measured | 0 (at b04, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #10: 1 |
| SonarQube bugs | main: 392 | main: 392; PR #10: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #10: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #10: 1 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #10: 53.1 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #10: 11.6 |

## The night
- Start: 2026-12-23 11:11 UTC. Last event: 2026-12-23 13:33 UTC (finished, `succeeded`).
- Unattended work: **2 h 22 min** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 7. Extra attempts: 12. Model switches: 0.
- Lessons from earlier nights: 0 used, 5 new.
- Tirion tokens: 3,243,830, all attempts.
- b02: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b03: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b04: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b05: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

<details><summary>2 more model histories</summary>

- b06: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b07: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

</details>

## Handoffs
63 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-23 11:11 scout -> migrator b01: `1 SonarQube bug in 1 file`
- 12-23 11:11 scout -> migrator b02: `6 SonarQube bugs in 1 file`
- 12-23 11:11 scout -> migrator b03: `13 SonarQube bugs in 1 file`
- 12-23 11:11 scout -> migrator b04: `4 SonarQube bugs in 1 file`
- 12-23 11:11 scout -> migrator b05: `2 SonarQube bugs in 1 file`
- 12-23 11:11 scout -> migrator b06: `1 SonarQube bug in 1 file`
- 12-23 11:11 scout -> migrator b07: `3 SonarQube bugs in 1 file`
- 12-23 11:11 migrator -> verifier b01: `1 file changed`
- 12-23 11:16 verifier -> lander b01: `checks passed, 1 test file run`
- 12-23 11:17 lander -> gate b01: `commit 044209dd`
- 12-23 11:26 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-23 11:30 migrator -> verifier b02: `0 files changed`
- 12-23 11:42 verifier -> lander b02: `checks passed, 21 test files run`
- 12-23 11:43 lander -> gate b02: `commit b21a62fa`
- 12-23 11:47 gate -> migrator b02: `0 SonarQube issues, failed condition new_coverage 68.0 (limit 80)`
- 12-23 11:49 migrator -> verifier b02: `repair 1 done`
- 12-23 11:49 verifier -> migrator b02: `1 check failed: tsc: 2 errors: server/entity/MediaRequest.test.ts(222,22): error TS2552: Cannot find name 'MediaRequestStatus'. Did you mean 'MediaRequest'? | s...`
- 12-23 11:52 migrator -> verifier b02: `repair 2 done`
- 12-23 11:52 verifier -> gate b02: `repair rejected, 1 check failed: tsc: 1 errors: server/entity/MediaRequest.test.ts(11,3): error TS2724: '"@server/entity/MediaRequest"' has no exported member n...`
- 12-23 11:53 gate -> herald b02: `taken out again: quality gate failed: new_coverage 68.0 (limit 80)`

<details><summary>43 more handoffs</summary>

- 12-23 11:55 migrator -> verifier b03: `1 file changed`
- 12-23 11:56 verifier -> migrator b03: `4 checks failed: tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/job/schedule.ts(252,48): ...`
- 12-23 11:58 migrator -> verifier b03: `repair 1 done`
- 12-23 11:58 verifier -> migrator b03: `4 checks failed: tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/job/schedule.ts(252,48): ...`
- 12-23 11:59 migrator -> verifier b03: `repair 2 done`
- 12-23 11:59 verifier -> lander b03: `refused after 2 repairs, 3 checks failed: still broken: server/job/schedule.ts:288 typescript:S9383: Promises must be awaited, end with a call to .catch, end wi...`
- 12-23 11:59 lander -> herald b03: `refused, nothing committed: still broken: server/job/schedule.ts:288 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to ....`
- 12-23 12:01 migrator -> verifier b04: `1 file changed`
- 12-23 12:14 verifier -> lander b04: `checks passed, 21 test files run`
- 12-23 12:15 lander -> gate b04: `commit 3d075854`
- 12-23 12:20 gate -> migrator b04: `0 SonarQube issues, failed condition new_coverage 76.3 (limit 80)`
- 12-23 12:21 migrator -> verifier b04: `repair 1 done`
- 12-23 12:23 verifier -> migrator b04: `5 checks failed: diff guard: } as any,; diff guard: } as any,; diff guard: } as any,; diff guard: } as any,; lint failed (exit 1): C:\Users\daksh\OneDrive\Deskt...`
- 12-23 12:24 migrator -> verifier b04: `repair 2 done`
- 12-23 12:25 verifier -> lander b04: `checks passed, 1 test file run`
- 12-23 12:26 lander -> gate b04: `repair commit b1fbbfb1`
- 12-23 12:30 gate -> herald b04: `SonarQube gate passed, 0 issues`
- 12-23 12:35 migrator -> verifier b05: `0 files changed`
- 12-23 12:37 verifier -> migrator b05: `1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-23 12:37 migrator -> verifier b05: `repair 1 done`
- 12-23 12:38 verifier -> migrator b05: `1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-23 12:38 migrator -> verifier b05: `repair 2 done`
- 12-23 12:39 verifier -> lander b05: `refused after 2 repairs, 1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-23 12:39 lander -> herald b05: `refused, nothing committed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-23 12:45 migrator -> verifier b06: `0 files changed`
- 12-23 12:52 verifier -> lander b06: `checks passed, 10 test files run`
- 12-23 12:53 lander -> gate b06: `commit 2dfcd415`
- 12-23 12:57 gate -> migrator b06: `0 SonarQube issues, failed condition new_coverage 77.4 (limit 80)`
- 12-23 13:00 migrator -> verifier b06: `repair 1 done`
- 12-23 13:00 verifier -> migrator b06: `2 checks failed: edited a file outside the batch's lease lease-shift9-sonar-bugs-b06: server/lib/scanners/plex/plex.test.ts; tsc: 1 errors: server/lib/scanners/...`
- 12-23 13:02 migrator -> verifier b06: `repair 2 done`
- 12-23 13:02 verifier -> gate b06: `repair rejected, 1 check failed: Tirion changed nothing`
- 12-23 13:03 gate -> herald b06: `taken out again: quality gate failed: new_coverage 77.4 (limit 80)`
- 12-23 13:07 migrator -> verifier b07: `1 file changed`
- 12-23 13:18 verifier -> lander b07: `checks passed, 22 test files run`
- 12-23 13:19 lander -> gate b07: `commit 0b4b4726`
- 12-23 13:23 gate -> migrator b07: `0 SonarQube issues, failed condition new_coverage 68.8 (limit 80)`
- 12-23 13:24 migrator -> verifier b07: `repair 1 done`
- 12-23 13:24 verifier -> migrator b07: `7 checks failed: diff guard: manager: {} as any,; diff guard: connection: {} as any,; diff guard: manager: {} as any,; diff guard: connection: {} as any,; diff ...`
- 12-23 13:25 migrator -> verifier b07: `repair 2 done`
- 12-23 13:25 verifier -> gate b07: `repair rejected, 1 check failed: tsc: 2 errors: server/subscriber/IssueSubscriber.test.ts(113,29): error TS2352: Conversion of type '{ entity: Issue & { status:...`
- 12-23 13:26 gate -> herald b07: `taken out again: quality gate failed: new_coverage 68.8 (limit 80)`
- 12-23 13:33 herald -> human: `NOT READY: 2 of 7 batches landed, 5 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
