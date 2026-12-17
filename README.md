# Landing Crew

Landing Crew never bumps versions. It starts where the bot stopped and migrates your code.

A dependency bot opens a major-version upgrade, CI goes red because the application code breaks, and the PR sits there. Landing Crew is a crew of agents that finishes that migration overnight: every code change is made by Tirion, every batch is gated by SonarQube, and the whole run is a durable Omega workflow that survives being killed. In the morning a human approves one green PR.

First target: [seerr-team/seerr#3660](https://github.com/seerr-team/seerr/pull/3660), TypeORM 0.3.31 → 1.1.4, run on a fork frozen at the PR's head commit.

## Status

Work started 17 Dec 2026 (WeMakeDevs Night Shift). Design: [docs/spec.md](docs/spec.md). Measurements: [docs/day1-measurements.md](docs/day1-measurements.md).

Built so far:
- `crew/scout-deprecations.mjs`: finds every deprecated use of a package with the target repo's own type checker, including deprecated type-alias forms that editors and SonarQube S1874 miss.
- `crew/night.mjs`: one night as a durable Omega workflow, `scout → (migrate → verify → land) per batch → report`. Tirion makes every edit. Code-only checks decide each batch: the diff guard, `tsc`, deprecated uses left, and the touched tests. A refused batch is rolled back. Every step is checkpointed, so running the same command after a kill resumes where it stopped.
- `npm test`: the Scout fixture test, plus a pull-the-plug test that SIGKILLs a night mid-batch and checks that the resume redoes no finished batch and commits nothing twice.

Not built yet: the SonarQube gate, pin tests, and the Night 1 (breaking changes) crew.

## How it works (planned)

1. **Night 0:** fix calls that are deprecated on the current version, where their replacements already exist. The build stays green.
2. **Night 1:** migrate what the new major actually breaks, a few call sites per batch.
3. **Proof per call site:** a test that passes on the old version, fails on the new one, and passes after the fix.
4. **Gate per batch:** SonarQube quality gate on the batch; issues found in the crew's own code are sent back and fixed, never suppressed.
5. **Durable:** each step is checkpointed. Kill the run and resume: finished steps are skipped with no repeated model calls.
6. **Morning report:** what was fixed, what was proven, and what the crew refused to change (schema changes, behaviour changes).

Run logs go in [runs/](runs/).

## License

MIT
