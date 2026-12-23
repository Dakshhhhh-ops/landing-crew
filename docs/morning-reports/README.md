# The morning report, in its newer form

A morning report is read by a developer who has two minutes and must decide what to merge. So the first screen has a verdict, one paragraph on what happened, and at most three things to do first. Then come the night hour by hour, what is proven, and what is not. The long lists are folded.

These six pages were made again on 23 December 2026 from the records of nights that were already over, with the newer report code. **The reports the crew wrote on those nights are unchanged in [runs/](../../runs)**, and each page links to its own.

| Night | Verdict | Made again | As written that night |
|---|---|---|---|
| Run 1, deprecations | READY FOR REVIEW | [page](run-1-deprecations.md) | [original](../../runs/shift2-deprecations/morning-report.md) |
| Run 2, SonarQube bugs | NOT READY | [page](run-2-sonar-bugs.md) | [original](../../runs/shift8-sonar-bugs/morning-report.md) |
| Run 3, compile errors | NOTHING LANDED | [page](run-3-zod-compile-errors.md) | [original](../../runs/shift9-zod-compile-errors/morning-report.md) |
| Run 3, behaviour | NOTHING LANDED | [page](run-3-zod-behaviour.md) | [original](../../runs/shift9-zod-behaviour/morning-report.md) |
| Run 3, SonarQube bugs | NOT READY | [page](run-3-sonar-bugs.md) | [original](../../runs/shift9-sonar-bugs/morning-report.md) |
| Run 3, web pages | NOT READY | [page](run-3-web-bugs.md) | none: we stopped the run by hand before it could write one |

To make one yourself: `node crew/report-again.mjs runs/shift8-sonar-bugs docs/morning-reports/run-2-sonar-bugs.md`. It never writes into the run folder.

What they leave out: how long the reading takes, which nobody measured, and the map of routes no behaviour check covers. That map needs the code as it was that night, so it is only in the originals. The cost in run 1's page comes from the crew's spending record, which is not in this repository.
