> Made again on 23 December 2026 from this night's records in [runs/shift8-sonar-bugs](<../../runs/shift8-sonar-bugs>), with newer report code. The original: [morning-report.md](<../../runs/shift8-sonar-bugs/morning-report.md>).

# NOT READY: 7 batches refused

The crew tried all 16 batches in 4 h 20 min of work. 9 landed and fixed 17 SonarQube bugs; 7 did not. Why: 5 times SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%); once the code does not compile; once the bug SonarQube reported is still there. The full test suite passed on the final commit. Tirion used 7,294,281 tokens; the cost was not measured.

Landing Crew morning report for `shift8-sonar-bugs`, package `typeorm`. 9 of 16 batches landed. Base [`03abd169`](<https://github.com/Dakshhhhh-ops/seerr/commit/03abd169>), head [`a5d10a85`](<https://github.com/Dakshhhhh-ops/seerr/commit/a5d10a851c7d50e80eb867decfaf30fc56182017>).
Time worked: **4 h 20 min**

The crew was not restarted during this night.

## Do this first

1. Review the 9 landed batches in [pull request #10](<https://github.com/Dakshhhhh-ops/seerr/pull/10>). Open b14 first (no test run), then b08, b11 (no test calls a function in the changed file). Risk: 1 batch landed with no test run; in 2 batches no test calls the changed code.
2. Run b01, b04, b06, b07, b09, b12, b15 again, or do them by hand: [Not landed](#not-landed). Spent so far: 25 Tirion calls.

![Morning comic](../../runs/shift8-sonar-bugs/morning-comic.svg)

## The night, hour by hour (UTC)

| Hour | Landed | Taken out again | Refused | What else happened |
|---|---|---|---|---|
| 16:00 | b02, b03 | b01 |  | night started at 16:28 |
| 17:00 | b05 | b04, b07 | b06 |  |
| 18:00 | b08, b10, b11, b13 | b12 | b09 | model quota ran out once (`gemini-3.5-flash-lite`) |
| 19:00 | b14 | b15 |  |  |
| 20:00 | b16 |  |  | full tests passed at 20:48, night finished at 20:48 (`succeeded`) |

## Proven

- 9 batches landed with 0 TypeScript errors on record
- 8 batches landed with their related tests passing
- 9 batches passed the SonarQube gate
- The full test suite passed on the final commit

## Not proven

- 7 batches refused
- 1 batch landed without a test run: b14
- 9 batches landed without a behaviour comparison: b02, b03, b05, b08, b10, b11, b13, b14 and 1 more

<details><summary>2 batches where no test calls the changed code, 5 commits a hook reformatted</summary>

- b08: server/lib/email/openpgpEncrypt.ts: no test calls a function in it; line hits may only come from loading the module
- b11: server/lib/refreshToken.ts: no test calls a function in it; line hits may only come from loading the module
- b03: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/api/servarr/sonarr.test.ts`
- b05: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/i18n/extractMessages.test.ts`
- b10: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/lib/notifications/index.test.ts`, `server/lib/notifications/index.ts`
- b13: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/routes/settings/index.test.ts`
- b14: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/scripts/prepareTestDb.ts`

</details>

## Your decision

- [ ] b01, b04, b06, b07, b09, b12, b15: try again, or migrate by hand?
- [ ] b14: landed without a test run (no related tests). Review these by hand.
- [ ] b02, b03, b05, b08, b10, b11, b13, b14 and 1 more: landed without an old/new behaviour comparison. Is that enough for these files?

## Not checked
The impact map was not made again; see the original report.

## Landed
- **b02** [`a8a9a731`](<https://github.com/Dakshhhhh-ops/seerr/commit/a8a9a731dbbcdc82d0f189b995c9ca09feee8662>): 2 SonarQube bugs in `server/api/servarr/radarr.ts`. Tirion session `sess_b5a70f9690527c7d`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (20 files), regression test: not feasible: the batch changed no test, SonarQube: passed, behaviour: not measured
- **b03** [`a5779c9b`](<https://github.com/Dakshhhhh-ops/seerr/commit/a5779c9b58bbe6c487580ee60c98070bda88d591>): 1 SonarQube bug in `server/api/servarr/sonarr.ts`. Tirion session `sess_b11c6f2f3a4c08af`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured
- **b05** [`7c2af245`](<https://github.com/Dakshhhhh-ops/seerr/commit/7c2af245b052d215f974fef5f075c781ba7458a6>): 3 SonarQube bugs in `server/i18n/extractMessages.ts`. Tirion session `sess_e026ae29dcf85b25`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured
- **b08** [`3028f2e5`](<https://github.com/Dakshhhhh-ops/seerr/commit/3028f2e51d50d6e5d9799cdd6464ca43e5105df1>): 1 SonarQube bug in `server/lib/email/openpgpEncrypt.ts`. Tirion session `sess_1e7a594a2cf61445`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (19 files), regression test: not feasible: the batch changed no test, SonarQube: passed, behaviour: not measured
- **b10** [`5e4e2749`](<https://github.com/Dakshhhhh-ops/seerr/commit/5e4e2749840812bdd9bc11aac933d1caeb025d23>): 1 SonarQube bug in `server/lib/notifications/index.ts`. Tirion session `sess_7b2bc8639d4d5391`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (20 files), regression test: not feasible: the tests do not load without the change, SonarQube: passed, behaviour: not measured
- **b11** [`99bf24ae`](<https://github.com/Dakshhhhh-ops/seerr/commit/99bf24aec70c5cf551183b775119dd7a26031aa7>): 1 SonarQube bug in `server/lib/refreshToken.ts`. Tirion session `sess_3c852ef779d3071e`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (8 files), regression test: not feasible: the batch changed no test, SonarQube: passed, behaviour: not measured
- **b13** [`cb38c810`](<https://github.com/Dakshhhhh-ops/seerr/commit/cb38c8101113816f2a7ecfc2842f0de16c12e287>): 2 SonarQube bugs in `server/routes/settings/index.ts`. Tirion session `sess_0dbcca9d51acbbb8`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured
- **b14** [`0b29225f`](<https://github.com/Dakshhhhh-ops/seerr/commit/0b29225f412b180b2bbc4a49025954bbdd9533a1>): 1 SonarQube bug in `server/scripts/prepareTestDb.ts`. Tirion session `sess_94c1035241370e5f`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: **not tested** (`no related tests`), SonarQube: passed, behaviour: not measured
- **b16** [`a5d10a85`](<https://github.com/Dakshhhhh-ops/seerr/commit/a5d10a851c7d50e80eb867decfaf30fc56182017>): 5 SonarQube bugs in `server/subscriber/MediaRequestSubscriber.ts`. Tirion session `sess_21091160530751bb`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (21 files), regression test: not feasible: the batch changed no test, SonarQube: passed, behaviour: not measured

## Not landed
- **Refused** b01, b04, b07, b12, b15 (15 SonarQube bugs): SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%) (b01 63.6%, b04 61.5%, b07 70.4%, b12 77.0%, b15 68.8%).
- **Refused** b06 (13 SonarQube bugs): the code does not compile (b06 2 TypeScript errors).
- **Refused** b09 (2 SonarQube bugs): the bug SonarQube reported is still there (b09 S1751 in `server/lib/imageproxy.ts:76`).

<details><summary>Reasons as recorded, files and Tirion sessions</summary>

- b01: `server/api/rating/rottentomatoes.ts`; Tirion session `sess_bab469e31ad16376`<br>`SonarQube quality gate failed: new_coverage 63.6 (limit 80)`
- b04: `server/entity/MediaRequest.ts`; Tirion session `sess_5b962b2d04d06db2`<br>`SonarQube quality gate failed: new_coverage 61.5 (limit 80)`
- b06: `server/job/schedule.ts`; Tirion session `sess_620b57eaa6ad1755`<br>`tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/job/schedule.ts(252,48): error TS7006: Parameter 'e' implicitly has an 'any' type.`
- b07: `server/lib/downloadtracker.ts`; Tirion session `sess_4cf113dbc0cf6428`<br>`SonarQube quality gate failed: new_coverage 70.4 (limit 80)`
- b09: `server/lib/imageproxy.ts`; Tirion session `sess_12bb541d6528d04c`<br>`still broken: server/lib/imageproxy.ts:76 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- b12: `server/lib/scanners/plex/index.ts`; Tirion session `sess_df56218ef7f82834`<br>`SonarQube quality gate failed: new_coverage 77.0 (limit 80)`
- b15: `server/subscriber/IssueSubscriber.ts`; Tirion session `sess_de41766605b0d25b`<br>`SonarQube quality gate failed: new_coverage 68.8 (limit 80)`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 63.6 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b02: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b03: passed, issues: 0, rounds: 2, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b04: **failed**, issues: 0, rounds: 3, `quality gate failed: new_coverage 61.5 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`); repair 3: did not use SonarQube's MCP server (`none in the session export`)
- b05: passed, issues: 1, rounds: 2, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`); repair 2: did not use SonarQube's MCP server (`none in the session export`)
- b07: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 70.4 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b08: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b10: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b11: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b12: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 77.0 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)

<details><summary>4 more gate results</summary>

- b13: passed, issues: 0, rounds: 1, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b14: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b15: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 68.8 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b16: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)

</details>

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 47 | 30 |
| TypeScript errors | not measured | 0 (at b16, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #10: 1 |
| SonarQube bugs | main: 392 | main: 392; PR #10: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #10: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #10: 1 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #10: 51.2 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #10: 11.6 |

## The night
- Start: 2026-12-22 16:28 UTC. Last event: 2026-12-22 20:48 UTC (finished, `succeeded`).
- Unattended work: **4 h 20 min** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 1.
- Batches tried: 16. Extra attempts: 26. Model switches: 1.
- Lessons from earlier nights: 0 used, 0 new.
- Tirion tokens: 7,294,281, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b03: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b04: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b05: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`incomplete`)

<details><summary>8 more model histories</summary>

- b06: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)
- b07: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b08: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)
- b09: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b10: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)
- b12: `gemini-3.5-flash-lite` (`quota`), then `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)
- b13: `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)
- b15: `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)

