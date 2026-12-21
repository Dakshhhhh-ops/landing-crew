# NOTHING LANDED: Tirion failed with exit 1 (1 of 1 batch); 1 batch refused

Landing Crew morning report for `zod-compile-errors`, package `zod`. 0 of 1 batch landed. Base `c7a41ff`, head `c7a41ff5`.
Time worked: **10 min 11 s**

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
- **Refused** b01 (8 TypeScript errors): Tirion failed with exit 1, no error text recorded; `tsc: 1 errors: src/tools/asset.ts(337,13): error TS1005: ',' expected.`; `lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\lcw-zod\work\zod-target-v4\src\tools\asset.ts 337:12 error Parsing error: ',' expected ✖ 1 prob...`; `newly broken: src/tools/asset.ts:337 TS1005: ',' expected.`.

<details><summary>Files and Tirion sessions</summary>

- b01: `src/tools/asset.ts`, `src/tools/build.ts`, `src/tools/entity.ts`, `src/tools/processing.ts`, `src/tools/project.ts`, `src/tools/schema/asset.ts`, `src/tools/schema/entity.ts`; Tirion session `sess_81784cba27f82c33`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned TypeScript errors | 8 | 8 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |
| SonarQube open issues | main: not measured | main: not measured |
| SonarQube bugs | main: not measured | main: not measured |
| SonarQube vulnerabilities | main: not measured | main: not measured |
| SonarQube code smells | main: not measured | main: not measured |
| Coverage % (SonarQube) | main: not measured | main: not measured |
| Duplicated lines % (SonarQube) | main: not measured | main: not measured |

## The night
- Start: 2026-12-21 19:01 UTC. Last event: 2026-12-21 19:12 UTC.
- Unattended work: **10 min 11 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 2. Model switches: 0.
- Tirion tokens: 1,892,781, all attempts.
- b01: `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`incomplete`)

## Handoffs
9 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-21 19:01 scout -> migrator b01: `8 TypeScript errors in 7 files`
- 12-21 19:03 migrator -> verifier b01: `0 files changed`
- 12-21 19:04 verifier -> migrator b01: `9 checks failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 a...`
- 12-21 19:07 migrator -> verifier b01: `repair 1 done`
- 12-21 19:08 verifier -> migrator b01: `9 checks failed: tsc: 13 errors: src/tools/asset.ts(332,29): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/build.ts(252,52): error TS2345: Argume...`
- 12-21 19:11 migrator -> verifier b01: `repair 2 done`
- 12-21 19:12 verifier -> lander b01: `refused after 2 repairs, 3 checks failed: tsc: 1 errors: src/tools/asset.ts(337,13): error TS1005: ',' expected. ; lint failed (exit 1): C:\Users\daksh\OneDrive...`
- 12-21 19:12 lander -> herald b01: `refused, nothing committed: tsc: 1 errors: src/tools/asset.ts(337,13): error TS1005: ',' expected. ; lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\night...`
- 12-21 19:12 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
