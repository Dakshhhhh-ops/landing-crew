# Reproduce the evidence

[Judge guide](../JUDGES.md) · [Benchmark](migration-verification.md) · [Original logs](../runs/README.md)

## Inspect a public copy

Use Node 24, npm and Git. Start at the repository root. The initial install needs the npm registry. The verification commands below run locally without a model or service token. Use a clean copy because rebuilding the dashboard rewrites two generated files.

```sh
npm ci --ignore-scripts
npm run judge-verify
```

| Individual command | What to expect | What remains outside this check |
|---|---|---|
| `npm run check-claims` | Seven OK lines for Shift 2, its uninterrupted window and the first bug experiment | The private spending ledger |
| `npm run verify` | Recorded journal steps, repeated commit checks, receipts and audit entries where available | Older runs can lack receipts or audits. Read the missing lines. |
| `npm run replay -- runs/shift8-sonar-bugs --journal-only` | 16 batches compared with the checkpoint, zero differences | The original machine’s encrypted worker-session records |
| `node --test evaluation/replay.test.mjs` | A changed checkpoint is detected. A missing public journal fails. | Test records are temporary fixtures. |
| `npm run certificate` | 28 claims and six recorded phases. Cost and Postgres say “not measured”. | Rebuilds the report from files, without calling Tirion or rescanning the PR. |
| `node --test crew/certificate.test.mjs` | Altered source values change claims or stop the build. A failing check changes the verdict. | The generator tests use in-memory edits. |

Keep the original store key private. Only the machine that can open the session store should omit `--journal-only` for those encrypted nights. The public journal comparison checks both the recorded step and what the checkpoint says it returned. A match cannot establish that the original change solved the right problem.

## Interrupt the crew

```sh
npm run plug-test
```

Allow several minutes. Run this separately from other tests. The [night](../crew/night.test.mjs) and [shift](../crew/shift.test.mjs) tests interrupt local fixture processes. The worker is a stand-in. A completed step should stay completed across restart. For a real interruption, [compare the session and skipped steps](../runs/night2/log.jsonl#L18-L21). Some recorded shifts required manual restart.

## Compare behavior and test the checks

[The three builds](migration-verification.md) use the same starting PR. The codemod stopped at eight type errors, so the seven changed responses were found using a separate compiling build. [The final result](../runs/final-check/) includes supervised work. The numbers describe one TypeScript application.

The following database check needs two prepared seerr worktrees **inside this project** with their own dependencies and matching Node native modules installed. Use a normal dependency install for work that loads native SQLite. The public verification above does not require the worktrees.

```sh
node crew/behaviour/database-check.mjs work/seerr-old work/seerr-new work/database-check.json
```

Compare the result with [the 14 table and eight query checks](../runs/final-check/database.json). For the separate fault experiments, see [the original ten](../runs/planted-bugs/), [the 24 later cases](evaluation-results.md) and the [fault definitions](../evaluation/faults.json). A retest after a guard was written measures that guard only.

## Inspect a trace

```sh
npm run replay -- runs/shift9-sonar-bugs --journal-only --spans trace-export.json
```

This writes OpenTelemetry spans to a new local JSON file. It sends no data to a collector. Choose a different filename if that path already exists. [Trace capture](../crew/trace.mjs) · [Replay code](../evaluation/replay.mjs).
