# How the sponsor tools earned their place

[Judging guide](../scoring/README.md) · [Full stack](../tech-stack.md)

| Tool | One decision to inspect | What would be missing without it |
|---|---|---|
| [Tirion · build sessions and code attribution](../built-with-tirion.md) | When a repair lacked tests, the Migrator revised it in the same session. [Follow b02](../journeys/shift2-behaviour.md#b02-landed-sonarqube-gate-passed). | The other roles can identify failures and refuse a batch. They cannot write its fix. |
| [SonarQube · rejection history](../sonar-repair-evidence.md) | In Shift 8 the scan rejected a batch with no new issues because coverage was too low. [Observe the gate](../../runs/shift8-sonar-bugs/log.jsonl#L78-L97). | Local type, lint and test checks still run. A missing scan leaves no independent PR verdict. |
| [Future AGI Omega · API and file map](../omega.md) | A process died mid-edit. [Omega resumed b02](../../runs/night2/log.jsonl#L18-L21) with the same session ID and skipped completed work. | A restart needs an alternative checkpoint store, worker supervisor and delivery record. |

## One change through all three

[Batch b03 in the seerr fork](../scoring/integration.md) shows Tirion, the Omega mailbox and the SonarQube gate in the same loop. The project’s own [PR #1](https://github.com/Dakshhhhh-ops/landing-crew/pull/1) shows a different workflow. A person initiated that repair using Tirion.

## Where the tools needed help

- The crew once interpreted Tirion committing its own work as an empty diff. [What the team reported and learned](../how-it-works.md#limits-in-full).
- The gate can pass a test with a weak assertion. [Two examples](../sonar-repair-evidence.md).
- A checkpoint cannot restart a dead watchdog. [Manual restarts and silent stops](../shift2-stops.md).
