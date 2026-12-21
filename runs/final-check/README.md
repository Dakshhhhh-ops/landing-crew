# Every check again, on the final code

Not a night run. seerr commit [`8a328633`](https://github.com/Dakshhhhh-ops/seerr/commit/8a3286334b66d1ed7c02c471488b76670cd5c898) in a fresh clone of the fork, started by a person on 21 December 2026, 18:42 IST. The files are the raw output.

| Check | Result | File |
|---|---|---|
| Types | exit 0 | `types.log` (empty) |
| ESLint on the files the upgrade changed | 0 errors, 2 warnings | `lint.log` |
| seerr's whole test suite | 378 of 378 passed | `tests.log` |
| Behaviour before and after the upgrade | 38 scenarios, 0 to fix | `behaviour.log`, `behaviour.json` |
| A filled 0.3.31 database opened with 1.1.4 | 14 of 14 tables and 8 of 8 queries the same, 0 migrations | `database.json` |
| Database queries and read times, measured later, 21 December 2026, 23:55 IST, on the same commit | 442 queries before, 337 after | `speed.json` |
| SonarQube on [PR #5](https://github.com/Dakshhhhh-ops/seerr/pull/5) | passed, 0 issues; analysed 21 December 2026, 13:53:17 UTC | `sonar.json` |

Three SonarQube scans of the same commit failed before that one (13:24, 13:35 and 13:45 UTC). They were started by hand without the setting that tells SonarQube which files are tests, so it counted repeated test setup as product code; the first one also had no coverage file. The scan that passed uses the same settings as every scan of the crew.
