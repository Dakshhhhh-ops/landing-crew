# NOTHING LANDED: 1 batch refused

Landing Crew morning report for `sonar-judge`, package `typeorm`. 0 of 1 batch landed. Base [`62f45d2`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2>), head [`62f45d2b`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2b1fd4b697697d2b0af81c4d9f548fad6d>).
Time worked: **7 min 56 s**

The night ran without a stop.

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
- **Refused** b01 (13 SonarQube bugs): `still broken: server/job/schedule.ts:288 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handle...`; `still broken: server/job/schedule.ts:289 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handle...`; `still broken: server/job/schedule.ts:292 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handle...`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/job/schedule.ts`; Tirion session `sess_f8886f26ea3ae4d2`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 13 | 13 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |
| SonarQube open issues | main: 430 | main: 430 |
| SonarQube bugs | main: 392 | main: 392 |
| SonarQube vulnerabilities | main: 2 | main: 2 |
| SonarQube code smells | main: 36 | main: 36 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6 |

## The night
- Start: 2026-12-21 14:18 UTC. Last event: 2026-12-21 14:26 UTC.
- Unattended work: **7 min 56 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 2. Model switches: 0.
- Tirion tokens: 845,500, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

## Handoffs
9 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 14:18 scout -> migrator b01: `13 SonarQube bugs in 1 file`
- 12-21 14:21 migrator -> verifier b01: `0 files changed`
- 12-21 14:22 verifier -> migrator b01: `5 checks failed: diff guard: } catch (e: any) {; tsc: 2 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'. | ...`
- 12-21 14:23 migrator -> verifier b01: `repair 1 done`
- 12-21 14:23 verifier -> migrator b01: `1 check failed: tsc: 1 errors: server/job/schedule.ts(252,41): error TS2339: Property 'catch' does not exist on type 'void'.`
- 12-21 14:26 migrator -> verifier b01: `repair 2 done`
- 12-21 14:26 verifier -> lander b01: `refused after 2 repairs, 3 checks failed: still broken: server/job/schedule.ts:288 typescript:S9383: Promises must be awaited, end with a call to .catch, end wi...`
- 12-21 14:26 lander -> herald b01: `refused, nothing committed: still broken: server/job/schedule.ts:288 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to ....`
- 12-21 14:26 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
