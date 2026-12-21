# Ten bugs planted on purpose

An evaluation, not part of any night. We chose [the ten bugs](../../evaluation/planted-bugs.json) before running any check and did not change the list afterwards. Each one was put alone into seerr at `8a328633`, checked, and taken out again. **7 of 10 were caught.** The full table is in [results.md](results.md), the reasons in [results.json](results.json).

- **Behaviour comparison** caught 6. For 4 of those it was the only check that noticed (see the correction below).
- **SonarQube** caught 1, the missing `await`, which nothing else noticed.
- **Types** and **lint** caught 1 each, both also caught by behaviour. Lint only saw an import that the bug had left unused, not the bug itself.
- **seerr's own related tests** caught none, going by their exit code. **Correction, 22 December 2026:** the reasons in `results.json` show tests failing for 4 of the 10 (`old-error-code`, `relation-not-loaded`, `inverted-filter`, `misspelled-column`). seerr's test runner prints the failures and still ends with exit code 0, and our check only read that code. Behaviour caught the same 4, so 7 of 10 stands, but it was the only check to notice for 2 bugs, not 4. The Verifier had the same blind spot; see [docs/evaluation-results.md](../../docs/evaluation-results.md).

Missed by everything:

- `missing-owner-check`: anyone who may create issues can edit other people's comments. This is a security hole, and no scenario edits someone else's comment.
- `wrong-field-in-message`: a notification shows the episode number as the season.
- `copy-paste-operand`: the default number of days for the series quota is never used.

Two limits. SonarQube scanned all ten bugs together, once, in a [draft pull request](https://github.com/Dakshhhhh-ops/seerr/pull/6) that is closed, on the earlier commit `2daf5d86`; its issues are in [sonar-issues.json](sonar-issues.json). And ten hand-made bugs show where the checks are blind; they are not a detection rate.
