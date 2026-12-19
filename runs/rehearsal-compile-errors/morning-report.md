# NOTHING LANDED: the model's daily quota ran out (1 of 1 batch); 1 batch deferred

Landing Crew morning report for `rehearsal-compile-errors`, package `typeorm`. 0 of 1 batch landed. Base [`dd1b473`](<https://github.com/Dakshhhhh-ops/seerr/commit/dd1b473>), head [`dd1b4733`](<https://github.com/Dakshhhhh-ops/seerr/commit/dd1b4733c3f62948a6088cec1b863d2730708d3a>).

## Needs your decision
- [ ] b01: let it retry at `2026-12-20T07:59:27.313Z`, or take it over?

## Landed
None.

## Not landed
- **Deferred** b01 (7 TypeScript errors): the model's daily quota ran out (`gemini-3.6-flash`, limit 20 requests); `gemini-3.6-flash: quota`; `gemini-3.5-flash: quota`; retry at `2026-12-20T07:59:27.313Z`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/datasource.ts`, `server/entity/MediaRequest.ts`, `server/entity/User.ts`, `server/routes/movie.ts`, `server/routes/tv.ts`, `server/routes/user/index.ts`, `server/utils/nestedTransaction.ts`; Tirion session `sess_6f94ba8701a239be`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned TypeScript errors | 7 | 7 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |

## The night
- Start: 2026-12-19 22:56 UTC. Last event: 2026-12-19 23:03 UTC.
- Unattended work: **6 min 58 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 2.
- Batches tried: 1. Extra attempts: 1. Model switches: 1.
- Tirion tokens: 297,353, all attempts.
- b01: `gemini-3.6-flash` (`quota`), then `gemini-3.5-flash` (`quota`)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work.
