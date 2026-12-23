# SonarQube said no, then Tirion fixed it

Every case where SonarQube rejected real work, with how it ended. No fault was planted in any of them. The gate is SonarQube's own and was never changed.

## Inside a night, with nobody at the keyboard

[Shift 8](../runs/shift8/README.md), 22 December 2026, on seerr [pull request 10](https://github.com/Dakshhhhh-ops/seerr/pull/10). SonarQube rejected 8 batches, all because tests ran too little of the new code. The crew sent each one back to the Tirion session that had written it. Three passed after that. Five were taken out again. Times and sessions are in [the log](../runs/shift8-sonar-bugs/log.jsonl).

The night worked through 47 real SonarQube bugs in seerr's old code, in 16 batches. Two of the three passes are weaker than they look. One test Tirion wrote for b05 asserts nothing, and the test for b13 checks only the status code. SonarQube passed both. It found no wrong logic in this night; all 8 rejections were about coverage. The upgrade PR already fixes the same bugs, so this was a test of the loop, not new work.

### Batch b03: 52.9%, then 94.4%

| Step | Time (UTC, 22 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: 52.9% of the new code is covered, 80% is needed | 16:56:47 | [check on `6ac6bf7`](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057) |
| The same Tirion session gets the finding | 16:56:53 | session `sess_b11c6f2f3a4c08af` |
| Its first test has a type error. Our Verifier refuses it and sends it back | 16:57:53 | `verify.fail` in the log |
| The second test compiles and passes, and is committed | 16:59:19 | [`a5779c9`](https://github.com/Dakshhhhh-ops/seerr/commit/a5779c9b58bbe6c487580ee60c98070bda88d591) |
| SonarQube passes the PR at 94.4% | 17:01:13 | [check on `a5779c9`](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504) |

### Batch b05: 58.6%, 78.0%, then 87.7%

| Step | Time (UTC, 22 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR at 58.6% | 17:23:44 | [check on `fe16be2`](https://github.com/Dakshhhhh-ops/seerr/runs/157870446187) |
| The same Tirion session, `sess_e026ae29dcf85b25`, adds a test | 17:26:53 | [`ab5e50b`](https://github.com/Dakshhhhh-ops/seerr/commit/ab5e50b05a867198387acb4eccb6e8e86716bd2b) |
| SonarQube fails it again, at 78.0% | 17:28:54 | [check on `ab5e50b`](https://github.com/Dakshhhhh-ops/seerr/runs/157874419960) |
| The same session adds to the test | 17:32:07 | [`7c2af24`](https://github.com/Dakshhhhh-ops/seerr/commit/7c2af245b052d215f974fef5f075c781ba7458a6) |
| SonarQube passes the PR at 87.7% | 17:34:07 | [check on `7c2af24`](https://github.com/Dakshhhhh-ops/seerr/runs/157878477689) |

Weak point: one of these tests asserts nothing. SonarQube lists it as an open issue (S2699) and passed the PR anyway.

### Batch b13: 77.8%, then 83.5%

| Step | Time (UTC, 22 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR at 77.8% | 19:01:38 | [check on `795d506`](https://github.com/Dakshhhhh-ops/seerr/runs/157944802855) |
| The same Tirion session, `sess_0dbcca9d51acbbb8`, adds a test | 19:08:31 | [`cb38c81`](https://github.com/Dakshhhhh-ops/seerr/commit/cb38c8101113816f2a7ecfc2842f0de16c12e287) |
| SonarQube passes the PR at 83.5% | 19:11:29 | [check on `cb38c81`](https://github.com/Dakshhhhh-ops/seerr/runs/157952310072) |

Weak point: the new test checks only the status code of the answer.

## While building the crew, started by a person

All of these happened on this repository. A person started each repair session.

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

### PR #42: Security B

| Step | Time (UTC, 22 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Security B, must be A. Finding S4036: Tirion's new permission check started git through `PATH` | 23:10:54 | [check on `4849781`](https://github.com/Dakshhhhh-ops/landing-crew/runs/158121998052) |
| Tirion gets the finding | | [session `sess_c7b0d57b79c4ea55`](../runs/tirion-build/omega-audit-sonar.json), prompt included |
| The fix: find the shared `.git` folder without starting git | 23:20 | [`ef89102`](https://github.com/Dakshhhhh-ops/landing-crew/commit/ef89102) |
| SonarQube passes the PR | 23:21:50 | [check on `f3c6381`](https://github.com/Dakshhhhh-ops/landing-crew/runs/158128938248) |

### PR #47: Reliability C

| Step | Time (UTC, 23 Dec) | Proof |
|---|---|---|
| SonarQube fails the PR: Reliability C, must be A. Finding S7727: Tirion's new token budget passed a named function straight to `reduce` | 00:45:01 | [check on `7ac0639`](https://github.com/Dakshhhhh-ops/landing-crew/runs/158178583372) |
| Tirion gets the finding | 00:57:54 | [session `sess_572851b4e94bf220`](../runs/tirion-build/omega-budget-ci.json), prompt included |
| The fix: a function that takes only the two values | 01:02 | [`3184092`](https://github.com/Dakshhhhh-ops/landing-crew/commit/3184092) |
| SonarQube passes the PR | 01:04:26 | [check on `8469713`](https://github.com/Dakshhhhh-ops/landing-crew/runs/158189566429) |

## Rejected inside a night and taken out again

None of these batches passed, so none stayed on the branch.

| Night | Batch | New-code coverage (80% needed) | Repairs | End |
|---|---|---|---|---|
| [night2](../runs/night2/log.jsonl) | b03 | 66.7% | none | taken out |
| [night2](../runs/night2/log.jsonl) | b05 | 66.7% | none | taken out |
| [trial2](../runs/trial2-deprecations/log.jsonl) | b02 | 47.8%, and 4 issues | 1, refused by the Verifier | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b02 | 30.0% | 1, refused by the Verifier | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b04 | 4.5% | 1, refused by the Verifier | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b05 | 4.5%, 4.5%, then 37.5% | 2, in the same Tirion session | taken out |
| [sonar-judge2](../runs/sonar-judge2/log.jsonl) | b06 | 4.8% | 1, refused by the Verifier | taken out |
| [sonar-judge5](../runs/sonar-judge5/log.jsonl) | b01 | 26.0%, 37.3%, then 38.8% | 2, in the same Tirion session | taken out |
| [shift 8](../runs/shift8-sonar-bugs/log.jsonl) | b01 | 63.6% | 2, both refused by the Verifier | taken out |
| [shift 8](../runs/shift8-sonar-bugs/log.jsonl) | b04 | 56.3%, then 61.5% | 3, two of them refused by the Verifier | taken out |
| [shift 8](../runs/shift8-sonar-bugs/log.jsonl) | b07 | 70.4% | 2, both refused by the Verifier | taken out |
| [shift 8](../runs/shift8-sonar-bugs/log.jsonl) | b12 | 77.0% | 2, both refused by the Verifier | taken out |
| [shift 8](../runs/shift8-sonar-bugs/log.jsonl) | b15 | 68.8% | 2, both refused by the Verifier | taken out |

The handoffs between the roles are in each log as `handoff` events, `gate` to `migrator` and back.

## Rejections fixed without Tirion

PR #15 was merged on 21 December, 32 seconds before its SonarQube check failed. The scan failed on two findings (S8707 and S8786) and the gate on `main` turned red. [PR #16](https://github.com/Dakshhhhh-ops/landing-crew/pull/16) fixed them by hand and `main` passed again. Since then we wait for the scan before merging.

PR #40 published the logs of shifts 4 to 8. SonarQube [failed it](https://github.com/Dakshhhhh-ops/landing-crew/runs/158042572087): the log of a failing test held the password hash of seerr's own test user (S8215). We took the hash out by hand and [the next scan passed](https://github.com/Dakshhhhh-ops/landing-crew/runs/158043852869).
