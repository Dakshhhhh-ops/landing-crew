# Engineering journal

[Judge guide](../JUDGES.md) · [Run index](../runs/README.md) · [Tech stack](tech-stack.md)

Three questions changed how the crew works. Does a passing build preserve behavior? Does restarting repeat work? Does the reviewed patch match the commit? This account links the failures to the records and fixes.

## 17 December · Find where automation stops

The [first measurements](day1-measurements.md) gave the version bump 76 TypeScript errors. TypeORM’s codemod brought that down to eight. The team kept the [same starting PR](https://github.com/seerr-team/seerr/pull/3660) for the comparison. Clearing the remaining errors would make it possible to run the app and test its behavior.

## 19 December · Compare answers, then pull the plug

A build compiled and still changed seven of 38 scenarios. One user-visible regression came from the SQLite driver. A duplicate blocklist entry produced “Something wrong” instead of “Item already blocklisted”. The team added [route comparisons](behaviour-findings.md) to capture differences that a type checker could not see.

In a [separate interruption test](recovery-evidence.md), the crew died during the second batch. A restart skipped the first batch and resumed the same Tirion session. The [raw log](../runs/night2/log.jsonl#L18-L21) preserves the session ID. That test showed the value of the checkpoint. Later stops exposed a separate problem with keeping the watchdog alive.

## 20 December · A refusal is part of the result

[Shift 2](../runs/shift2/night-shift.log#L76-L403) ran for 8h 04m without a restart. During that stretch, the Verifier sent the blocklist fix back twice for missing tests. [The repair](https://github.com/Dakshhhhh-ops/seerr/commit/cfc93f287533e13ea1570110e466fff1f24ccd8d) restored the 412 response. The next batch still lost season IDs, so the Lander refused it. [Original NOT READY report](../runs/shift2-behaviour/morning-report.md).

A death during a later scan left no exit line. [The restart log](shift2-stops.md) separates operator restarts from watchdog restarts. Five silent stops remain unexplained.

## 21 December · The wrong patch landed

A fix set `invalidWhereValuesBehavior` to `ignore` across the database. [PR #2](https://github.com/Dakshhhhh-ops/landing-crew/pull/2) added a rule to reject it. Tirion then removed the setting from the working file, but a staged copy survived and was committed. A reviewer [removed it by hand](https://github.com/Dakshhhhh-ops/seerr/commit/8a3286334b66d1ed7c02c471488b76670cd5c898). [PR #3](https://github.com/Dakshhhhh-ops/landing-crew/pull/3) made the Verifier clear staged changes before checking the patch.

The team preserved [the original verdict](../runs/shift3-behaviour/morning-report.md) and [reran the checks from a clean clone](../runs/final-check/). The [fork PR](https://github.com/Dakshhhhh-ops/seerr/pull/5) is the review target. The original upstream PR belongs to seerr.

On Landing Crew itself, [PR #15](https://github.com/Dakshhhhh-ops/landing-crew/pull/15) merged 32 seconds before a failing scan arrived. [PR #16](https://github.com/Dakshhhhh-ops/landing-crew/pull/16) repaired the issues. The team now waits for the scan.

## 22 December · Make the checks fail on purpose

The first ten seeded faults exposed three misses. Another 24 faults exposed 15 more. The team learned that seerr’s test runner could print a failure and still return exit code zero. [The guard](../crew/guards.mjs) now reads the printed counts. [Original measurements and retests](evaluation-results.md) keep the results from before and after each change separate.

Earlier SonarQube runs ended with every rejected batch taken out. On [PR #10 in the seerr fork](https://github.com/Dakshhhhh-ops/seerr/pull/10), Shift 8 repaired three of eight rejections. [One complete loop](scoring/integration.md) took 4m 26s. All eight rejections involved coverage. The [report](../runs/shift8-sonar-bugs/morning-report.md) also records weak spots, including the formatter changing committed test files.

## 23 December · Try a second project

[Shift 9](../runs/shift9/README.md) ran for 6h 30m without intervention. Three of 22 batches stayed. All five Zod batches failed. Two attempts to restore the old version were refused ([first](../runs/shift9/night-shift.log#L102), [second](../runs/shift9/night-shift.log#L159)). The project-wide type check made it hard to land a partial fix. The [second-target investigation](second-target.md) shows why a green suite alone was misleading. Even with 39 of 39 tests passing, the upgraded server could not list its tools.

The team stopped between batches. The final web phase has no original morning report. [The log](../runs/shift9/night-shift.log), [scope refusal](../runs/shift9/night-shift.log#L93) and [undo records](../runs/shift9-web-bugs/undo.json) remain available.

## Reproducing a night on another machine

A public checkout could verify counts and journals, but opening the private Tirion session store failed with a different Omega key. The [public replay](../evaluation/replay.mjs) now has a journal-only mode. It compares the recorded steps with the checkpoint and states what it excludes. [Tests](../evaluation/replay.test.mjs) demonstrate that a changed checkpoint still fails. The owner can still compare the private worker sessions on the original machine.

[Reproduce the checks](experiments.md) · [Inspect the interactive report](https://dakshhhhh-ops.github.io/landing-crew/certificate/)
