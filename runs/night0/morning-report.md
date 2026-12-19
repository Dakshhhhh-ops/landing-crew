# NOTHING LANDED: the model's daily quota ran out (5 of 9 batches); 4 of 9 batches did not finish

Landing Crew morning report for `night0`, package `typeorm`. 0 of 9 batches landed. Base `a60e1da6`, head not recorded.

## Needs your decision
- [ ] b02, b03, b04, b05, b06: wait for the model quota to reset, or use another model?
- [ ] b01: try again, or migrate by hand?
- [ ] b07, b08, b09: resume the night to finish?

## Landed
None.

## Not landed
- **Refused** b01 (5 deprecated uses): Tirion crashed with a stack overflow.
- **Refused** b02, b03, b04, b05 (41 deprecated uses): the model's daily quota ran out (`gemini-3.6-flash`, limit 20 requests).
- **Unfinished** b06 (15 deprecated uses): the night stopped before verification; the model's daily quota ran out (`gemini-3.6-flash`, limit 20 requests).
- **Not started** b07, b08, b09 (11 deprecated uses): the night stopped before reaching it.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/routes/movie.ts`, `server/routes/tv.ts`; Tirion session `sess_569532d918d4fee7`
- b02: `server/routes/user/usersettings.ts`; Tirion session `sess_61fa5533f84e5a60`
- b03: `server/lib/availabilitySync.test.ts`; Tirion session `sess_e363abdfb4daa617`
- b04: `server/lib/availabilitySync.ts`, `server/lib/scanners/jellyfin/index.ts`, `server/lib/scanners/jellyfin/jellyfin.test.ts`; Tirion session `sess_8344bd57761fa19a`
- b05: `server/lib/scanners/plex/plex.test.ts`; Tirion session `sess_fa1ec55f6545f4ac`
- b06: `server/lib/scanners/sonarr/sonarr.test.ts`; Tirion session `sess_619f305362f311cb`
- b07: `server/lib/settings/migrations/0002_migrate_apitokens.ts`, `server/routes/discover.ts`, `server/routes/settings/index.ts`
- b08: `server/routes/user/index.ts`
- b09: `server/routes/user/usersettings.test.ts`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned deprecated uses | 72 | 72 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`no result recorded`) |

## The night
- Start: 2026-12-17 01:51 UTC. Last event: 2026-12-17 01:56 UTC (the log stops there, with no finish event).
- Unattended work: **4 min 47 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 6. Extra attempts: 0. Model switches: not measured.
- Tirion tokens: 14,409 (recorded for 1 of 6 batches tried), all attempts.

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work.
