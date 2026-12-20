# READY FOR REVIEW: all 9 batches landed, verified and passed the SonarQube gate

Landing Crew morning report for `shift2-deprecations`, package `typeorm`. 9 of 9 batches landed. Base [`a60e1da6`](<https://github.com/Dakshhhhh-ops/seerr/commit/a60e1da6>), head [`f37a6874`](<https://github.com/Dakshhhhh-ops/seerr/commit/f37a6874a880f6faeee43590b0ec31e8b4d2e7da>).

## Needs your decision
- [ ] b01, b02, b03, b04, b05, b06, b07, b08 and 1 more: landed without an old/new behaviour comparison. Is that enough for these files?

## Landed
- **b01** [`9c4bae98`](<https://github.com/Dakshhhhh-ops/seerr/commit/9c4bae98e261ddf5dfea3c94de10252b5d5106dc>): 5 deprecated uses in `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/routes/movie.ts`, `server/routes/tv.ts`. Tirion session `sess_fad9139780a9cac1`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (19 files), SonarQube: passed, behaviour: not measured
- **b02** [`e4f8b67a`](<https://github.com/Dakshhhhh-ops/seerr/commit/e4f8b67a8800abb3a77c67080886c233467fe984>): 6 deprecated uses in `server/routes/user/usersettings.ts`. Tirion session `sess_17401261c4b1decc`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (2 files), SonarQube: passed, behaviour: not measured
- **b03** [`10ce26df`](<https://github.com/Dakshhhhh-ops/seerr/commit/10ce26df2b1d4a57dbc6f707943e25411a96c03d>): 28 deprecated uses in `server/lib/availabilitySync.test.ts`. Tirion session `sess_c68cef62549818e3`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), SonarQube: passed, behaviour: not measured
- **b04** [`3028f05d`](<https://github.com/Dakshhhhh-ops/seerr/commit/3028f05d2f775cd4d7bbb4040b48c610a7ef47e7>): 5 deprecated uses in `server/lib/availabilitySync.ts`, `server/lib/scanners/jellyfin/index.ts`, `server/lib/scanners/jellyfin/jellyfin.test.ts`. Tirion session `sess_14ae1f524bef4d25`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (12 files), SonarQube: passed, behaviour: not measured
- **b05** [`dd341b19`](<https://github.com/Dakshhhhh-ops/seerr/commit/dd341b196a78173bdde358e398fb03bd78432e00>): 2 deprecated uses in `server/lib/scanners/plex/plex.test.ts`. Tirion session `sess_d7f3350dd1d51953`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), SonarQube: passed, behaviour: not measured
- **b06** [`65a1e26c`](<https://github.com/Dakshhhhh-ops/seerr/commit/65a1e26c80f734ce52b788316cca7c2cfbdca41c>): 15 deprecated uses in `server/lib/scanners/sonarr/sonarr.test.ts`. Tirion session `sess_db6abc6281ff316b`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), SonarQube: passed, behaviour: not measured
- **b07** [`2b5a05d2`](<https://github.com/Dakshhhhh-ops/seerr/commit/2b5a05d26f1246b901a1b9f97b0200050d7716e4>): 5 deprecated uses in `server/lib/settings/migrations/0002_migrate_apitokens.ts`, `server/routes/discover.ts`, `server/routes/settings/index.ts`. Tirion session `sess_3d3989e4c02d0ae5`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (9 files), SonarQube: passed, behaviour: not measured
- **b08** [`0a08d277`](<https://github.com/Dakshhhhh-ops/seerr/commit/0a08d277801baadbf603bd2203eadb119ce8bd45>): 3 deprecated uses in `server/routes/user/index.ts`. Tirion session `sess_3b06ec1d475afd02`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (2 files), SonarQube: passed, behaviour: not measured
- **b09** [`f37a6874`](<https://github.com/Dakshhhhh-ops/seerr/commit/f37a6874a880f6faeee43590b0ec31e8b4d2e7da>): 3 deprecated uses in `server/routes/user/usersettings.test.ts`. Tirion session `sess_ab5bf6a0c91e412c`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (1 file), SonarQube: passed, behaviour: not measured

## Not landed
None.

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b02: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b03: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b04: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b05: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b06: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b07: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b08: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)
- b09: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=4>)

## Before and after
| | Before | After |
|---|---|---|
| Planned deprecated uses | 72 | 0 |
| TypeScript errors | not measured | 0 (at b09, the last commit) |
| Full test suite | not measured | passed |

## The night
- Start: 2026-12-19 18:01 UTC. Last event: 2026-12-20 14:01 UTC.
- Unattended work: **2 h 56 min** active. Not counted: 17 h 4 min in 4 gaps.
- Resumes: 4 (4 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 0.
- Batches tried: 9. Extra attempts: 5. Model switches: 0.
- Tirion tokens: 2,012,881, all attempts.
- b02: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`)
- b03: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b07: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b08: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`)

## Handoffs
40 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-20 11:25 scout -> migrator b03: `28 deprecated uses in 1 file`
- 12-20 11:25 scout -> migrator b04: `5 deprecated uses in 3 files`
- 12-20 11:25 scout -> migrator b05: `2 deprecated uses in 1 file`
- 12-20 11:25 scout -> migrator b06: `15 deprecated uses in 1 file`
- 12-20 11:25 scout -> migrator b07: `5 deprecated uses in 3 files`
- 12-20 11:25 scout -> migrator b08: `3 deprecated uses in 1 file`
- 12-20 11:25 scout -> migrator b09: `3 deprecated uses in 1 file`
- 12-20 11:25 migrator -> verifier b03: `1 file changed`
- 12-20 11:32 verifier -> lander b03: `checks passed, 1 test file run`
- 12-20 11:34 lander -> gate b03: `commit 10ce26df`
- 12-20 11:39 gate -> herald b03: `SonarQube gate passed, 0 issues`
- 12-20 11:40 migrator -> verifier b04: `3 files changed`
- 12-20 12:09 verifier -> lander b04: `checks passed, 12 test files run`
- 12-20 12:11 lander -> gate b04: `commit 3028f05d`
- 12-20 12:18 gate -> herald b04: `SonarQube gate passed, 0 issues`
- 12-20 12:20 migrator -> verifier b05: `1 file changed`
- 12-20 12:29 verifier -> lander b05: `checks passed, 1 test file run`
- 12-20 12:41 lander -> gate b05: `commit dd341b19`
- 12-20 12:47 gate -> herald b05: `SonarQube gate passed, 0 issues`
- 12-20 12:48 migrator -> verifier b06: `1 file changed`

<details><summary>20 more handoffs</summary>

- 12-20 12:51 verifier -> lander b06: `checks passed, 1 test file run`
- 12-20 12:51 lander -> gate b06: `commit 65a1e26c`
- 12-20 12:57 gate -> herald b06: `SonarQube gate passed, 0 issues`
- 12-20 12:57 migrator -> verifier b07: `3 files changed`
- 12-20 13:09 verifier -> migrator b07: `1 check failed: no test runs these changed lines: server/routes/discover.ts:952. Add tests that run them and check the result, in server/routes/discover.test.ts...`
- 12-20 13:12 migrator -> verifier b07: `repair 1 done`
- 12-20 13:22 verifier -> lander b07: `checks passed, 9 test files run`
- 12-20 13:23 lander -> gate b07: `commit 2b5a05d2`
- 12-20 13:27 gate -> herald b07: `SonarQube gate passed, 0 issues`
- 12-20 13:28 migrator -> verifier b08: `1 file changed`
- 12-20 13:31 verifier -> migrator b08: `1 check failed: no test runs these changed lines: server/routes/user/index.ts:767, server/routes/user/index.ts:768, server/routes/user/index.ts:769, server/rout...`
- 12-20 13:35 migrator -> verifier b08: `repair 1 done`
- 12-20 13:38 verifier -> lander b08: `checks passed, 2 test files run`
- 12-20 13:38 lander -> gate b08: `commit 0a08d277`
- 12-20 13:42 gate -> herald b08: `SonarQube gate passed, 0 issues`
- 12-20 13:43 migrator -> verifier b09: `1 file changed`
- 12-20 13:45 verifier -> lander b09: `checks passed, 1 test file run`
- 12-20 13:46 lander -> gate b09: `commit f37a6874`
- 12-20 13:50 gate -> herald b09: `SonarQube gate passed, 0 issues`
- 12-20 14:01 herald -> human: `READY FOR REVIEW: 9 of 9 batches landed, 0 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
