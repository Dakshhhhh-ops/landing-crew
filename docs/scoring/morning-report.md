# What should I review this morning?

[All criteria](README.md) · **[Open the review dashboard](https://dakshhhhh-ops.github.io/landing-crew/certificate/)** · [Download the underlying data](../certificate/seerr-typeorm.json)

Start with the verdict on the final commit. The PR is still a human decision. Click a measurement to reach its source, use the checklist to track your review on the open page, and compare a missed check with a successful repair.

For a whole night, [open the three-run dashboard](https://dakshhhhh-ops.github.io/landing-crew/morning/). It includes 28 landed batches, 12 reversions and 15 refusals across the recorded windows. One other batch was still open. The [six rebuilt reports](../morning-reports/README.md) put up to three decisions first. Their originals stay in the run folders.

| Handover | What the reviewer sees |
|---|---|
| [Shift 2 · behavior](../../runs/shift2-behaviour/morning-report.md) | NOT READY. Two batches landed and one was refused. The missing season IDs still needed work. |
| [Shift 3 · behavior](../../runs/shift3-behaviour/morning-report.md) | READY FOR REVIEW. A global database setting slipped through. The [incident account](../finishing-the-upgrade.md) explains why the verdict was premature. |
| [Final check](../../runs/final-check/) | A fresh clone, started by a person after removing the setting. 378 tests passed. Postgres and total spend remain unmeasured. |
| [Shift 8 · server issues](../../runs/shift8-sonar-bugs/morning-report.md) | A separate run. Nine batches stayed, seven were refused. The report calls out changes with weak tests and specific routes to inspect. |

[Replay a batch](https://dakshhhhh-ops.github.io/landing-crew/certificate/#timeline) at your own speed. Pick a night and step through each handoff. Stops are marked and omitted time is explained. [Search 28 measured or explicitly unmeasured claims](https://dakshhhhh-ops.github.io/landing-crew/certificate/#evidence) by file, result, commit or tool.

The [nightly report writer](../../crew/report.mjs) creates the original handovers. [The certificate generator](../../crew/certificate.mjs) reads the saved results afterward to build the review dashboard. The checklist never grants approval, pushes code or changes a recorded result.
