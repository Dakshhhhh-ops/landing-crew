# NOTHING LANDED: 1 batch refused

Landing Crew morning report for `trial2-deprecations`, package `typeorm`. 0 of 1 batch landed. Base [`db9c0f3a`](<https://github.com/Dakshhhhh-ops/seerr/commit/db9c0f3a>), head [`2c38016b`](<https://github.com/Dakshhhhh-ops/seerr/commit/2c38016bc109fe0be7481a45e4c1f6533d480997>).

## Needs your decision
- [ ] b02: try again, or migrate by hand?

## Landed
None.

## Not landed
- **Refused** b02 (6 deprecated uses): `SonarQube quality gate failed: new_coverage 47.8 (limit 80)`.

<details><summary>Files and Tirion sessions</summary>

- b02: `server/routes/user/usersettings.ts`; Tirion session `sess_d89e5e24a036ded1`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b02: **failed**, issues: 4, rounds: 0, `quality gate failed: new_coverage 47.8 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=2>)

## Before and after
| | Before | After |
|---|---|---|
| Planned deprecated uses | 6 | 6 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |

## The night
- Start: 2026-12-19 16:12 UTC. Last event: 2026-12-19 16:40 UTC.
- Unattended work: **27 min 1 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 2. Model switches: 0.
- Tirion tokens: 417,121, all attempts.
- b02: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work.
