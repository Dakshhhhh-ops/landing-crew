# NOT READY: 3 batches refused

Landing Crew morning report for `shift6-deprecations`, package `typeorm`. 6 of 9 batches landed. Base [`a60e1da6`](<https://github.com/Dakshhhhh-ops/seerr/commit/a60e1da6>), head [`03abd169`](<https://github.com/Dakshhhhh-ops/seerr/commit/03abd16924633583c6526e3d31e6ee7373c83dae>).
Time worked: **2 h 12 min**

Omega resumed this night 1 time and skipped 2 finished steps. Repeated work: 0 finished Tirion calls run again, 0 batches committed twice. 0 Tirion calls cut off by a stop resumed in their own session; 0 handoffs taken up again.

![Morning comic](morning-comic.svg)

## Proven
- 6 batches landed with 0 TypeScript errors on record
- 6 batches landed with their related tests passing
- 6 batches passed the SonarQube gate
- The full test suite passed on the final commit

## Not proven
- 3 batches refused
- 6 batches landed without a behaviour comparison: b02, b03, b04, b05, b06, b09
- b02: its new or changed tests also pass without the fix (weak test)
- b04: its new or changed tests also pass without the fix (weak test)
- b02: the commit is not exactly what was checked (a commit hook reformats files); differs in `server/routes/user/usersettings.test.ts`

## Your decision
- [ ] b01, b07, b08: try again, or migrate by hand?
- [ ] b02, b03, b04, b05, b06, b09: landed without an old/new behaviour comparison. Is that enough for these files?
- [ ] b02 changed `server/routes/user/usersettings.ts`; nobody checked `GET /api/v1/user/:id/settings/main` or 10 other routes it reaches after the upgrade. Try it once before merging.

## Not checked
Routes the changed files reach through imports that no behaviour scenario sends a request to, closest first.
- `GET /api/v1/user/:id/settings/main` `server/routes/user/usersettings.ts:31`, in `server/routes/user/usersettings.ts` (b02)
- `GET /api/v1/user/:id/settings/password` `server/routes/user/usersettings.ts:171`, in `server/routes/user/usersettings.ts` (b02)
- `POST /api/v1/user/:id/settings/password` `server/routes/user/usersettings.ts:194`, in `server/routes/user/usersettings.ts` (b02)
- `POST /api/v1/user/:id/settings/linked-accounts/plex` `server/routes/user/usersettings.ts:272`, in `server/routes/user/usersettings.ts` (b02)
- `DELETE /api/v1/user/:id/settings/linked-accounts/plex` `server/routes/user/usersettings.ts:319`, in `server/routes/user/usersettings.ts` (b02)
- `DELETE /api/v1/user/:id/settings/linked-accounts/jellyfin` `server/routes/user/usersettings.ts:474`, in `server/routes/user/usersettings.ts` (b02)
- `POST /api/v1/user/:id/settings/linked-accounts/jellyfin/quickconnect` `server/routes/user/usersettings.ts:537`, in `server/routes/user/usersettings.ts` (b02)
- `GET /api/v1/user/:id/settings/notifications` `server/routes/user/usersettings.ts:612`, in `server/routes/user/usersettings.ts` (b02)
- `POST /api/v1/user/:id/settings/notifications` `server/routes/user/usersettings.ts:656`, in `server/routes/user/usersettings.ts` (b02)
- `GET /api/v1/user/:id/settings/permissions` `server/routes/user/usersettings.ts:741`, in `server/routes/user/usersettings.ts` (b02)
- and 1 more

## Landed
- **b02** [`a1ee41d0`](<https://github.com/Dakshhhhh-ops/seerr/commit/a1ee41d0a34fad85af67d740e7c38b13dd6e5eb2>): 6 deprecated uses in `server/routes/user/usersettings.ts`. Tirion session `sess_c155d903ff64887e`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (2 files), regression test: passes without the fix (weak test), SonarQube: passed, behaviour: not measured
- **b03** [`ad8d2976`](<https://github.com/Dakshhhhh-ops/seerr/commit/ad8d2976cbd29462b968cd873e74c8ba727fb475>): 28 deprecated uses in `server/lib/availabilitySync.test.ts`. Tirion session `sess_a92ffe6570c37276`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured
- **b04** [`0f518cd6`](<https://github.com/Dakshhhhh-ops/seerr/commit/0f518cd62726b413e2b84694a72019e4f06de4ed>): 5 deprecated uses in `server/lib/availabilitySync.ts`, `server/lib/scanners/jellyfin/index.ts`, `server/lib/scanners/jellyfin/jellyfin.test.ts`. Tirion session `sess_36269a6ff701928e`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (12 files), regression test: passes without the fix (weak test), SonarQube: passed, behaviour: not measured
- **b05** [`6c6864dc`](<https://github.com/Dakshhhhh-ops/seerr/commit/6c6864dc8419c7c5ced72b90ffb3bd795134533d>): 2 deprecated uses in `server/lib/scanners/plex/plex.test.ts`. Tirion session `sess_670b37c6ff7d798d`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured
- **b06** [`57b7e0c8`](<https://github.com/Dakshhhhh-ops/seerr/commit/57b7e0c83da0ba129262657c9e76258f6fc5264b>): 15 deprecated uses in `server/lib/scanners/sonarr/sonarr.test.ts`. Tirion session `sess_3691416730dbbd3e`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured
- **b09** [`03abd169`](<https://github.com/Dakshhhhh-ops/seerr/commit/03abd16924633583c6526e3d31e6ee7373c83dae>): 3 deprecated uses in `server/routes/user/usersettings.test.ts`. Tirion session `sess_246386b6c9ec4a5e`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), regression test: not feasible: the batch changed only tests, SonarQube: passed, behaviour: not measured

## Not landed
- **Refused** b01 (5 deprecated uses): `tests failed (exit 0): server/api/jellyfin.test.ts, server/entity/MediaRequest.test.ts, server/lib/availabilitySync.test.ts, server/lib/scanners/baseScanner.tes...`.
- **Refused** b07 (5 deprecated uses): it added a banned shortcut: `// eslint-disable-next-line @typescript-eslint/no-unused-vars`.
- **Refused** b08 (3 deprecated uses): `no test runs these changed lines: server/routes/user/index.ts:801. Add tests that run them and check the result, in server/routes/user/index.test.ts (create it ...`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/routes/movie.ts`, `server/routes/tv.ts`; Tirion session `sess_be34cb92bc09e191`
- b07: `server/lib/settings/migrations/0002_migrate_apitokens.ts`, `server/routes/discover.ts`, `server/routes/settings/index.ts`; Tirion session `sess_2b967b657ad08f5b`
- b08: `server/routes/user/index.ts`; Tirion session `sess_7f5b25f0853dfaf8`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b02: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b03: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b04: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b05: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b06: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b09: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)

## Before and after
| | Before | After |
|---|---|---|
| Planned deprecated uses | 72 | 13 |
| TypeScript errors | not measured | 0 (at b09, the last commit) |
| Full test suite | not measured | passed |
| SonarQube open issues | main: 430 | main: 430; PR #10: 0 |
| SonarQube bugs | main: 392 | main: 392; PR #10: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #10: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #10: 0 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #10: 53.0 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #10: 11.6 |

## The night
- Start: 2026-12-22 12:44 UTC. Last event: 2026-12-22 15:11 UTC.
- Unattended work: **2 h 12 min** active. Not counted: 15 min 2 s in 1 gap.
- Resumes: 1 (1 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 0.
- Batches tried: 9. Extra attempts: 7. Model switches: 0.
- Tirion tokens: 3,333,661, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b02: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`)
- b07: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b08: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)

## Handoffs
57 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-22 12:44 scout -> migrator b01: `5 deprecated uses in 4 files`
- 12-22 12:44 scout -> migrator b02: `6 deprecated uses in 1 file`
- 12-22 12:44 scout -> migrator b03: `28 deprecated uses in 1 file`
- 12-22 12:44 scout -> migrator b04: `5 deprecated uses in 3 files`
- 12-22 12:44 scout -> migrator b05: `2 deprecated uses in 1 file`
- 12-22 12:44 scout -> migrator b06: `15 deprecated uses in 1 file`
- 12-22 12:44 scout -> migrator b07: `5 deprecated uses in 3 files`
- 12-22 12:44 scout -> migrator b08: `3 deprecated uses in 1 file`
- 12-22 12:44 scout -> migrator b09: `3 deprecated uses in 1 file`
- 12-22 12:55 migrator -> verifier b01: `4 files changed`
- 12-22 12:59 verifier -> migrator b01: `1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\lcw-night\work\seerr\server\entity\MediaRequest.ts 31:3 error 'RelationCount' i...`
- 12-22 13:00 migrator -> verifier b01: `repair 1 done`
- 12-22 13:36 verifier -> migrator b01: `1 check failed: tests failed (exit 0): server/api/jellyfin.test.ts, server/entity/MediaRequest.test.ts, server/lib/availabilitySync.test.ts, server/lib/scanners...`
- 12-22 13:36 migrator -> verifier b01: `repair 2 done`
- 12-22 13:59 verifier -> lander b01: `refused after 2 repairs, 1 check failed: tests failed (exit 0): server/api/jellyfin.test.ts, server/entity/MediaRequest.test.ts, server/lib/availabilitySync.tes...`
- 12-22 13:59 lander -> herald b01: `refused, nothing committed: tests failed (exit 0): server/api/jellyfin.test.ts, server/entity/MediaRequest.test.ts, server/lib/availabilitySync.test.ts, server/...`
- 12-22 14:00 migrator -> verifier b02: `1 file changed`
- 12-22 14:01 verifier -> migrator b02: `1 check failed: no test runs these changed lines: server/routes/user/usersettings.ts:180, server/routes/user/usersettings.ts:292, server/routes/user/usersetting...`
- 12-22 14:03 migrator -> verifier b02: `repair 1 done`
- 12-22 14:04 verifier -> lander b02: `checks passed, 2 test files run`

<details><summary>37 more handoffs</summary>

- 12-22 14:05 lander -> gate b02: `commit a1ee41d0`
- 12-22 14:08 gate -> herald b02: `SonarQube gate passed, 0 issues`
- 12-22 14:10 migrator -> verifier b03: `0 files changed`
- 12-22 14:11 verifier -> lander b03: `checks passed, 1 test file run`
- 12-22 14:11 lander -> gate b03: `commit ad8d2976`
- 12-22 14:13 gate -> herald b03: `SonarQube gate passed, 0 issues`
- 12-22 14:18 migrator -> verifier b04: `3 files changed`
- 12-22 14:21 verifier -> lander b04: `checks passed, 12 test files run`
- 12-22 14:21 lander -> gate b04: `commit 0f518cd6`
- 12-22 14:23 gate -> herald b04: `SonarQube gate passed, 0 issues`
- 12-22 14:23 migrator -> verifier b05: `1 file changed`
- 12-22 14:24 verifier -> lander b05: `checks passed, 1 test file run`
- 12-22 14:24 lander -> gate b05: `commit 6c6864dc`
- 12-22 14:26 gate -> herald b05: `SonarQube gate passed, 0 issues`
- 12-22 14:31 migrator -> verifier b06: `1 file changed`
- 12-22 14:33 verifier -> lander b06: `checks passed, 1 test file run`
- 12-22 14:34 lander -> gate b06: `commit 57b7e0c8`
- 12-22 14:37 gate -> herald b06: `SonarQube gate passed, 0 issues`
- 12-22 14:41 migrator -> verifier b07: `3 files changed`
- 12-22 14:45 verifier -> migrator b07: `1 check failed: no test runs these changed lines: server/routes/discover.ts:952, server/routes/discover.ts:953, server/routes/discover.ts:954, server/routes/dis...`
- 12-22 14:47 migrator -> verifier b07: `repair 1 done`
- 12-22 14:48 verifier -> migrator b07: `1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\lcw-night\work\seerr\server\lib\settings\migrations\0002_migrate_apitokens.ts 8...`
- 12-22 14:49 migrator -> verifier b07: `repair 2 done`
- 12-22 14:49 verifier -> lander b07: `refused after 2 repairs, 1 check failed: diff guard: // eslint-disable-next-line @typescript-eslint/no-unused-vars`
- 12-22 14:49 lander -> herald b07: `refused, nothing committed: diff guard: // eslint-disable-next-line @typescript-eslint/no-unused-vars`
- 12-22 14:50 migrator -> verifier b08: `1 file changed`
- 12-22 14:51 verifier -> migrator b08: `1 check failed: no test runs these changed lines: server/routes/user/index.ts:767, server/routes/user/index.ts:801. Add tests that run them and check the result...`
- 12-22 14:56 migrator -> verifier b08: `repair 1 done`
- 12-22 14:57 verifier -> migrator b08: `1 check failed: no test runs these changed lines: server/routes/user/index.ts:801. Add tests that run them and check the result, in server/routes/user/index.tes...`
- 12-22 14:59 migrator -> verifier b08: `repair 2 done`
- 12-22 15:00 verifier -> lander b08: `refused after 2 repairs, 1 check failed: no test runs these changed lines: server/routes/user/index.ts:801. Add tests that run them and check the result, in ser...`
- 12-22 15:00 lander -> herald b08: `refused, nothing committed: no test runs these changed lines: server/routes/user/index.ts:801. Add tests that run them and check the result, in server/routes/us...`
- 12-22 15:01 migrator -> verifier b09: `1 file changed`
- 12-22 15:04 verifier -> lander b09: `checks passed, 1 test file run`
- 12-22 15:05 lander -> gate b09: `commit 03abd169`
- 12-22 15:09 gate -> herald b09: `SonarQube gate passed, 0 issues`
- 12-22 15:12 herald -> human: `NOT READY: 6 of 9 batches landed, 3 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
