# NOT READY: 5 batches refused

Landing Crew morning report for `sonar-judge2`, package `typeorm`. 1 of 6 batches landed. Base [`62f45d2`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2>), head [`2d2125b5`](<https://github.com/Dakshhhhh-ops/seerr/commit/2d2125b5074c4e685e59e50e44e3e278a74643cc>).
Time worked: **1 h 7 min**

Omega resumed this night 2 times and skipped 17 finished steps. Repeated work: 0 finished Tirion calls run again, 1 batch committed twice. 1 Tirion call cut off by a stop resumed in its own session; 0 handoffs taken up again.

![Morning comic](morning-comic.svg)

## Proven
- 1 batch landed with 0 TypeScript errors on record
- 1 batch landed with their related tests passing
- 1 batch passed the SonarQube gate
- The full test suite passed on the final commit

## Not proven
- 5 batches refused
- 1 batch landed without a behaviour comparison: b01

## Your decision
- [ ] b02, b03, b04, b05, b06: try again, or migrate by hand?
- [ ] b01: landed without an old/new behaviour comparison. Is that enough for these files?

## Landed
- **b01** [`36bcf6af`](<https://github.com/Dakshhhhh-ops/seerr/commit/36bcf6af99e3d2a95c990de04e3a9cbba8b8a9f4>): 4 SonarQube bugs in `server/lib/downloadtracker.ts`. Tirion session `sess_f29bcac50f8188b4`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (19 files), SonarQube: passed, behaviour: not measured

## Not landed
- **Refused** b02 (1 SonarQube bug): `SonarQube quality gate failed: new_coverage 30.0 (limit 80)`.
- **Refused** b03 (2 SonarQube bugs): `still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`.
- **Refused** b04 (1 SonarQube bug): `SonarQube quality gate failed: new_coverage 4.5 (limit 80)`.
- **Refused** b05 (1 SonarQube bug): `SonarQube quality gate failed: new_coverage 37.5 (limit 80)`.
- **Refused** b06 (1 SonarQube bug): Tirion failed with exit 1, no error text recorded; `SonarQube quality gate failed: new_coverage 4.8 (limit 80)`.

<details><summary>Files and Tirion sessions</summary>

- b02: `server/lib/email/openpgpEncrypt.ts`; Tirion session `sess_f580418e10ea6c64`
- b03: `server/lib/imageproxy.ts`; Tirion session `sess_372c2d3200dd84ce`
- b04: `server/lib/notifications/index.ts`; Tirion session `sess_2932761181acd912`
- b05: `server/lib/refreshToken.ts`; Tirion session `sess_926a2891c4aa277e`
- b06: `server/lib/scanners/plex/index.ts`; Tirion session `sess_d0f7860f5cb37aa4`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed; coverage and duplication ignored by SonarQube (under 20 new lines)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=7>)
- b02: **failed**, issues: 0, rounds: 1, `quality gate failed: new_coverage 30.0 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=7>)
- b04: **failed**, issues: 0, rounds: 1, `quality gate failed: new_coverage 4.5 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=7>)
- b05: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 37.5 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=7>)
- b06: **failed**, issues: 0, rounds: 1, `quality gate failed: new_coverage 4.8 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=7>)

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 10 | 6 |
| TypeScript errors | not measured | 0 (at b01, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #7: 0 |
| SonarQube bugs | main: 392 | main: 392; PR #7: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #7: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #7: 0 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #7: 55.5 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #7: 11.6 |

## The night
- Start: 2026-12-21 14:27 UTC. Last event: 2026-12-21 15:44 UTC.
- Unattended work: **1 h 7 min** active. Not counted: 9 min 39 s in 2 gaps.
- Resumes: 2 (2 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 0.
- Batches tried: 6. Extra attempts: 10. Model switches: 0.
- Tirion tokens: 2,254,382, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)
- b02: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b03: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b04: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

<details><summary>2 more model histories</summary>

- b05: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b06: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`)

</details>

