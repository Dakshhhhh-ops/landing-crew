# NOT READY: 4 of 9 batches did not finish; 3 batches refused

Landing Crew morning report for `night2`, package `typeorm`. 2 of 9 batches landed. Base `a60e1da6`, head not recorded.

## Needs your decision
- [ ] b03, b04, b05: try again, or migrate by hand?
- [ ] b06, b07, b08, b09: resume the night to finish?
- [ ] the full test suite was not run (`no result recorded`). Run it before merging.
- [ ] b01, b02: landed without an old/new behaviour comparison. Is that enough for these files?

## Landed
- **b01** `b7efd2a9`: 5 deprecated uses in `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/routes/movie.ts`, `server/routes/tv.ts`. Tirion session `sess_56cdbbd8f49284a8`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (19 files), SonarQube: passed, behaviour: not measured
- **b02** `56824519`: 6 deprecated uses in `server/routes/user/usersettings.ts`. Tirion session `sess_71d18673a1674207`.<br>TypeScript errors: 0, deprecated uses left: 0, tests: passed (2 files), SonarQube: passed, behaviour: not measured

## Not landed
- **Refused** b03, b05 (30 deprecated uses): `SonarQube quality gate failed: new_coverage 66.7 (limit 80)`.
- **Refused** b04 (5 deprecated uses): Tirion finished but changed nothing.
- **Unfinished** b06 (15 deprecated uses): the night stopped before verification.
- **Not started** b07, b08, b09 (11 deprecated uses): the night stopped before reaching it.

<details><summary>Files and Tirion sessions</summary>

- b03: `server/lib/availabilitySync.test.ts`; Tirion session `sess_d25c1847d841d3be`
- b04: `server/lib/availabilitySync.ts`, `server/lib/scanners/jellyfin/index.ts`, `server/lib/scanners/jellyfin/jellyfin.test.ts`; Tirion session `sess_ef1a8cf3055adbc4`
- b05: `server/lib/scanners/plex/plex.test.ts`; Tirion session `sess_c7b2306b5121bd33`
- b06: `server/lib/scanners/sonarr/sonarr.test.ts`; Tirion session `sess_86c86a4dcfb1aa47`
- b07: `server/lib/settings/migrations/0002_migrate_apitokens.ts`, `server/routes/discover.ts`, `server/routes/settings/index.ts`
- b08: `server/routes/user/index.ts`
- b09: `server/routes/user/usersettings.test.ts`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=1>)
- b02: passed, issues: 0, rounds: 0, `quality gate passed; coverage and duplication ignored by SonarQube (under 20 new lines)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=1>)
- b03: **failed**, issues: 0, rounds: 0, `quality gate failed: new_coverage 66.7 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=1>)
- b05: **failed**, issues: 0, rounds: 0, `quality gate failed: new_coverage 66.7 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=1>)

## Before and after
| | Before | After |
|---|---|---|
| Planned deprecated uses | 72 | 61 |
| TypeScript errors | not measured | 0 (at b02, the last commit) |
| Full test suite | not measured | not run (`no result recorded`) |

## The night
- Start: 2026-12-19 14:35 UTC. Last event: 2026-12-19 15:06 UTC (the log stops there, with no finish event).
- Unattended work: **29 min 56 s** active. Not counted: 0 min 35 s in 1 gap.
- Resumes: 1 (1 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 0.
- Batches tried: 6. Extra attempts: 3. Model switches: 0.
- Tirion tokens: 729,102, all attempts.
- b04: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work.
