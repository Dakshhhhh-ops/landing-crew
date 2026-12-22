# NOTHING LANDED: Tirion did not exit normally (1 of 1 batch); 1 batch refused

Landing Crew morning report for `shift6-compile-errors`, package `typeorm`. 0 of 1 batch landed. Base [`767c6ff8`](<https://github.com/Dakshhhhh-ops/seerr/commit/767c6ff8>), head [`767c6ff8`](<https://github.com/Dakshhhhh-ops/seerr/commit/767c6ff88c4d0723f53f297cbfee77d127e28a81>).
Time worked: **24 min 28 s**

The night ran without a stop.

![Morning comic](morning-comic.svg)

## Proven
Nothing.

## Not proven
- 1 batch refused

## Your decision
- [ ] b01: try again, or migrate by hand?

## Not checked
Every route the changed files reach is checked by a behaviour scenario.

## Landed
None.

## Not landed
- **Refused** b01 (11 TypeScript errors): Tirion did not exit normally, no error text recorded; `lint failed (exit 1): 'eslint' is not recognized as an internal or external command, operable program or batch file.`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/datasource.ts`, `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/lib/settings/migrations/0002_migrate_apitokens.ts`, `server/routes/discover.ts`, `server/routes/movie.ts`, `server/routes/settings/index.ts`, `server/routes/tv.ts`, `server/routes/user/index.ts`, `server/utils/nestedTransaction.ts`; Tirion session `sess_f4a2c3736b460747`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned TypeScript errors | 11 | 11 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |
| SonarQube open issues | main: 430 | main: 430 |
| SonarQube bugs | main: 392 | main: 392 |
| SonarQube vulnerabilities | main: 2 | main: 2 |
| SonarQube code smells | main: 36 | main: 36 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6 |

## The night
- Start: 2026-12-22 15:12 UTC. Last event: 2026-12-22 15:37 UTC.
- Unattended work: **24 min 28 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 2.
- Batches tried: 1. Extra attempts: 3. Model switches: 3.
- Tirion tokens: 702,649, all attempts.
- b01: `gemini-3.6-flash` (`quota`), then `gemini-3.8-flash` (`connection`), then `gemini-3-flash-preview` (`ok`), then `gemini-3.8-flash` (`connection`)

## Handoffs
6 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-22 15:12 scout -> migrator b01: `11 TypeScript errors in 10 files`
- 12-22 15:34 migrator -> verifier b01: `10 files changed`
- 12-22 15:34 verifier -> migrator b01: `1 check failed: lint failed (exit 1): 'eslint' is not recognized as an internal or external command, operable program or batch file.`
- 12-22 15:37 migrator -> lander b01: `refused: no model could take the repair of: lint failed (exit 1): 'eslint' is not recognized as an internal or external command, operable program or batch file.`
- 12-22 15:37 lander -> herald b01: `refused, nothing committed: lint failed (exit 1): 'eslint' is not recognized as an internal or external command, operable program or batch file.`
- 12-22 15:37 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
