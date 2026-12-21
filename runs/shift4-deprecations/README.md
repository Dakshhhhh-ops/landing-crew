# Shift 4: stopped by hand, nothing landed

Started 22 December 2026, 00:43 IST, as an unattended run of the whole upgrade. We stopped it at about 02:20 IST, during the first batch. **It is not an unattended night and we do not count it as one.**

Why we stopped it: while it ran, our benchmark showed that seerr's test runner ends with exit code 0 even when tests fail. The Verifier in this run read only the exit code, so its "tests passed" could not be trusted. The fix is in [pull request 27](https://github.com/Dakshhhhh-ops/landing-crew/pull/27).

What the log shows:

- `verify.fail` at 19:22 UTC is a real refusal: TypeScript errors in Tirion's first attempt.
- `verify.fail` at 20:23 UTC is not a fault of the code. The tests ran into the 45-minute limit on a busy laptop, and the crew sent it to Tirion as a failed test. That cost a repair.
- The run was stopped while the tests ran after the second repair. That change was never judged or committed: [unfinished-change.diff](unfinished-change.diff).
