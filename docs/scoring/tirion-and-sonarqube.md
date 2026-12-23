# Building with Tirion and SonarQube

[All criteria](README.md) · [SonarQube project](https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_landing-crew)

## On Landing Crew itself

[PR #1](https://github.com/Dakshhhhh-ops/landing-crew/pull/1) failed with reliability D and security B. The team supplied the actual findings to [this Tirion session](../../runs/tirion-build/own-gate.json). They included a missing await and a sort without a comparator. [The change](https://github.com/Dakshhhhh-ops/landing-crew/commit/9eb90da) touched three files. Compare the [failed analysis](https://github.com/Dakshhhhh-ops/landing-crew/runs/156725400774) with the [passing analysis](https://github.com/Dakshhhhh-ops/landing-crew/runs/156730309934).

The [session ledger](../built-with-tirion.md) separates the changes made by Tirion from other contributions. It identifies the sessions, manual edits and attempts that had to be replaced. Human operators initiated the repairs to Landing Crew.

## On a target repository

Tirion is the Migrator. The [workflow](../../crew/night.mjs) limits its files and attempts. [SonarQube](../../crew/sonar-gate.mjs) scans the PR after the crew pushes a batch. The [finding and retry](integration.md) can run unattended. A [separate clean check](../../runs/final-check/) on seerr’s upgrade measured zero issues and 96.7% new-code coverage.

**Limit.** A coverage gate can accept a weak assertion. In Shift 8 one new test asserted nothing and another only checked the status code. [Every rejection and outcome](../sonar-repair-evidence.md).
