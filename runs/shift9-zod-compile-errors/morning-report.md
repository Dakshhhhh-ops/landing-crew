# NOTHING LANDED: 1 batch refused

Landing Crew morning report for `shift9-zod-compile-errors`, package `zod`. 0 of 1 batch landed. Base `c7a41ff`, head `c7a41ff5`.
Time worked: **7 min 54 s**
Night budget: **560525** of 12000000 tokens used; 0 batches did not start because of it.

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
- **Refused** b01 (8 TypeScript errors): it added a banned shortcut: `const done = pipeline(Readable.fromWeb(response.body as any), createWriteStream(temp, { flags: 'wx' })).then(`; `tsc: 11 errors: src/tools/asset.ts(332,29): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/entity.ts(320,31): error TS2554: Expected 2-3 arguments...`; `lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\lcw-night\work\zod-target-v4\src\tools\build.ts 252:69 error Unexpected any. Specify a differen...`; `still broken: src/tools/asset.ts:332 TS2554: Expected 2-3 arguments, but got 1.`; `still broken: src/tools/entity.ts:320 TS2554: Expected 2-3 arguments, but got 1. Also on line 348.`; `still broken: src/tools/processing.ts:22 TS2554: Expected 2-3 arguments, but got 1.`; `still broken: src/tools/project.ts:94 TS2554: Expected 2-3 arguments, but got 1.`; `still broken: src/tools/schema/asset.ts:265 TS2554: Expected 2-3 arguments, but got 1. Also on line 305. Also on line 350.`; `still broken: src/tools/schema/entity.ts:217 TS2554: Expected 2-3 arguments, but got 1. Also on line 223. Also on line 247.`.

<details><summary>Files and Tirion sessions</summary>

- b01: `src/tools/asset.ts`, `src/tools/build.ts`, `src/tools/entity.ts`, `src/tools/processing.ts`, `src/tools/project.ts`, `src/tools/schema/asset.ts`, `src/tools/schema/entity.ts`; Tirion session `sess_9fcbab0630041777`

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
| SonarQube open issues | main: 430 | main: 430 |
| SonarQube bugs | main: 392 | main: 392 |
| SonarQube vulnerabilities | main: 2 | main: 2 |
| SonarQube code smells | main: 36 | main: 36 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6 |

## The night
- Start: 2026-12-23 09:57 UTC. Last event: 2026-12-23 10:05 UTC.
- Unattended work: **7 min 54 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 2. Model switches: 0.
- Lessons from earlier nights: 0 used, 1 new.
- Model health: gemini-3.5-flash-lite 3 calls, 2 ok, 1 empty, 0 failed.
- Tirion tokens: 560,525, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

## Handoffs
9 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-23 09:57 scout -> migrator b01: `8 TypeScript errors in 7 files`
- 12-23 10:01 migrator -> verifier b01: `0 files changed`
- 12-23 10:02 verifier -> migrator b01: `9 checks failed: diff guard: const done = pipeline(Readable.fromWeb(response.body as any), createWriteStream(temp, { flags: 'wx' })).then(; tsc: 11 errors: src/...`
- 12-23 10:02 migrator -> verifier b01: `repair 1 done`
- 12-23 10:03 verifier -> migrator b01: `9 checks failed: diff guard: const done = pipeline(Readable.fromWeb(response.body as any), createWriteStream(temp, { flags: 'wx' })).then(; tsc: 11 errors: src/...`
- 12-23 10:04 migrator -> verifier b01: `repair 2 done`
- 12-23 10:05 verifier -> lander b01: `refused after 2 repairs, 9 checks failed: diff guard: const done = pipeline(Readable.fromWeb(response.body as any), createWriteStream(temp, { flags: 'wx' })).th...`
- 12-23 10:05 lander -> herald b01: `refused, nothing committed: diff guard: const done = pipeline(Readable.fromWeb(response.body as any), createWriteStream(temp, { flags: 'wx' })).then(; tsc: 11 e...`
- 12-23 10:05 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
