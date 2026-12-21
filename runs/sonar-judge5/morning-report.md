# NOTHING LANDED: 1 batch refused

Landing Crew morning report for `sonar-judge5`, package `typeorm`. 0 of 1 batch landed. Base [`62f45d2`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2>), head [`c36849eb`](<https://github.com/Dakshhhhh-ops/seerr/commit/c36849eb8ffcad2a678deeb591b49669497fa0ab>).
Time worked: **1 h 2 min**

Omega resumed this night 1 time and skipped 1 finished step. Repeated work: 0 finished Tirion calls run again, 0 batches committed twice. 3 Tirion calls cut off by a stop resumed in their own session; 0 handoffs taken up again.

![Morning comic](morning-comic.svg)

## Proven
Nothing.

## Not proven
- 1 batch refused

## Your decision
- [ ] b01: try again, or migrate by hand?

## Landed
None.

## Not landed
- **Refused** b01 (6 SonarQube bugs): `SonarQube quality gate failed: new_coverage 38.8 (limit 80)`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/entity/MediaRequest.ts`; Tirion session `sess_9b3b0e632e14fdff`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 38.8 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=9>)

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 6 | 6 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |
| SonarQube open issues | main: 430 | main: 430; PR #9: 0 |
| SonarQube bugs | main: 392 | main: 392; PR #9: 0 |
| SonarQube vulnerabilities | main: 2 | main: 2; PR #9: 0 |
| SonarQube code smells | main: 36 | main: 36; PR #9: 0 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0; PR #9: 55.6 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6; PR #9: 11.6 |

## The night
- Start: 2026-12-21 17:17 UTC. Last event: 2026-12-21 18:48 UTC.
- Unattended work: **1 h 2 min** active. Not counted: 29 min 4 s in 1 gap.
- Resumes: 1 (1 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 2.
- Batches tried: 1. Extra attempts: 5. Model switches: 2.
- Tirion tokens: 1,627,707, all attempts.
- b01: `openrouter:recursive/flint-v1.1:free` (`connection`), then `openrouter:z-ai/glm-5.3:free` (`rate-limited`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)

## Handoffs
14 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 17:17 scout -> migrator b01: `6 SonarQube bugs in 1 file`
- 12-21 18:10 migrator -> verifier b01: `1 file changed`
- 12-21 18:18 verifier -> lander b01: `checks passed, 19 test files run`
- 12-21 18:18 lander -> gate b01: `commit 30e5b78a`
- 12-21 18:22 gate -> migrator b01: `0 SonarQube issues, failed condition new_coverage 26.0 (limit 80)`
- 12-21 18:24 migrator -> verifier b01: `repair 1 done`
- 12-21 18:32 verifier -> lander b01: `checks passed, 19 test files run`
- 12-21 18:32 lander -> gate b01: `repair commit 26b35c13`
- 12-21 18:35 gate -> migrator b01: `0 SonarQube issues, failed condition new_coverage 37.3 (limit 80)`
- 12-21 18:38 migrator -> verifier b01: `repair 2 done`
- 12-21 18:45 verifier -> lander b01: `checks passed, 19 test files run`
- 12-21 18:45 lander -> gate b01: `repair commit e839a140`
- 12-21 18:48 gate -> herald b01: `taken out again: quality gate failed: new_coverage 38.8 (limit 80)`
- 12-21 18:48 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
