# Shift 9: a clean run in which little landed

23 December 2026, started 15:26:34 IST. **6 h 30 min from the first line of the log to the last, with no restart and nobody touching the crew.** [3 of 22 batches landed](../../docs/three-runs.md#run-3-23-december).

The plan is [shifts/shift9.json](../../shifts/shift9.json): Zod 3 to 4 in a second project, then the SonarQube bugs in seerr's server that shift 8 could not fix, then the bugs in its web pages. It ran on Google's free Gemini models. We stopped it by hand between two batches, because the crew had no setting to stop after some hours. That is why its last step, the web pages, has no morning report.

| Step | Landed | Taken out after SonarQube | Refused by our own checks |
|---|---:|---:|---:|
| zod-compile-errors | 0 | 0 | 1 |
| zod-behaviour | 0 | 0 | 4 |
| sonar-bugs | 2 | 3 | 2 |
| web-bugs | 1 | 4 | 5 |

## What went right

- `downloadtracker.ts`: SonarQube refused it at 76.3% coverage. The same Tirion session added tests, the Verifier sent them back once, and SonarQube passed the next version ([log, line 293](night-shift.log#L293)).
- Tirion edited `package.json` and `package-lock.json`, which were not in its batch. The file lease caught it ([line 93](night-shift.log#L93)).
- Twice Tirion put Zod back from 4.6.7 to 3.25.76 instead of fixing the code. The crew refused both ([line 102](night-shift.log#L102), [line 159](night-shift.log#L159)).
- Each batch that SonarQube refused for good was taken out again and has an undo receipt.

## What is weak about it

- **We picked the work badly.** No test reaches seerr's web pages, so nearly every new line there counts as untested. SonarQube judges the whole pull request, and it was only just above the limit of 80%.
- In 6 of the 7 seerr batches that our own checks refused, the bug was still there: Tirion's fix did not fix it.
- The Zod batches could not land one at a time: the Verifier wants no type error in the whole project, and other batches still had some. The crew has no way to say "better, but not done" yet.
- Every rejection by SonarQube was about coverage. It found no wrong logic.
- We compared old and new behaviour for none of the seerr batches in this run.
