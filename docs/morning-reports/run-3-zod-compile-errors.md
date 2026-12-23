> Made again on 23 December 2026 from this night's records in [runs/shift9-zod-compile-errors](<../../runs/shift9-zod-compile-errors>), with newer report code. The original: [morning-report.md](<../../runs/shift9-zod-compile-errors/morning-report.md>).

# NOTHING LANDED: 1 batch refused

The crew tried 1 of 1 batch in 7 min 57 s of work. None landed. Why: once it used a shortcut the crew does not allow. The full test suite was not run. The cost was not measured.

Landing Crew morning report for `shift9-zod-compile-errors`, package `zod`. 0 of 1 batch landed. Base `c7a41ff`, head `c7a41ff5`.
Time worked: **7 min 57 s**
Night budget: **560525** of 12000000 tokens used; 0 batches did not start because of it.

The crew was not restarted during this night.

## Do this first

1. Run b01 again, or do it by hand: [Not landed](#not-landed). Spent so far: 3 Tirion calls.

![Morning comic](../../runs/shift9-zod-compile-errors/morning-comic.svg)

## The night, hour by hour (UTC)

| Hour | Landed | Taken out again | Refused | What else happened |
|---|---|---|---|---|
| 09:00 |  |  |  | night started at 09:57 |
| 10:00 |  |  | b01 | full tests not run at 10:05, night finished at 10:05 (`succeeded`) |

## Proven

Nothing.

## Not proven

- 1 batch refused

## Your decision

- [ ] b01: try again, or migrate by hand?

## Not checked
The impact map was not made again; see the original report.

## Landed
None.

## Not landed
- **Refused** b01 (8 TypeScript errors): it used a shortcut the crew does not allow; the code does not compile; the linter failed; a type error it was given is still there (6 times) (b01 11 TypeScript errors, TS2554 in `src/tools/asset.ts:332` and 5 more).

<details><summary>Reasons as recorded, files and Tirion sessions</summary>

- b01: `src/tools/asset.ts`, `src/tools/build.ts`, `src/tools/entity.ts`, `src/tools/processing.ts`, `src/tools/project.ts`, `src/tools/schema/asset.ts`, `src/tools/schema/entity.ts`; Tirion session `sess_9fcbab0630041777`<br>`diff guard: const done = pipeline(Readable.fromWeb(response.body as any), createWriteStream(temp, { flags: 'wx' })).then(`<br>`tsc: 11 errors: src/tools/asset.ts(332,29): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/entity.ts(320,31): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/entity.ts(348,31): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/processing.ts(22,15): error TS2554:...`<br>`lint failed (exit 1): C:\Users\daksh\OneDrive\Desktop\nightshift\lcw-night\work\zod-target-v4\src\tools\build.ts 252:69 error Unexpected any. Specify a different type @typescript-eslint/no-explicit-any ✖ 1 problem (1 error, 0 warnings) npm warn Unknown env config "use-node-version". This will stop w...`<br>`still broken: src/tools/asset.ts:332 TS2554: Expected 2-3 arguments, but got 1.`<br>`still broken: src/tools/entity.ts:320 TS2554: Expected 2-3 arguments, but got 1. Also on line 348.`<br>`still broken: src/tools/processing.ts:22 TS2554: Expected 2-3 arguments, but got 1.`<br>`still broken: src/tools/project.ts:94 TS2554: Expected 2-3 arguments, but got 1.`<br>`still broken: src/tools/schema/asset.ts:265 TS2554: Expected 2-3 arguments, but got 1. Also on line 305. Also on line 350.`<br>`still broken: src/tools/schema/entity.ts:217 TS2554: Expected 2-3 arguments, but got 1. Also on line 223. Also on line 247.`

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
- Start: 2026-12-23 09:57 UTC. Last event: 2026-12-23 10:05 UTC (finished, `succeeded`).
- Unattended work: **7 min 57 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 2. Model switches: 0.
- Lessons from earlier nights: 0 used, 1 new.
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
