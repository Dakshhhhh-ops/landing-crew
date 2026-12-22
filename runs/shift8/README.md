# Shift 8: 47 SonarQube bugs, 16 batches, untouched from 22:01 to the end

22 to 23 December 2026. **It ran 4 hours 20 minutes, because the work ran out. It is not a 6-hour night and we do not count it as one.** The 6-hour night is shift 2.

- 21:58:07 IST: started.
- 22:01:28 IST: we moved its processes to the laptop's fast cores. Nobody touched it after that.
- 00:07 IST: the first free model ran out of its daily quota. The crew changed to the next free model by itself and went on.
- 02:18:41 IST: finished. No restart, no repeated Tirion call, no double commit.

## What happened to the 16 batches

| Result | Batches | Count |
|---|---|---:|
| Passed SonarQube on the first scan | b02, b08, b10, b11, b14, b16 | 6 |
| Rejected by SonarQube, repaired in the same Tirion session, passed | b03, b05, b13 | 3 |
| Rejected by SonarQube, taken out again | b01, b04, b07, b12, b15 | 5 |
| Refused by our own checks before SonarQube | b06, b09 | 2 |

Nine batches landed and fixed 17 bugs. The full test suite passed on the final commit. All of it is in [seerr pull request 10](https://github.com/Dakshhhhh-ops/seerr/pull/10).

This is the first night in which a SonarQube rejection ended in a pass while the crew was running. Batch b03 is the clearest one:

- 22:26:47 IST: [failed](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057), 52.9% of the new code covered, the limit is 80%.
- The crew resumed the same Tirion session, `sess_b11c6f2f3a4c08af`. Its first new test had a type error and our Verifier refused it. The second one was right.
- 22:31:13 IST: [passed](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504), 94.4%.

## What is weak about it

- All 8 rejections were for coverage. SonarQube found no wrong logic in this night.
- One test Tirion wrote for b05 asserts nothing (SonarQube rule S2699). SonarQube still passed the batch and the issue is open.
- The tests for b13 check only the status code of the answers.
- b14 landed without a test run, because no test reaches the file.
- We compared old and new behaviour for none of these batches. The morning report says so too.
- The last scan took 25 minutes. Other work was running on the same laptop.
