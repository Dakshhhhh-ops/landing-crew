# Would a team leave it running?

[All criteria](README.md) · [Full run table](../three-runs.md) · [Safety checks](../how-it-works.md#what-keeps-it-safe-to-leave-alone)

Start with a fork and a human reviewer. On [seerr #3660](https://github.com/seerr-team/seerr/pull/3660), the TypeORM update broke 18 files. A codemod removed 68 of the 76 compile errors. A separate working build still gave a different response to a duplicate request. [See the comparison](../migration-verification.md) and [the resulting fork PR](https://github.com/Dakshhhhh-ops/seerr/pull/5).

## Can it work unattended?

- [Shift 2](../../runs/shift2/night-shift.log#L76-L403) ran from 18:10 to 02:14 IST without a restart. The first six hours were unattended. Some work had already landed before this stretch.
- [Shift 9](../../runs/shift9/README.md) ran for 6h 30m unattended. The crew kept three of 22 batches. [A file lease caught an edit outside scope](../../runs/shift9/night-shift.log#L93). [Undo receipts](../../runs/shift9-sonar-bugs/undo.json) record reversions.
- A [spending reservation](../../crew/providers.mjs) bounds paid calls for the configured project. The [token budget](../../crew/budget.mjs) needs `LC_NIGHT_TOKENS`. The private cost ledger is unavailable here, so the dashboard reports no measured cost.

## Why require review?

A human caught a global database change after a misleading READY FOR REVIEW verdict. The team removed it, fixed the staging check and ran everything again. [Original report](../../runs/shift3-behaviour/morning-report.md) · [Incident](../finishing-the-upgrade.md) · [Final results](../../runs/final-check/).

The [first planted-bug experiment](../../runs/planted-bugs/) missed three bugs, including a lost ownership check. SQLite is the only database tested. Another project needs its own scenarios. A reasonable first use is a reviewable migration branch with [merge permission denied](../../crew/permissions.mjs).
