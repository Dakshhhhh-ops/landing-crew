# SonarQube said no, then Tirion fixed it

Every case where SonarQube rejected real work, with how it ended. No fault was planted in any of them. The gate is SonarQube's own and was never changed.

## Rejections that ended in a pass

All of these happened on this repository, while building the crew. A person started each repair session. None happened inside a night.

### PR #1: Reliability D, Security B

| Step | Time (UTC, 21 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Reliability D and Security B, both must be A | 11:03:48 | [check on `b34df86`](https://github.com/Dakshhhhh-ops/landing-crew/runs/156725400774) |
| Tirion gets the findings: S2871 (sort without a compare function), S9383 (async call not awaited), S4036 (git found through `PATH`) | 11:06:57 | [session `sess_fb92406478a03775`](../runs/tirion-build/own-gate.json), prompt included |
| The fix, 3 files | 11:08 | [`9eb90da`](https://github.com/Dakshhhhh-ops/landing-crew/commit/9eb90da) |
| SonarQube passes the PR | 11:12:13 | [check on `1451031`](https://github.com/Dakshhhhh-ops/landing-crew/runs/156730309934) |

### PR #14: Security B

| Step | Time (UTC, 21 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Security B, must be A | 17:19:06 | [check on `abfaaaf`](https://github.com/Dakshhhhh-ops/landing-crew/runs/156966239273) |
| Tirion gets the finding: S4036, a test helper started git through `PATH` | | [session `sess_0ebb9198e59a9e8a`](../runs/tirion-build/cheats-s4036.json), prompt included |
| The fix: undo the edit without starting git | 17:24 | [`3b19897`](https://github.com/Dakshhhhh-ops/landing-crew/commit/3b19897) |
| SonarQube passes the PR | 17:25:42 | [check on `3b19897`](https://github.com/Dakshhhhh-ops/landing-crew/runs/156970681280) |

Our own time limit stopped Tirion after the edit and before it wrote its result file, so that record was filled in by hand. It says so.

### PR #26: Reliability C

| Step | Time (UTC, 21 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Reliability C, must be A | 20:29:13 | [check on `bc29eb0`](https://github.com/Dakshhhhh-ops/landing-crew/runs/157090542994) |
| Tirion gets the finding: S6959 (`reduce` without a first value), in code Tirion had written itself | 20:30:52 | [session `sess_4522336659c32ff2`](../runs/tirion-build/skeptic-gate.json), prompt included |
| The fix, with a new test file | 20:33 | [`1cb9131`](https://github.com/Dakshhhhh-ops/landing-crew/commit/1cb9131) |
| SonarQube passes the PR | 20:35:05 | [check on `87b5a18`](https://github.com/Dakshhhhh-ops/landing-crew/runs/157094331787) |

### PR #29: Security C

| Step | Time (UTC, 21 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Security C, must be A. Finding S8701, command injection: `crew/limit.mjs` was a script that ran any command it was given | 21:10:47 | [check on `084ecf9`](https://github.com/Dakshhhhh-ops/landing-crew/runs/157117552440) |
| Tirion gets the finding | 21:16:50 | [session `sess_259b21fdf3200fab`](../runs/tirion-build/limit-fix.json) |
| The fix: no command-line entry; the limited command runs in a worker thread | 21:39 | [`f72d139`](https://github.com/Dakshhhhh-ops/landing-crew/commit/f72d139) |
| SonarQube passes the PR | 22:07:52 | [check on `8337786`](https://github.com/Dakshhhhh-ops/landing-crew/runs/157154604777) |

This was an interactive session, stopped by hand, and its record says so. Its test run inside Tirion's sandbox failed because taskkill cannot end a child process there; the same tests passed outside it before the commit.

### PR #33: Security B

| Step | Time (UTC, 21 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Security B, must be A. Finding S4036: Tirion's new receipt check started git through `PATH` | 23:02:16 | [check on `da0780d`](https://github.com/Dakshhhhh-ops/landing-crew/runs/157188331460) |
| The same Tirion session that wrote the code gets the finding | 23:02:18 | [session `sess_b5609e789af12299`](../runs/tirion-build/receipts-sonar.json), prompt included |
| The fix: git is started through `GIT_EXE`, as elsewhere in the crew | 23:03 | [`dd1416a`](https://github.com/Dakshhhhh-ops/landing-crew/commit/dd1416a) |
| SonarQube passes the PR | 23:05:13 | [check on `76c3598`](https://github.com/Dakshhhhh-ops/landing-crew/runs/157190115889) |

## Rejections inside a night

None has ended in a pass yet. Each of these batches was taken out again, so rejected code never stayed on the branch.

| Night | Batch | New-code coverage (80% needed) | Repairs | End |
|---|---|---|---|---|
| [night2](../runs/night2/log.jsonl) | b03 | 66.7% | none | taken out |
| [night2](../runs/night2/log.jsonl) | b05 | 66.7% | none | taken out |
| [trial2](../runs/trial2-deprecations/log.jsonl) | b02 | 47.8%, and 4 issues | 1, refused by the Verifier | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b02 | 30.0% | 1, refused by the Verifier | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b04 | 4.5% | 1, refused by the Verifier | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b05 | 4.5%, 4.5%, then 37.5% | 2, in the same Tirion session | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b06 | 4.8% | 1, refused by the Verifier | taken out |

The handoffs between the roles are in each log as `handoff` events, `gate` to `migrator` and back.

## Rejections fixed without Tirion

PR #15 was merged before its scan had finished. The scan then failed on two findings (S8707 and S8786) and the gate on `main` turned red. [PR #16](https://github.com/Dakshhhhh-ops/landing-crew/pull/16) fixed them by hand and `main` passed again. Since then we wait for the scan before merging.