</details>

## Handoffs
144 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-22 16:28 scout -> migrator b01: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b02: `2 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b03: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b04: `6 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b05: `3 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b06: `13 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b07: `4 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b08: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b09: `2 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b10: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b11: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b12: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b13: `2 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b14: `1 SonarQube bug in 1 file`
- 12-22 16:28 scout -> migrator b15: `3 SonarQube bugs in 1 file`
- 12-22 16:28 scout -> migrator b16: `5 SonarQube bugs in 1 file`
- 12-22 16:33 migrator -> verifier b01: `1 file changed`
- 12-22 16:36 verifier -> lander b01: `checks passed, 1 test file run`
- 12-22 16:36 lander -> gate b01: `commit e65ef15d`
- 12-22 16:39 gate -> migrator b01: `0 SonarQube issues, failed condition new_coverage 63.6 (limit 80)`

<details><summary>124 more handoffs</summary>

- 12-22 16:39 migrator -> verifier b01: `repair 1 done`
- 12-22 16:40 verifier -> migrator b01: `1 check failed: tests failed (exit 0): server/api/rating/rottentomatoes.test.ts --------------------------------------------------------------------------------...`
- 12-22 16:40 migrator -> verifier b01: `repair 2 done`
- 12-22 16:41 verifier -> gate b01: `repair rejected, 1 check failed: tests failed (exit 0): server/api/rating/rottentomatoes.test.ts ---------------------------------------------------------------...`
- 12-22 16:41 gate -> herald b01: `taken out again: quality gate failed: new_coverage 63.6 (limit 80)`
- 12-22 16:43 migrator -> verifier b02: `1 file changed`
- 12-22 16:46 verifier -> lander b02: `checks passed, 20 test files run`
- 12-22 16:46 lander -> gate b02: `commit a8a9a731`
- 12-22 16:48 gate -> herald b02: `SonarQube gate passed, 0 issues`
- 12-22 16:51 migrator -> verifier b03: `1 file changed`
- 12-22 16:54 verifier -> lander b03: `checks passed, 20 test files run`
- 12-22 16:54 lander -> gate b03: `commit 6ac6bf7a`
- 12-22 16:56 gate -> migrator b03: `0 SonarQube issues, failed condition new_coverage 52.9 (limit 80)`
- 12-22 16:57 migrator -> verifier b03: `repair 1 done`
- 12-22 16:57 verifier -> migrator b03: `1 check failed: tsc: 1 errors: server/api/servarr/sonarr.test.ts(140,43): error TS2345: Argument of type '{ tvdbid: number; title: string; profileId: number; la...`
- 12-22 16:58 migrator -> verifier b03: `repair 2 done`
- 12-22 16:59 verifier -> lander b03: `checks passed, 1 test file run`
- 12-22 16:59 lander -> gate b03: `repair commit a5779c9b`
- 12-22 17:01 gate -> herald b03: `SonarQube gate passed, 0 issues`
- 12-22 17:03 migrator -> verifier b04: `1 file changed`
- 12-22 17:04 verifier -> migrator b04: `1 check failed: still broken: server/entity/MediaRequest.ts:757 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then ...`
- 12-22 17:05 migrator -> verifier b04: `repair 1 done`
- 12-22 17:08 verifier -> lander b04: `checks passed, 19 test files run`
- 12-22 17:09 lander -> gate b04: `commit a552160a`
- 12-22 17:11 gate -> migrator b04: `0 SonarQube issues, failed condition new_coverage 56.3 (limit 80)`
- 12-22 17:12 migrator -> verifier b04: `repair 1 done`
- 12-22 17:13 verifier -> migrator b04: `1 check failed: a new test checks nothing: server/entity/MediaRequest.test.ts adds a test without any assert or expect`
- 12-22 17:14 migrator -> verifier b04: `repair 2 done`
- 12-22 17:14 verifier -> lander b04: `checks passed, 1 test file run`
- 12-22 17:15 lander -> gate b04: `repair commit e798d9ef`
- 12-22 17:17 gate -> migrator b04: `0 SonarQube issues, failed condition new_coverage 61.5 (limit 80)`
- 12-22 17:19 migrator -> verifier b04: `repair 3 done`
- 12-22 17:19 verifier -> gate b04: `repair rejected, 1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\lcw-night\work\seerr\server\entity\MediaRequest.test.ts 214:13...`
- 12-22 17:20 gate -> herald b04: `taken out again: quality gate failed: new_coverage 61.5 (limit 80)`
- 12-22 17:20 migrator -> verifier b05: `1 file changed`
- 12-22 17:20 verifier -> migrator b05: `2 checks failed: diff guard: // eslint-disable-next-line no-console; still broken: server/i18n/extractMessages.ts:99 typescript:S2871: Provide a compare functio...`
- 12-22 17:20 migrator -> verifier b05: `repair 1 done`
- 12-22 17:21 verifier -> lander b05: `checks passed, no related tests`
- 12-22 17:21 lander -> gate b05: `commit fe16be26`
- 12-22 17:23 gate -> migrator b05: `0 SonarQube issues, failed condition new_coverage 58.6 (limit 80)`
- 12-22 17:25 migrator -> verifier b05: `repair 1 done`
- 12-22 17:26 verifier -> lander b05: `checks passed, 1 test file run`
- 12-22 17:26 lander -> gate b05: `repair commit ab5e50b0`
- 12-22 17:28 gate -> migrator b05: `0 SonarQube issues, failed condition new_coverage 78.0 (limit 80)`
- 12-22 17:31 migrator -> verifier b05: `repair 2 done`
- 12-22 17:31 verifier -> lander b05: `checks passed, 1 test file run`
- 12-22 17:32 lander -> gate b05: `repair commit 7c2af245`
- 12-22 17:34 gate -> herald b05: `landed, but SonarQube says: quality gate passed, 1 issues`
- 12-22 17:36 migrator -> verifier b06: `1 file changed`
- 12-22 17:37 verifier -> migrator b06: `4 checks failed: tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/job/schedule.ts(252,48): ...`
- 12-22 17:39 migrator -> verifier b06: `repair 1 done`
- 12-22 17:39 verifier -> migrator b06: `1 check failed: tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/job/schedule.ts(252,48): e...`
- 12-22 17:40 migrator -> verifier b06: `repair 2 done`
- 12-22 17:40 verifier -> lander b06: `refused after 2 repairs, 1 check failed: tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/j...`
- 12-22 17:40 lander -> herald b06: `refused, nothing committed: tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | server/job/schedule.t...`
- 12-22 17:42 migrator -> verifier b07: `1 file changed`
- 12-22 17:46 verifier -> lander b07: `checks passed, 19 test files run`
- 12-22 17:47 lander -> gate b07: `commit 0387fe65`
- 12-22 17:50 gate -> migrator b07: `0 SonarQube issues, failed condition new_coverage 70.4 (limit 80)`
- 12-22 17:50 migrator -> verifier b07: `repair 1 done`
- 12-22 17:51 verifier -> migrator b07: `4 checks failed: diff guard: ] as any;; diff guard: ] as any;; diff guard: ] as any;; diff guard: ] as any;`
- 12-22 17:52 migrator -> verifier b07: `repair 2 done`
- 12-22 17:52 verifier -> gate b07: `repair rejected, 1 check failed: tsc: 4 errors: server/lib/downloadtracker.test.ts(24,9): error TS2353: Object literal may only specify known properties, and 'a...`
- 12-22 17:53 gate -> herald b07: `taken out again: quality gate failed: new_coverage 70.4 (limit 80)`
- 12-22 17:55 migrator -> verifier b08: `1 file changed`
- 12-22 17:55 verifier -> migrator b08: `2 checks failed: diff guard: return function (mail: any, callback: (err?: Error | null, res?: unknown) => void): void {; still broken: server/lib/email/openpgpE...`
- 12-22 17:55 migrator -> verifier b08: `repair 1 done`
- 12-22 18:00 verifier -> lander b08: `checks passed, 19 test files run`
- 12-22 18:00 lander -> gate b08: `commit 3028f2e5`
- 12-22 18:03 gate -> herald b08: `SonarQube gate passed, 0 issues`
- 12-22 18:04 migrator -> verifier b09: `1 file changed`
- 12-22 18:05 verifier -> migrator b09: `1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-22 18:05 migrator -> verifier b09: `repair 1 done`
- 12-22 18:06 verifier -> migrator b09: `1 check failed: still broken: server/lib/imageproxy.ts:76 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-22 18:07 migrator -> verifier b09: `repair 2 done`
- 12-22 18:07 verifier -> lander b09: `refused after 2 repairs, 1 check failed: still broken: server/lib/imageproxy.ts:76 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-22 18:07 lander -> herald b09: `refused, nothing committed: still broken: server/lib/imageproxy.ts:76 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-22 18:10 migrator -> verifier b10: `2 files changed`
- 12-22 18:10 verifier -> migrator b10: `1 check failed: tsc: 5 errors: server/lib/notifications/index.test.ts(5,1): error TS2582: Cannot find name 'describe'. Do you need to install type definitions f...`
- 12-22 18:11 migrator -> verifier b10: `repair 1 done`
- 12-22 18:16 verifier -> lander b10: `checks passed, 20 test files run`
- 12-22 18:18 lander -> gate b10: `commit 5e4e2749`
- 12-22 18:23 gate -> herald b10: `SonarQube gate passed, 0 issues`
- 12-22 18:28 migrator -> verifier b11: `0 files changed`
- 12-22 18:33 verifier -> lander b11: `checks passed, 8 test files run`
- 12-22 18:34 lander -> gate b11: `commit 99bf24ae`
- 12-22 18:37 gate -> herald b11: `SonarQube gate passed, 0 issues`
- 12-22 18:39 migrator -> verifier b12: `1 file changed`
- 12-22 18:43 verifier -> lander b12: `checks passed, 9 test files run`
- 12-22 18:44 lander -> gate b12: `commit e4c90dfd`
- 12-22 18:49 gate -> migrator b12: `0 SonarQube issues, failed condition new_coverage 77.0 (limit 80)`
- 12-22 18:52 migrator -> verifier b12: `repair 1 done`
- 12-22 18:54 verifier -> migrator b12: `3 checks failed: edited a file outside the batch: server/lib/scanners/plex/plex.test.ts; tsc: 1 errors: server/lib/scanners/plex/plex.test.ts(787,44): error TS2...`
- 12-22 18:54 migrator -> verifier b12: `repair 2 done`
- 12-22 18:55 verifier -> gate b12: `repair rejected, 1 check failed: edited a file outside the batch: server/lib/scanners/plex/plex.test.ts`
- 12-22 18:56 gate -> herald b12: `taken out again: quality gate failed: new_coverage 77.0 (limit 80)`
- 12-22 18:58 migrator -> verifier b13: `1 file changed`
- 12-22 18:58 verifier -> lander b13: `checks passed, no related tests`
- 12-22 18:59 lander -> gate b13: `commit 795d5063`
- 12-22 19:01 gate -> migrator b13: `0 SonarQube issues, failed condition new_coverage 77.8 (limit 80)`
- 12-22 19:04 migrator -> verifier b13: `repair 1 done`
- 12-22 19:07 verifier -> lander b13: `checks passed, 1 test file run`
- 12-22 19:08 lander -> gate b13: `repair commit cb38c810`
- 12-22 19:11 gate -> herald b13: `SonarQube gate passed, 0 issues`
- 12-22 19:14 migrator -> verifier b14: `1 file changed`
- 12-22 19:17 verifier -> lander b14: `checks passed, no related tests`
- 12-22 19:18 lander -> gate b14: `commit 0b29225f`
- 12-22 19:23 gate -> herald b14: `SonarQube gate passed, 0 issues`
- 12-22 19:28 migrator -> verifier b15: `0 files changed`
- 12-22 19:29 verifier -> migrator b15: `1 check failed: tsc: 2 errors: server/subscriber/IssueSubscriber.ts(135,20): error TS18048: 'event.entity' is possibly 'undefined'. | server/subscriber/IssueSub...`
- 12-22 19:29 migrator -> verifier b15: `repair 1 done`
- 12-22 19:35 verifier -> lander b15: `checks passed, 21 test files run`
- 12-22 19:36 lander -> gate b15: `commit 5f0c914c`
- 12-22 19:41 gate -> migrator b15: `0 SonarQube issues, failed condition new_coverage 68.8 (limit 80)`
- 12-22 19:43 migrator -> verifier b15: `repair 1 done`
- 12-22 19:46 verifier -> migrator b15: `9 checks failed: diff guard: const spy = jest.spyOn(subscriber as any, 'sendIssueNotification');; diff guard: const entity = { id: 1, status: 1 } as any; // 1 =...`
- 12-22 19:47 migrator -> verifier b15: `repair 2 done`
- 12-22 19:48 verifier -> gate b15: `repair rejected, 4 checks failed: diff guard: let IssueSubscriberClass: any;; diff guard: let subscriber: any;; tsc: 30 errors: server/subscriber/IssueSubscribe...`
- 12-22 19:50 gate -> herald b15: `taken out again: quality gate failed: new_coverage 68.8 (limit 80)`
- 12-22 19:56 migrator -> verifier b16: `0 files changed`
- 12-22 20:09 verifier -> lander b16: `checks passed, 21 test files run`
- 12-22 20:13 lander -> gate b16: `commit a5d10a85`
- 12-22 20:39 gate -> herald b16: `SonarQube gate passed, 0 issues`
- 12-22 20:48 herald -> human: `NOT READY: 9 of 16 batches landed, 7 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
