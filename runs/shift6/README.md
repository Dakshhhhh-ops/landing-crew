# Shift 6: stage 1 finished, then stopped by hand for a setup fault

22 December 2026. **It is not a 6-hour unattended night and we do not count it as one.**

- 18:13:54 IST: started.
- between 18:39 and 18:41 IST: every process of the crew was killed from outside, with no error. We suspect the Windows service we had started it through (WMI limits its children to 32 processes and 1 GB); we cannot prove it.
- 18:44:59 IST: started again by hand. Omega skipped 2 finished steps and repeated no Tirion call and no commit.
- 20:42 IST: stage 1 (deprecated uses) finished: 6 batches landed, 3 refused. SonarQube passed all 6 on the first scan. Its verdict is NOT READY.
  - b01 refused: it compiled and passed lint, but its tests failed after both repairs.
  - b07 refused: Tirion added an `eslint-disable` comment and the diff guard caught it.
  - b08 refused: no test ran one changed line, after two repairs.
- 21:07 IST: stage 3 (compile errors) refused its only batch because `eslint` was not installed in the second checkout. **That is our setup fault, not a fault in the code.** Stage 4 then could not start, and stage 5 began in the same broken checkout.
- 21:08 IST: we stopped it by hand, finished the package install and ran the remaining stages as shift 7.

From 18:44:59 to 21:08 nobody touched it: 2 hours 23 minutes.

One thing in these records was changed after the night. SonarQube's scan of this repository found a password hash in the log of a failing test (rule S8215). It belongs to seerr's own test user, `server/utils/seedTestDb.ts` line 18, so it opens nothing. We replaced it with `[test password hash removed]` in `log.jsonl`, `mailbox.json` and `batches/b01.json`. Nothing else was touched.
