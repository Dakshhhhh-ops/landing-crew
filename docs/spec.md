# Landing Crew v3.1 (the plan from 17 December)

> This is the first plan, kept for history. Parts of it were never built: no Pinner subagent, no Stryker mutants, and the crew does not run the codemod. The README describes what exists.

**Pitch:** Seerr (13.5k stars) can't move to TypeORM 1.0: its code breaks in 76 places and the migration has sat unfinished for 48 days. Landing Crew migrates the code overnight. First it clears the deprecated calls on the current version. Then Tirion migrates every remaining call site. Each fix is proven by a test that passes on the old version, fails on the new one, and passes after the fix. SonarQube gates every batch and logs each issue it catches in Tirion's own code. In the morning a human approves one green PR and reads what the crew refused to do.

**First line of the README and video:** "Landing Crew never bumps versions. It starts where the bot stopped and migrates your code." Avoid the words update, bump and dependency watch.

Builds on v2 (`7-landing-v2/landing-crew-v2.md`, panel average 89.8). Every v2 judge fix is applied below.

## v3.1 fixes (from the v3 panel, average 91.5). These override anything below that disagrees.
1. **Deprecated count is measured, not assumed.** The 74 is a grep total. SonarQube S1874 probably flags only about 10 (exist, RelationCount, findByIds); the 64 string-array `select`/`relations` calls are deprecated only on a type alias. Day 1 runs a real scan. To surface all of them in SonarQube, run ESLint `@typescript-eslint/no-deprecated` and import its report as external issues (`sonar.eslint.reportPaths`). The report states both numbers and where each came from.
2. **No double counting.** The CI log has 83 `error TS` lines, 76 unique. The morning report gives three numbers: fixed in Night 0, fixed in Night 1, still open.
3. **Test files get their own gated batch.** 51 of the 76 errors are in test files. After the pin tests are frozen, a Tirion batch updates TypeORM calls inside existing tests. The diff guard rejects any change to an assertion, a skip, or a deleted test.
4. **No merge-conflict batch.** PR #3660 was rebased on 10 Dec and is mergeable, so batch 0 is dropped.
5. **Real-data safety and end-to-end.** The Verifier also opens a seeded, old-format SQLite file with the better-sqlite3 driver and checks that its rows read back unchanged. Cypress joins the Lander's list of checks that must be green.
6. **Pitch leads with the migration, not the bot PR.** The Omega section names the checkpointer explicitly: every step is checkpointed, and a resumed run skips finished steps with 0 model calls.

## Target repos (measured by the repo hunt, `8-repo-hunt/`)

