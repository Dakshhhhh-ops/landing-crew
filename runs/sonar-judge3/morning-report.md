# NOTHING LANDED: 1 batch refused

Landing Crew morning report for `sonar-judge3`, package `typeorm`. 0 of 1 batch landed. Base [`62f45d2`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2>), head [`62f45d2b`](<https://github.com/Dakshhhhh-ops/seerr/commit/62f45d2b1fd4b697697d2b0af81c4d9f548fad6d>).
Time worked: **16 min 27 s**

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
- **Refused** b01 (1 SonarQube bug): `edited a file outside the batch: src/hooks/useDiscover.ts`; `edited a file outside the batch: src/hooks/useScrollRestoration.ts`; `edited a file outside the batch: src/hooks/useSearchInput.ts`; `edited a file outside the batch: src/pages/_app.tsx`; `lint failed (exit 2): Oops! Something went wrong! :( ESLint: 9.39.3 No files matching the pattern "src/hooks/useScrollRestoration.ts" were found. Please check f...`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/lib/email/openpgpEncrypt.ts`; Tirion session `sess_06d400aa8ea8320e`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 1 | 1 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |
| SonarQube open issues | main: 430 | main: 430 |
| SonarQube bugs | main: 392 | main: 392 |
| SonarQube vulnerabilities | main: 2 | main: 2 |
| SonarQube code smells | main: 36 | main: 36 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6 |

## The night
- Start: 2026-12-21 16:06 UTC. Last event: 2026-12-21 16:27 UTC.
- Unattended work: **16 min 27 s** active. Not counted: 5 min 20 s in 5 gaps.
- Resumes: 1 (1 after a kill or crash, with no finish event before it). Failed Tirion calls retried: 9.
- Batches tried: 1. Extra attempts: 11. Model switches: 7.
- Tirion tokens: 557,529, all attempts.
- b01: `gemini-3.5-flash-lite` (`quota`), then `gemini-2.5-flash` (`quota`), then `gemini-3.8-flash` (`quota`), then `gemini-3.7-flash` (`quota`), then `gemini-3.1-flash-lite` (`connection`), then `gemini-3-flash-preview` (`quota`), then `gemini-3.6-flash` (`quota`), then `gemini-3.1-flash-lite` (`connection`), then `gemini-3.1-flash-lite` (`connection`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)

## Handoffs
13 handoffs in the Omega mailbox, 2 open. Migrator is Tirion; the other roles are code.

- 12-21 16:06 scout -> migrator b01: `1 SonarQube bug in 1 file`
- 12-21 16:08 migrator -> lander b01: `deferred: gemini-3.5-flash-lite: quota; gemini-2.5-flash: quota; gemini-3.8-flash: quota; gemini-3.7-flash: quota`
- 12-21 16:08 lander -> herald b01: `deferred, nothing committed: gemini-3.5-flash-lite: quota; gemini-2.5-flash: quota; gemini-3.8-flash: quota; gemini-3.7-flash: quota`
- 12-21 16:08 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 0 refused, 1 deferred; read morning-report.md` (open)
- 12-21 16:11 scout -> migrator b01: `try again: 1 SonarQube bug in 1 file`
- 12-21 16:24 migrator -> verifier b01: `0 files changed`
- 12-21 16:25 verifier -> migrator b01: `1 check failed: diff guard: } catch (e: any) {`
- 12-21 16:26 migrator -> verifier b01: `repair 1 done`
- 12-21 16:26 verifier -> migrator b01: `6 checks failed: edited a file outside the batch: src/hooks/useDiscover.ts; edited a file outside the batch: src/hooks/useScrollRestoration.ts; edited a file ou...`
- 12-21 16:27 migrator -> verifier b01: `repair 2 done`
- 12-21 16:27 verifier -> lander b01: `refused after 2 repairs, 5 checks failed: edited a file outside the batch: src/hooks/useDiscover.ts; edited a file outside the batch: src/hooks/useScrollRestora...`
- 12-21 16:27 lander -> herald b01: `refused, nothing committed: edited a file outside the batch: src/hooks/useDiscover.ts; edited a file outside the batch: src/hooks/useScrollRestoration.ts; edite...`
- 12-21 16:27 herald -> human: `NOTHING LANDED: 0 of 1 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
