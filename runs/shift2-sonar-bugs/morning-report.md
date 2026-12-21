# NOT READY: 1 batch refused; the SonarQube gate failed for b09

Landing Crew morning report for `shift2-sonar-bugs`, package `typeorm`. 15 of 16 batches landed. Base [`cfc93f2`](<https://github.com/Dakshhhhh-ops/seerr/commit/cfc93f2>), head [`2daf5d86`](<https://github.com/Dakshhhhh-ops/seerr/commit/2daf5d8658018eb158e5ef0bb89eda6cb081c9dd>).

## Needs your decision
- [ ] b09: fix the SonarQube issues or accept them?
- [ ] b15: try again, or migrate by hand?
- [ ] b05, b13, b14: landed without a test run (no related tests). Review these by hand.
- [ ] b01, b02, b03, b04, b05, b06, b07, b08 and 7 more: landed without an old/new behaviour comparison. Is that enough for these files?

## Landed
- **b01** [`24a9404e`](<https://github.com/Dakshhhhh-ops/seerr/commit/24a9404e0f0daab92f64c2ec4c1562b1b424ebba>): 1 SonarQube bug in `server/api/rating/rottentomatoes.ts`. Tirion session `sess_e2baf5e6bef007d4`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (2 files), SonarQube: passed, behaviour: not measured
- **b02** [`9d324dc3`](<https://github.com/Dakshhhhh-ops/seerr/commit/9d324dc367ee5a80a4d4da77f1a00edb65580f79>): 2 SonarQube bugs in `server/api/servarr/radarr.ts`. Tirion session `sess_bd61e7bd0974d545`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (21 files), SonarQube: passed, behaviour: not measured
- **b03** [`eecbf4f1`](<https://github.com/Dakshhhhh-ops/seerr/commit/eecbf4f1c68b277e56fd31b185eeb9ced95d99b3>): 1 SonarQube bug in `server/api/servarr/sonarr.ts`. Tirion session `sess_f4d331f61ce26f33`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (21 files), SonarQube: passed, behaviour: not measured
- **b04** [`62962f1d`](<https://github.com/Dakshhhhh-ops/seerr/commit/62962f1d46eee8a1680967c69d357f4a4a7e5c7f>): 6 SonarQube bugs in `server/entity/MediaRequest.ts`. Tirion session `sess_fc4435ff6637003a`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (20 files), SonarQube: passed, behaviour: not measured
- **b05** [`4302bb97`](<https://github.com/Dakshhhhh-ops/seerr/commit/4302bb97adb9605de7bd2d727601abbde5384cbe>): 3 SonarQube bugs in `server/i18n/extractMessages.ts`. Tirion session `sess_3c40bdde47bfce69`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: **not tested** (`no related tests`), SonarQube: passed, behaviour: not measured
- **b06** [`cb92ce06`](<https://github.com/Dakshhhhh-ops/seerr/commit/cb92ce06da53b3ea4e580619225214ae79178ae6>): 13 SonarQube bugs in `server/job/schedule.ts`. Tirion session `sess_dfb56a7a9c865462`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (10 files), SonarQube: passed, behaviour: not measured
- **b07** [`942e57cf`](<https://github.com/Dakshhhhh-ops/seerr/commit/942e57cf4cb729aa619850dfb11522717353fba7>): 4 SonarQube bugs in `server/lib/downloadtracker.ts`. Tirion session `sess_d59284d44e8cc509`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (22 files), SonarQube: passed, behaviour: not measured
- **b08** [`77e7b18e`](<https://github.com/Dakshhhhh-ops/seerr/commit/77e7b18e7a8ced0f0fba35a99738d870bb09761a>): 1 SonarQube bug in `server/lib/email/openpgpEncrypt.ts`. Tirion session `sess_514cf1dbefa2ed31`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (21 files), SonarQube: passed, behaviour: not measured
- **b09** [`5d00debd`](<https://github.com/Dakshhhhh-ops/seerr/commit/5d00debd49fa13ff2a4e702d25401f64570677bb>): 2 SonarQube bugs in `server/lib/imageproxy.ts`. Tirion session `sess_799359ca7f7adb01`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (12 files), SonarQube: **failed**, behaviour: not measured
- **b10** [`bb4d2b9a`](<https://github.com/Dakshhhhh-ops/seerr/commit/bb4d2b9a55bb70cc6fef5392c2727874959e58dc>): 1 SonarQube bug in `server/lib/notifications/index.ts`. Tirion session `sess_2dcc927f2516f1a3`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (22 files), SonarQube: passed, behaviour: not measured

<details><summary>5 more landed batches</summary>

- **b11** [`4c8952d7`](<https://github.com/Dakshhhhh-ops/seerr/commit/4c8952d76f9729e31cc9df07cf126a8c033b6d84>): 1 SonarQube bug in `server/lib/refreshToken.ts`. Tirion session `sess_4bd4efbd6c3cfd83`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (11 files), SonarQube: passed, behaviour: not measured
- **b12** [`5adf6507`](<https://github.com/Dakshhhhh-ops/seerr/commit/5adf6507c2b522725ce789d8a465dfbc3fe60521>): 1 SonarQube bug in `server/lib/scanners/plex/index.ts`. Tirion session `sess_edbd4ab3a24c866d`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (12 files), SonarQube: passed, behaviour: not measured
- **b13** [`f4d86002`](<https://github.com/Dakshhhhh-ops/seerr/commit/f4d86002e207f809a1aacdbf670ad08ec7e82ea7>): 2 SonarQube bugs in `server/routes/settings/index.ts`. Tirion session `sess_65cfb277d740d409`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: **not tested** (`no related tests`), SonarQube: passed, behaviour: not measured
- **b14** [`ec2f2d12`](<https://github.com/Dakshhhhh-ops/seerr/commit/ec2f2d123fc17eb2fa429ce8bcd120c4a2933a81>): 1 SonarQube bug in `server/scripts/prepareTestDb.ts`. Tirion session `sess_dcf444db1e01194e`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: **not tested** (`no related tests`), SonarQube: passed, behaviour: not measured
- **b16** [`2daf5d86`](<https://github.com/Dakshhhhh-ops/seerr/commit/2daf5d8658018eb158e5ef0bb89eda6cb081c9dd>): 5 SonarQube bugs in `server/subscriber/MediaRequestSubscriber.ts`. Tirion session `sess_4795dac2a0339a8f`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: passed (25 files), SonarQube: passed, behaviour: not measured

</details>

## Not landed
- **Refused** b15 (3 SonarQube bugs): `lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\landing-crew\work\seerr-up\server\subscriber\IssueSubscriber.test.ts 5:1 error All imports in t...`.

<details><summary>Files and Tirion sessions</summary>

- b15: `server/subscriber/IssueSubscriber.ts`; Tirion session `sess_95b8f2d5681c2304`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b02: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b03: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b04: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b05: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b06: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b07: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b08: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b09: **failed**, issues: 0, rounds: 0, `SonarQube check did not finish: scanner exited 1: k.internal.net.http.common.SSLFlowDelegate$Reader.errorCommon(Unknown Source) at java.net.http/jdk.internal.ne...`
- b10: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)

<details><summary>5 more gate results</summary>

- b11: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b12: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b13: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b14: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b16: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)

</details>

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 47 | 3 |
| TypeScript errors | not measured | 0 (at b16, the last commit) |
| Full test suite | not measured | passed |

## The night
- Start: 2026-12-20 15:32 UTC. Last event: 2026-12-21 01:05 UTC.
- Unattended work: **8 h 5 min** active. Not counted: 1 h 27 min in 8 gaps.
- Resumes: 7 (6 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 0.
- Batches tried: 16. Extra attempts: 18. Model switches: 0.
- Tirion tokens: 5,566,367, all attempts.
- b01: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b02: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b03: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b04: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`), then `gpt-6-luna` (`ok`)

<details><summary>9 more model histories</summary>

- b05: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b06: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`)
- b07: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`), then `gpt-6-luna` (`ok`)
- b09: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b10: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b11: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b12: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b15: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b16: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`)

</details>

## Handoffs
116 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-20 15:32 scout -> migrator b01: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b02: `2 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b03: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b04: `6 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b05: `3 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b06: `13 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b07: `4 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b08: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b09: `2 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b10: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b11: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b12: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b13: `2 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b14: `1 SonarQube bug in 1 file`
- 12-20 15:32 scout -> migrator b15: `3 SonarQube bugs in 1 file`
- 12-20 15:32 scout -> migrator b16: `5 SonarQube bugs in 1 file`
- 12-20 15:32 migrator -> verifier b01: `1 file changed`
- 12-20 15:34 verifier -> migrator b01: `1 check failed: no test runs these changed lines: server/api/rating/rottentomatoes.ts:69, server/api/rating/rottentomatoes.ts:70, server/api/rating/rottentomato...`
- 12-20 15:36 migrator -> verifier b01: `repair 1 done`
- 12-20 15:38 verifier -> lander b01: `checks passed, 2 test files run`

<details><summary>96 more handoffs</summary>

- 12-20 15:39 lander -> gate b01: `commit 24a9404e`
- 12-20 15:43 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-20 15:44 migrator -> verifier b02: `1 file changed`
- 12-20 16:03 verifier -> migrator b02: `1 check failed: no test runs these changed lines: server/api/servarr/radarr.ts:194, server/api/servarr/radarr.ts:195, server/api/servarr/radarr.ts:196, server/a...`
- 12-20 16:05 migrator -> verifier b02: `repair 1 done`
- 12-20 16:23 verifier -> lander b02: `checks passed, 21 test files run`
- 12-20 16:23 lander -> gate b02: `commit 9d324dc3`
- 12-20 16:27 gate -> herald b02: `SonarQube gate passed, 0 issues`
- 12-20 16:28 migrator -> verifier b03: `1 file changed`
- 12-20 16:46 verifier -> migrator b03: `1 check failed: no test runs these changed lines: server/api/servarr/sonarr.ts:267, server/api/servarr/sonarr.ts:268, server/api/servarr/sonarr.ts:269, server/a...`
- 12-20 16:48 migrator -> verifier b03: `repair 1 done`
- 12-20 17:07 verifier -> lander b03: `checks passed, 21 test files run`
- 12-20 17:08 lander -> gate b03: `commit eecbf4f1`
- 12-20 17:13 gate -> herald b03: `SonarQube gate passed, 0 issues`
- 12-20 17:14 migrator -> verifier b04: `1 file changed`
- 12-20 17:32 verifier -> migrator b04: `1 check failed: no test runs these changed lines: server/entity/MediaRequest.ts:648, server/entity/MediaRequest.ts:649, server/entity/MediaRequest.ts:650, serve...`
- 12-20 17:37 migrator -> verifier b04: `repair 1 done`
- 12-20 17:38 verifier -> migrator b04: `1 check failed: removed lines from an existing test file: server/entity/MediaRequest.test.ts; only add to it`
- 12-20 17:40 migrator -> verifier b04: `repair 2 done`
- 12-20 18:01 verifier -> lander b04: `checks passed, 20 test files run`
- 12-20 18:02 lander -> gate b04: `commit 62962f1d`
- 12-20 18:07 gate -> herald b04: `SonarQube gate passed, 0 issues`
- 12-20 18:08 migrator -> verifier b05: `1 file changed`
- 12-20 18:10 verifier -> migrator b05: `1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\landing-crew\work\seerr-up\server\i18n\extractMessages.ts 3:1 error import stat...`
- 12-20 18:11 migrator -> verifier b05: `repair 1 done`
- 12-20 18:11 verifier -> lander b05: `checks passed, no related tests`
- 12-20 18:12 lander -> gate b05: `commit 4302bb97`
- 12-20 18:16 gate -> herald b05: `SonarQube gate passed, 0 issues`
- 12-20 18:17 migrator -> verifier b06: `1 file changed`
- 12-20 18:26 verifier -> migrator b06: `1 check failed: no test runs these changed lines: server/job/schedule.ts:55, server/job/schedule.ts:56, server/job/schedule.ts:57, server/job/schedule.ts:58, se...`
- 12-20 18:31 migrator -> verifier b06: `repair 1 done`
- 12-20 18:41 verifier -> lander b06: `checks passed, 10 test files run`
- 12-20 18:42 lander -> gate b06: `commit cb92ce06`
- 12-20 18:46 gate -> herald b06: `SonarQube gate passed, 0 issues`
- 12-20 18:47 migrator -> verifier b07: `1 file changed`
- 12-20 19:06 verifier -> migrator b07: `1 check failed: no test runs these changed lines: server/lib/downloadtracker.ts:63, server/lib/downloadtracker.ts:64, server/lib/downloadtracker.ts:65, server/l...`
- 12-20 19:09 migrator -> verifier b07: `repair 1 done`
- 12-20 19:09 verifier -> migrator b07: `1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\landing-crew\work\seerr-up\server\lib\downloadtracker.test.ts 12:21 error Array...`
- 12-20 19:10 migrator -> verifier b07: `repair 2 done`
- 12-20 19:32 verifier -> lander b07: `checks passed, 22 test files run`
- 12-20 19:33 lander -> gate b07: `commit 942e57cf`
- 12-20 19:38 gate -> herald b07: `SonarQube gate passed, 0 issues`
- 12-20 19:39 migrator -> verifier b08: `1 file changed`
- 12-20 20:02 verifier -> lander b08: `checks passed, 21 test files run`
- 12-20 20:02 lander -> gate b08: `commit 77e7b18e`
- 12-20 20:07 gate -> herald b08: `SonarQube gate passed, 0 issues`
- 12-20 20:09 migrator -> verifier b09: `1 file changed`
- 12-20 20:10 verifier -> migrator b09: `1 check failed: still broken: server/lib/imageproxy.ts:74 typescript:S1751: Invalid loop. Its body allows only one iteration.`
- 12-20 20:12 migrator -> verifier b09: `repair 1 done`
- 12-20 20:24 verifier -> migrator b09: `1 check failed: no test runs these changed lines: server/lib/imageproxy.ts:74, server/lib/imageproxy.ts:75, server/lib/imageproxy.ts:76, server/lib/imageproxy.t...`
- 12-20 20:27 migrator -> verifier b09: `repair 2 done`
- 12-20 20:43 verifier -> lander b09: `checks passed, 12 test files run`
- 12-20 20:44 lander -> gate b09: `commit 5d00debd`
- 12-20 21:03 gate -> herald b09: `landed, but SonarQube says: SonarQube check did not finish: scanner exited 1: k.internal.net.http.common.SSLFlowDelegate$Reader.errorCommon(Unknown Source) at j...`
- 12-20 21:07 migrator -> verifier b10: `1 file changed`
- 12-20 21:51 verifier -> migrator b10: `1 check failed: no test runs these changed lines: server/lib/notifications/index.ts:111, server/lib/notifications/index.ts:112, server/lib/notifications/index.t...`
- 12-20 21:56 migrator -> verifier b10: `repair 1 done`
- 12-20 22:26 verifier -> lander b10: `checks passed, 22 test files run`
- 12-20 22:27 lander -> gate b10: `commit bb4d2b9a`
- 12-20 22:33 gate -> herald b10: `SonarQube gate passed, 0 issues`
- 12-20 22:34 migrator -> verifier b11: `1 file changed`
- 12-20 22:47 verifier -> migrator b11: `1 check failed: no test runs these changed lines: server/lib/refreshToken.ts:31, server/lib/refreshToken.ts:32, server/lib/refreshToken.ts:33, server/lib/refres...`
- 12-20 22:50 migrator -> verifier b11: `repair 1 done`
- 12-20 22:57 verifier -> lander b11: `checks passed, 11 test files run`
- 12-20 22:59 lander -> gate b11: `commit 4c8952d7`
- 12-20 23:06 gate -> herald b11: `SonarQube gate passed, 0 issues`
- 12-20 23:08 migrator -> verifier b12: `1 file changed`
- 12-20 23:27 verifier -> migrator b12: `1 check failed: no test runs these changed lines: server/lib/scanners/plex/index.ts:311, server/lib/scanners/plex/index.ts:312, server/lib/scanners/plex/index.t...`
- 12-20 23:31 migrator -> verifier b12: `repair 1 done`
- 12-20 23:33 verifier -> migrator b12: `1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\landing-crew\work\seerr-up\server\lib\scanners\plex\index.test.ts 26:23 error A...`
- 12-20 23:35 migrator -> verifier b12: `repair 2 done`
- 12-20 23:42 verifier -> lander b12: `checks passed, 12 test files run`
- 12-20 23:43 lander -> gate b12: `commit 5adf6507`
- 12-20 23:48 gate -> herald b12: `SonarQube gate passed, 0 issues`
- 12-20 23:50 migrator -> verifier b13: `1 file changed`
- 12-20 23:53 verifier -> lander b13: `checks passed, no related tests`
- 12-20 23:54 lander -> gate b13: `commit f4d86002`
- 12-20 23:58 gate -> herald b13: `SonarQube gate passed, 0 issues`
- 12-20 23:59 migrator -> verifier b14: `1 file changed`
- 12-21 00:00 verifier -> lander b14: `checks passed, no related tests`
- 12-21 00:01 lander -> gate b14: `commit ec2f2d12`
- 12-21 00:05 gate -> herald b14: `SonarQube gate passed, 0 issues`
- 12-21 00:05 migrator -> verifier b15: `1 file changed`
- 12-21 00:06 verifier -> migrator b15: `1 check failed: tsc: 2 errors: server/subscriber/IssueSubscriber.ts(138,20): error TS18048: 'event.entity' is possibly 'undefined'. | server/subscriber/IssueSub...`
- 12-21 00:06 migrator -> verifier b15: `repair 1 done`
- 12-21 00:18 verifier -> migrator b15: `1 check failed: no test runs these changed lines: server/subscriber/IssueSubscriber.ts:114, server/subscriber/IssueSubscriber.ts:115, server/subscriber/IssueSub...`
- 12-21 00:20 migrator -> verifier b15: `repair 2 done`
- 12-21 00:21 verifier -> lander b15: `refused after 2 repairs, 1 check failed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\landing-crew\work\seerr-up\server\subscriber\IssueSubs...`
- 12-21 00:21 lander -> herald b15: `refused, nothing committed: lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\landing-crew\work\seerr-up\server\subscriber\IssueSubscriber.test.t...`
- 12-21 00:22 migrator -> verifier b16: `1 file changed`
- 12-21 00:33 verifier -> migrator b16: `1 check failed: no test runs these changed lines: server/subscriber/MediaRequestSubscriber.ts:264, server/subscriber/MediaRequestSubscriber.ts:265, server/subsc...`
- 12-21 00:37 migrator -> verifier b16: `repair 1 done`
- 12-21 00:50 verifier -> lander b16: `checks passed, 25 test files run`
- 12-21 00:52 lander -> gate b16: `commit 2daf5d86`
- 12-21 00:57 gate -> herald b16: `SonarQube gate passed, 0 issues`
- 12-21 01:05 herald -> human: `NOT READY: 15 of 16 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
