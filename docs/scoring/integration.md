# From rejection to a passing scan in 4m 26s

[All criteria](README.md) · [seerr fork PR #10](https://github.com/Dakshhhhh-ops/seerr/pull/10) · [Raw events](../../runs/shift8-sonar-bugs/log.jsonl#L76-L97)

On 22 December, the crew worked through existing server issues in a separate run. This case is batch b03 of Shift 8. Times are UTC.

| Time | What changed | Evidence |
|---|---|---|
| 16:56:47 | SonarQube rejected the PR at 52.9% new-code coverage. The threshold was 80%. | [Failing check](https://github.com/Dakshhhhh-ops/seerr/runs/157849126057) |
| 16:56:53 | Omega delivered the finding to the original Tirion session, `sess_b11c6f2f3a4c08af`. | [Handoff and session](../../runs/shift8-sonar-bugs/log.jsonl#L79-L80) |
| 16:57:53 | The Verifier rejected a type error in the first test. Tirion tried again. | [Type error and second attempt](../../runs/shift8-sonar-bugs/log.jsonl#L83-L88) |
| 16:59:19 | The crew committed the revised test. The report flags a commit hook that reformatted it. | [Commit](https://github.com/Dakshhhhh-ops/seerr/commit/a5779c9b58bbe6c487580ee60c98070bda88d591) · [Report](../../runs/shift8-sonar-bugs/morning-report.md) |
| 17:01:13 | SonarQube passed the PR at 94.4%. | [Passing check](https://github.com/Dakshhhhh-ops/seerr/runs/157852644504) |

Without a gate there is no independent scan. Without the mailbox the refusal stays on the PR. Without Tirion no worker revises the test. The [implementation](../../crew/night.mjs) gives each repair a limit and can undo the batch.

**What the loop could not do.** All eight rejections in this run concerned coverage. Three passed after repair and five were reverted. The report still said NOT READY. These fixes overlapped earlier upgrade work, so we do not add them to the migration total. [All 16 outcomes](../../runs/shift8/README.md).