| Role | Repo / PR | Upgrade | Why | Numbers (from the hunt, re-measured on day 1) |
|---|---|---|---|---|
| **Main** | [seerr-team/seerr#3660](https://github.com/seerr-team/seerr/pull/3660) | typeorm 0.3.31 → 1.1.4 | MIT, 13.5k stars, open 48 days, red for code reasons (`Property 'exist' does not exist on type 'Repository<User>'`, `no exported member 'RelationCount'`) | 83 tsc errors; 78 breaking call sites under server/; **74 calls to APIs that 0.3.31 already marks @deprecated** (exist, findByIds, RelationCount, string select/relations); official codemod covers about 80%; 6–8 h estimate |
| Backup 1 | [kbss-cvut/termit-ui#942](https://github.com/kbss-cvut/termit-ui/pull/942) | react-router-dom 5 → 7 | GPL-3.0, TypeScript, Vitest with 201 test files, no codemod | 135 tsc errors in 37 files, about 140 call sites, S1874 ≈ 0; 7–10 h |
| Backup 2 | [unraid/api#1523](https://github.com/unraid/api/pull/1523) | @apollo/client 3 → 4 | GPL-2.0, open 516 days, Vitest | 71 tsc errors, 162 @deprecated tags in 3.14, about 60 deprecated calls (grep); needs @vue/apollo-composable 5 **beta**, so a peer-dependency trap; 8–12 h |

- **Fork-only.** The crew runs on a fork pinned to the PR's head commit, so the target can't move under us during the hackathon (if maintainers land it, the fork still holds the frozen state). Nothing is opened or commented upstream.
- **Day-1 measurement, before any build:** run SonarQube CI analysis with dependencies installed on the fork. Confirm the S1874 count (the grep estimate is 74), the tsc error count, that the node:test suite runs, and that the deprecated replacements (`exists`, `findBy({id: In(...)})`, `VirtualColumn`, object `select`/`relations`) exist in 0.3.31. If S1874 comes back under 20, switch the Night 0 counter to tsc errors and say so.

## What changed from v2, and why

| # | Change | Judge fix it answers |
|---|---|---|
| 1 | **Main target is seerr#3660**, named and measured, with two measured backups. express-sharp is dropped. | All 6: "name and measure a bigger, deprecation-heavy repo now" |
| 2 | **Night 0 has real work.** The 74 deprecated calls are fixed on the CURRENT version (0.3.31), where their replacements already exist. The build stays green and SonarQube S1874 goes 74 → 0. Night 1 is left with the true 1.0 breaks: the `sqlite` → `better-sqlite3` driver swap, removed APIs, and the INNER JOIN / null-in-where behaviour changes. | Sonar A, Sonar B, Future AGI A: "Night 0 never runs" |
| 3 | **"Caught by Sonar" ledger as the Sonar headline.** For every Tirion batch, the PR-level issues/search records each issue SonarQube found in Tirion's own diff: rule ID and file:line, OPEN → FIXED after `--resume`, never suppressed. Each night is stamped with project_analyses/create_event and charted with measures/search_history. Headline: "Tirion wrote N batches; SonarQube caught K issues Tirion introduced; K fixed; 0 suppressed." | Sonar A, Sonar B, WeMakeDevs A: "SonarQube is only a stamp" |
| 4 | **Diagnose gives every red reason an owner.** **Lockfile or merge conflict:** seerr#3660 has one, so Tirion rebases and regenerates the lockfile as its own gated batch 0. **Node or CI matrix:** a Tirion batch edits the CI matrix and is gated like any other, or the Refusal desk hands it back as "needs a Node ≥ N decision". **Peer conflict:** refused with the exact package pair (this is why unraid is only Backup 2). | WeMakeDevs B, Sonar B |
| 5 | **The ladder claim is worded honestly.** "Every commit the crew makes carries a Tirion-Session trailer." The bot's own version-bump commit is listed as exempt by name. The ladder audit splits Tirion edits from codemod output that Tirion ran and then reviewed, so codemod lines are not passed off as Tirion's work. | Sonar A, Sonar B, Future AGI A |
| 6 | **Omega handoffs and evals are back.** Foreman → Pinner → Migrator passes work through agent-mailbox claim leases with `ack --evidence-ref`. Lander → human uses a visible requireApproval handoff. Each call site's OLD-pass / NEW-fail / after-pass result is exported as an Omega trajectory eval (recipe 55), with Future AGI traces per batch (FI_API_KEY, content capture off) and replay-compare on Tirion sessions. The run doubles as a cookbook-style recipe: "supervise Tirion with executed verification". | Future AGI A, Future AGI B |
| 7 | **Pin tests are isolated per module.** On seerr, the `sqlite` driver error stops the whole datasource at startup. So pin tests run per file under node:test (`node --test` via tsx, transpile-only) against a fresh in-memory better-sqlite3 database per file. One crash then can't redden every call site at once, and fail-then-pass stays per call site. | WeMakeDevs B, Future AGI B |
| 8 | **Mutation testing fits seerr's runner.** Stryker's command runner wraps `node --test`, scoped to the pinned lines. | Pinner check on a node:test repo |
| 9 | **The database is the safety line.** Seerr stores user data in SQLite or Postgres. The Verifier runs all migrations on a fresh SQLite and a fresh Postgres (docker) and diffs the resulting schemas. Any batch that touches a migration file or changes a schema is refused into the approval inbox, never auto-gated. | New seerr-specific risk |
| 10 | **Free models within limits.** Groq's free tier is about 100 requests and 200K tokens a day (Night Porter fact-check), so local Ollama is the default model for Tirion. Groq is saved for batches that failed twice. Omega is pinned to 1.3.0 (npm; the README still says 1.0.1) and runs in WSL. | Fact-check, free-models rule |

## Crew (Omega)

| Agent | Job | Hand-off | Checkpoint |
|---|---|---|---|
| **Diagnose** (plain code) | Labels each red reason in the bot PR's CI log: lockfile/conflict, node-matrix, peer, call-site. Gives every label an owner (see change 4). | Typed diagnosis → Scout | Diagnosis hash |
| **Scout** (Tirion `--mode plan` + code) | Builds the inventory from tsc errors on 1.1.4, SonarQube S1874 on 0.3.31, grep/AST and the TypeORM 1.0 upgrade guide. Splits Night 0 work (deprecated with a replacement in 0.3.31) from Night 1 work (real 1.0 breaks). Batches of at most about 5 call sites. | plan.json → Foreman | Plan hash, 0 model calls on resume |
| **Foreman** (plain code) | Ledger, maxRunUsd cap, cost meter. Exit 75 retries, exit 143 splits the batch, two failures go to the Refusal desk (dead-letter). | Mailbox claim lease → Pinner | One ledger row per batch state |
| **Pinner** (Tirion subagent) | Writes node:test pin tests per call site, isolated per file. **Night 0:** the test must pass before and after the change on 0.3.31 (behaviour kept). **Night 1:** it must pass on 0.3.31, FAIL on 1.1.4 and later pass. A test already passing on 1.1.4 is logged as "not needed, proven by test". Stryker command-runner mutants must die, or the batch is refused. | Pin receipts + `ack --evidence-ref` → Migrator | Receipts are never re-run on resume |
| **Migrator** (Tirion subagent) | Runs `npx @typeorm/codemod v1` inside a Tirion session, then rewrites the rest by hand per batch. Test files are write-denied. | result-json → Verifier | session_id saved before the call; `tirion --resume` after a kill |
| **Verifier** (code decides, no AI override) | Pin tests pass. Diff guard blocks NOSONAR, eslint-disable, `any`, ts-ignore, deleted or skipped tests and loosened asserts. Migrations are run and schemas diffed on SQLite and Postgres. Then it pushes, waits on ce/activity, and requires new_violations = 0. Each Sonar finding is written to the caught-by-Sonar ledger and sent back via `--resume` with its rule ID, at most 2 rounds. Vortex runs only if `VORTEX=auto` finds it. | Pass → Lander; findings → Migrator; still failing → Refusal desk | Gate JSON + analysisId receipt |
| **Refusal desk** | Logs every shortcut it won't take and every unsafe batch (schema change, behaviour change, peer lock), filed with file:line and rule ID. | → Herald | Idempotent row per refusal |
| **Lander** | Full tsc = 0, node:test green, gate OK on the one stacked PR, Tirion-Session CI check passes. Then a visible requireApproval handoff to the human; it merges once, on the fork. | → human inbox | Keyed, so no double PRs |
| **Herald** | Writes the morning report from receipts, the gate API, trajectory evals and FI spans only. Saves lessons for the next night. | Discord embed + runs/<night>/morning-report.md | Once per night epoch |

## Counters (all start from measured values, never placeholders)
- **Night 0:** S1874 74 → 0 on 0.3.31, build green throughout.
- **Night 1:** tsc errors 83 → 0, failing pin tests N → 0, new_violations at 0 per batch.
- **Every batch:** caught by Sonar K, K fixed, 0 suppressed.
- **Durability:** 0 re-paid Tirion calls and 0 duplicate PRs after 3 random kills.
- **Ladder:** every crew commit carries a Tirion trailer (bot commit exempt, listed); codemod lines vs Tirion lines shown separately.

## Demo (3 min)
1. **0:00–0:15:** seerr's real Renovate PR, "open 48 days", red with 83 type errors.
2. **0:15–0:45:** Night 0: SonarQube S1874 74 → 0 sparkline on the green current version.
3. **0:45–1:15:** fail-then-pass on one call site (`exist()` → `exists()`): green on 0.3, red on 1.1, green after Tirion.
4. **1:15–1:40:** the caught-by-Sonar ledger: one real issue Tirion introduced, OPEN → FIXED via `--resume`.
5. **1:40–2:15:** pull the plug: `kill -9` mid-batch, `./resume.sh`, SKIP lines (0 model calls), `tirion --resume`, the cost meter doesn't jump.
6. **2:15–2:35:** the honest beat: a migration-touching batch refused into the approval inbox, or the diff guard blocking an eslint-disable.
7. **2:35–3:00:** morning report, then the human clicks approve.

## Morning report (shape only; real values come from the ledger)
"Crew refused to: change 1 migration without you, add 1 eslint-disable." / "Night 0: 74 deprecated TypeORM calls → 0 (S1874), build green." / "Night 1: 83 type errors → 0; 41 call sites proven broken on 1.0 and fixed (red → green); 6 not needed (proven by test); 3 refused (behaviour change: file:line)." / "SonarQube caught 5 issues in Tirion's own code, 5 fixed, 0 suppressed." / "Killed twice, resumed twice, 0 calls re-paid." / "Cost $0.00 (Ollama local + Groq free)." / "Ladder: 58 crew commits, 58 with Tirion trailers; bot commit exempt." Every line links to its receipt.

## Risks still open
- The hackathon (Dec 17–23) runs while seerr maintainers might land or close #3660. The frozen fork keeps the run honest. Say so in the README.
- Pin tests on 0.3.31 may lock in existing bugs. Suspicious ones go to the approval inbox.
- If the official codemod does most of the work, the night thins out. The behaviour-change audit (INNER JOIN, null-in-where) and the driver swap are the real hand work. Re-measure on day 1.
- Local Ollama models may struggle on entity rewrites (Warden reports about 1 in 3 multi-file runs collapsing). Small batches plus a Groq fallback for batches that failed twice.
- Whether Vortex Verify/Solve fire under `--prompt` is unknown, and Vortex isn't on the free plan. The CI-scan gate is the authority either way.
- Skim readers may still file it as "dependency night watch". Line 1 says migrate, never bump.