## Handoffs
55 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 14:27 scout -> migrator b01: `4 SonarQube bugs in 1 file`
- 12-21 14:27 scout -> migrator b02: `1 SonarQube bug in 1 file`
- 12-21 14:27 scout -> migrator b03: `2 SonarQube bugs in 1 file`
- 12-21 14:27 scout -> migrator b04: `1 SonarQube bug in 1 file`
- 12-21 14:27 scout -> migrator b05: `1 SonarQube bug in 1 file`
- 12-21 14:27 scout -> migrator b06: `1 SonarQube bug in 1 file`
- 12-21 14:29 migrator -> verifier b01: `0 files changed`
- 12-21 14:30 verifier -> migrator b01: `2 checks failed: still broken: server/lib/downloadtracker.ts:63 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then ...`
- 12-21 14:31 migrator -> verifier b01: `repair 1 done`
- 12-21 14:35 verifier -> lander b01: `checks passed, 19 test files run`
- 12-21 14:35 lander -> gate b01: `commit 36bcf6af`
- 12-21 14:38 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-21 14:40 migrator -> verifier b02: `1 file changed`
- 12-21 14:52 verifier -> lander b02: `checks passed, 19 test files run`
- 12-21 14:52 lander -> gate b02: `commit 412a728f`
- 12-21 14:56 gate -> migrator b02: `0 SonarQube issues, failed condition new_coverage 30.0 (limit 80)`
- 12-21 15:01 migrator -> verifier b02: `repair 1 done`
- 12-21 15:09 verifier -> gate b02: `repair rejected, 2 checks failed: Tirion changed nothing; tsc: 8 errors: server/lib/email/openpgpEncrypt.test.ts(5,8): error TS1192: Module '"C:/Users/daksh/One...`
- 12-21 15:09 gate -> herald b02: `taken out again: quality gate failed: new_coverage 30.0 (limit 80)`
- 12-21 15:13 migrator -> verifier b03: `0 files changed`

<details><summary>35 more handoffs</summary>

- 12-21 15:13 verifier -> migrator b03: `1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-21 15:14 migrator -> verifier b03: `repair 1 done`
- 12-21 15:14 verifier -> migrator b03: `1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-21 15:15 migrator -> verifier b03: `repair 2 done`
- 12-21 15:16 verifier -> lander b03: `refused after 2 repairs, 1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-21 15:16 lander -> herald b03: `refused, nothing committed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-21 15:17 migrator -> verifier b04: `0 files changed`
- 12-21 15:20 verifier -> lander b04: `checks passed, 19 test files run`
- 12-21 15:20 lander -> gate b04: `commit cffeb3ec`
- 12-21 15:22 gate -> migrator b04: `0 SonarQube issues, failed condition new_coverage 4.5 (limit 80)`
- 12-21 15:22 migrator -> verifier b04: `repair 1 done`
- 12-21 15:22 verifier -> gate b04: `repair rejected, 2 checks failed: diff guard: const errorLogged: any[] = [];; diff guard: t.mock.method(logger, 'error', (msg: string, meta: any) => {`
- 12-21 15:22 gate -> herald b04: `taken out again: quality gate failed: new_coverage 4.5 (limit 80)`
- 12-21 15:23 migrator -> verifier b05: `0 files changed`
- 12-21 15:24 verifier -> migrator b05: `2 checks failed: tsc: 4 errors: server/lib/refreshToken.test.ts(6,1): error TS2582: Cannot find name 'describe'. Do you need to install type definitions for a t...`
- 12-21 15:24 migrator -> verifier b05: `repair 1 done`
- 12-21 15:26 verifier -> lander b05: `checks passed, 8 test files run`
- 12-21 15:26 lander -> gate b05: `commit af1bd284`
- 12-21 15:28 gate -> migrator b05: `0 SonarQube issues, failed condition new_coverage 4.5 (limit 80)`
- 12-21 15:29 migrator -> verifier b05: `repair 1 done`
- 12-21 15:29 verifier -> lander b05: `checks passed, 1 test file run`
- 12-21 15:29 lander -> gate b05: `repair commit 2e4204e4`
- 12-21 15:31 gate -> migrator b05: `0 SonarQube issues, failed condition new_coverage 4.5 (limit 80)`
- 12-21 15:31 migrator -> verifier b05: `repair 2 done`
- 12-21 15:32 verifier -> lander b05: `checks passed, 1 test file run`
- 12-21 15:32 lander -> gate b05: `repair commit 43a40eea`
- 12-21 15:34 gate -> herald b05: `taken out again: quality gate failed: new_coverage 37.5 (limit 80)`
- 12-21 15:36 migrator -> verifier b06: `0 files changed`
- 12-21 15:38 verifier -> lander b06: `checks passed, 9 test files run`
- 12-21 15:38 lander -> gate b06: `commit ba7a4efe`
- 12-21 15:40 gate -> migrator b06: `0 SonarQube issues, failed condition new_coverage 4.8 (limit 80)`
- 12-21 15:42 migrator -> verifier b06: `repair 1 done`
- 12-21 15:42 verifier -> gate b06: `repair rejected, 4 checks failed: removed lines from an existing test file: server/lib/scanners/plex/plex.test.ts; only add to it; edited a file outside the bat...`
- 12-21 15:42 gate -> herald b06: `taken out again: quality gate failed: new_coverage 4.8 (limit 80)`
- 12-21 15:44 herald -> human: `NOT READY: 1 of 6 batches landed, 5 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
