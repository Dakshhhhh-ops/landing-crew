# Recovery: what happened when the crew was stopped

Real stops, from the published logs. For how Omega does it, see [omega.md](omega.md). To try it without any key: `npm run plug-test`.

## A kill in the middle of a Tirion edit

`night2`, 19 December 2026. The whole process tree was force-killed 23 seconds after Tirion had started on batch 2. Times are UTC, from [the log](../runs/night2/log.jsonl):

| Time | Event | |
|---|---|---|
| 14:49:59 | `migrate.session` b02 | Tirion starts `sess_71d18673a1674207` |
| 14:50:22 | | killed |
| 14:50:34 | `night.resumed` | skips `scout` and all four steps of b01 |
| 14:50:34 | `migrate.started` b02 | reopens `sess_71d18673a1674207` |
| 14:50:47 | `migrate.done` b02 | |
| 14:54:46 | `gate.done` b02 | SonarQube passes the batch |

## Pull the plug yourself

`npm run plug-test` needs no key. It uses a stand-in for Tirion and kills the crew 16 times: before a claim, after a claim, around the answers, in the middle of a repair, and in the middle of a batch. It checks that no finished call, commit or handoff is repeated. Then it kills a shift and checks that the watchdog starts it again.

## Every resume in the published nights

| Night | Resumes | Log |
|---|---|---|
| night2 | 1 | [log](../runs/night2/log.jsonl) |
| shift2, deprecations | 4 | [log](../runs/shift2-deprecations/log.jsonl) |
| shift2, SonarQube bugs | 7 | [log](../runs/shift2-sonar-bugs/log.jsonl) |
| shift3, behaviour | 2 | [log](../runs/shift3-behaviour/log.jsonl) |
| sonar-judge2 | 2 | [log](../runs/sonar-judge2/log.jsonl) |

These are the `night.resumed` lines. In shift2 the 11 resumes skipped 360 finished steps, and no Tirion call or commit was repeated.

## What did not go well

- Most of these restarts were made by hand. In shift2 the watchdog died with the crew several times, and the cause of five silent stops is still unknown: [every stop](shift2-stops.md).
- All 11 resumes of shift2 are outside its [6 hours without a stop](three-runs.md#the-6-hour-run). The fourth one, at 12:40:17 UTC, is where those hours begin.
- `npm run plug-test` kills the crew at 16 chosen moments, but with a stand-in for Tirion.
