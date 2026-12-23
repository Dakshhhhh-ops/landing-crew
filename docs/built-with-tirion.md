# Built with Tirion

What Tirion wrote, what it did not, and where to check. Tirion is the only model inside the crew, so every seerr fix came from it. This page is about the crew's own code as well.

## seerr's upgrade

Tirion made the fixes that landed on [the upgrade branch](https://github.com/Dakshhhhh-ops/seerr/pull/5). Each batch in [runs/](../runs/) names its session, and [journeys](journeys/) follow issues from the session to the commit. One setting it had added was removed by hand (`8a328633`).

## Landing Crew's own code

Until 21 December 2026 we have no Tirion records for this repository, so treat that code as not written by Tirion. From then on Tirion made these changes. Each record holds the prompt, the model, the session id and the result. A person or Claude Code wrote the prompts, reviewed the results and committed them, sometimes after small edits. The model behind Tirion is in each record. Since 22 December that is mostly Claude Opus 5.5 on Daksh's own Claude plan, which Tirion supports as a provider.

| Change | Files | Tirion session | Commit |
|---|---|---|---|
| Three boxes, time and cost at the top of the morning report | `crew/report.mjs`, `crew/costs.mjs` | [report-boxes](../runs/tirion-build/report-boxes.json) | `6f4ffb0` |
| Send the report's key points to Discord | `crew/discord.mjs` | [discord](../runs/tirion-build/discord.json), [2](../runs/tirion-build/discord-2.json) | `4a10500`, `f877572` |
| The two old bugs must answer 400 | `crew/behaviour/` | [decided-scenarios](../runs/tirion-build/decided-scenarios.json), [2](../runs/tirion-build/decided-scenarios-2.json) | `53d2b6a` |
| Scan again when a SonarQube scan never finishes | `crew/night.mjs` | [unfinished-scan](../runs/tirion-build/unfinished-scan.json), [2](../runs/tirion-build/unfinished-scan-2.json) | `b00d80c` |
| Open a filled 0.3 database with 1.1 and compare it | `crew/behaviour/database-check.mjs` | [database-check](../runs/tirion-build/database-check.json) | `6739687` |
| Explain `cascade: true` in TypeORM 1.x to the Migrator | `crew/behaviour/scenarios.cjs` | [cascade-hint](../runs/tirion-build/cascade-hint.json), [2](../runs/tirion-build/cascade-hint-2.json) | `73317fa` |
| Plant ten bugs and record what catches them | `evaluation/planted-bugs.mjs` | [planted-bugs](../runs/tirion-build/planted-bugs.json), [2](../runs/tirion-build/planted-bugs-2.json), [3](../runs/tirion-build/planted-bugs-3.json), [4](../runs/tirion-build/planted-bugs-4.json), [rerun fix](../runs/tirion-build/planted-rmsync.json) | `708bfae`, `d9a881c` |
| Recognise a model account with no credit left | `crew/providers.mjs` | [no-credit](../runs/tirion-build/no-credit.json), [2](../runs/tirion-build/no-credit-2.json) | `683e024` |
| Fix what SonarQube rejected on PR #1 | `evaluation/`, `crew/behaviour/` | [own-gate](../runs/tirion-build/own-gate.json) | `9eb90da` |
| Refuse a patch that turns off TypeORM's safety check | `crew/night.mjs` | [guard](../runs/tirion-build/guard.json) | `de36dc6` |
| Never commit a staged line the Verifier did not see | `crew/night.mjs` | [staged](../runs/tirion-build/staged.json), [2](../runs/tirion-build/staged-2.json), [3](../runs/tirion-build/staged-3.json) | `4acf029`, `4013e8c`, `a0e8471` |
| Take apart a commit Tirion made during a repair | `crew/night.mjs` | [gate-self-commit](../runs/tirion-build/gate-self-commit.json) | `afc7662` |
| Allow a second repair after the Verifier refuses the first | `crew/sonar-gate.mjs` | [gate-second-try](../runs/tirion-build/gate-second-try.json), [2](../runs/tirion-build/gate-second-try-2.json) | `579a37d` |
| Name the uncovered lines in a repair request | `crew/sonar-gate.mjs` | [name-uncovered](../runs/tirion-build/name-uncovered.json) | `fb141ea` |
| Do not count a repair as a repeated commit | `crew/report.mjs` | [double-commit](../runs/tirion-build/double-commit.json) | `b9e2949` |
| Tell Tirion never to undo things with git | `crew/night.mjs` | [no-git-undo](../runs/tirion-build/no-git-undo.json), [2](../runs/tirion-build/no-git-undo-2.json) | `cefddcb` |
| Use OpenRouter's free models | `crew/providers.mjs` | [openrouter-free](../runs/tirion-build/openrouter-free.json) | `cefe296` |
| Kill the plug test only once there is a session to resume | `crew/night.test.mjs` | [plug-race](../runs/tirion-build/plug-race.json) | `3e13ed7` |
| Fix what SonarQube rejected on PR #14 | `crew/test-fixture/cheat-tirion.mjs` | [cheats-s4036](../runs/tirion-build/cheats-s4036.json) | `3b19897` |
| The Skeptic as a role in the night | `crew/night.mjs`, `crew/report.mjs`, `crew/handoffs.mjs` | [skeptic-night](../runs/tirion-build/skeptic-night.json) | `7d60e76` |
| Fix what SonarQube rejected on PR #26 | `crew/night.mjs` | [skeptic-gate](../runs/tirion-build/skeptic-gate.json) | `1cb9131` |
| Fix the test that failed on GitHub in PR #26: a fresh clone has no `work/` | `crew/paths.cjs`, `crew/behaviour/`, `crew/night.mjs` | [skeptic-ci](../runs/tirion-build/skeptic-ci.json) | `2986aa7` |
| A file per behaviour difference that a person can check alone | `crew/reproduce.mjs`, `crew/report.mjs`, `crew/behaviour/` | [reproduce](../runs/tirion-build/reproduce.json) | `33ccd47` |
| Refuse a cast through `unknown` and a new test that checks nothing | `crew/guards.mjs`, `crew/behaviour/scenarios.cjs` | [last-guards](../runs/tirion-build/last-guards.json) | `7b62ba7` |
| Run failed tests again, on the old code too, and never blame a stopped test on the change | `crew/limit.mjs`, `crew/night.mjs`, `crew/report.mjs` | [unstable-tests](../runs/tirion-build/unstable-tests.json), [join](../runs/tirion-build/join.json) | `0743e08`, `fb425e9` |
| Fix what SonarQube rejected on PR #29 | `crew/limit.mjs`, `crew/limit-worker.mjs`, `crew/night.mjs` | [limit-fix](../runs/tirion-build/limit-fix.json) | `f72d139` |
| Killed between a commit, push, pull request or revert and its record: find it, never do it twice | `crew/night.mjs`, `crew/reconcile.test.mjs` | [reconcile](../runs/tirion-build/reconcile.json) | `aff4c01` |
| Prove that a revert killed before its commit is cleared on the next start | `crew/reconcile.test.mjs` | [half-revert](../runs/tirion-build/half-revert.json) | `f96535f` |
| Map what an upgrade can reach, and which routes no scenario checks | `crew/impact.mjs` | [impact](../runs/tirion-build/impact.json) | `b9014a3` |
| 'Not checked' in the morning report: routes the night's changes reach that no scenario checks | `crew/report.mjs`, `crew/impact.mjs`, `crew/night.mjs` | [risk](../runs/tirion-build/risk.json), [2](../runs/tirion-build/risk-2.json) | `573fb08` |
| One Omega proof receipt per finished batch, checked against journals and git | `crew/night.mjs`, `evaluation/check-claims.mjs` | [receipts](../runs/tirion-build/receipts.json) | `3cec8cd` |
| Fix what SonarQube rejected on PR #33 | `evaluation/check-claims.mjs` | [receipts-sonar](../runs/tirion-build/receipts-sonar.json) | `dd1416a` |
| Tirion reads SonarQube's rules and issues through its MCP server, and the night records whether it did | `crew/sonar-gate.mjs`, `crew/night.mjs`, `crew/report.mjs` | [sonar-mcp](../runs/tirion-build/sonar-mcp.json), [2](../runs/tirion-build/sonar-mcp-2.json) | `378474e` |
| Clear a stale git lock, and never go on after a failed rollback (found in shift 5) | `crew/night.mjs`, `crew/git-lock.test.mjs` | [stale-lock](../runs/tirion-build/stale-lock.json) | `a542e15` |
| Give a repair to the next model when its model cannot take it (found in shifts 6 and 7) | `crew/night.mjs`, `crew/night.test.mjs` | [repair-fallback](../runs/tirion-build/repair-fallback.json) | `9b31057` |
| Ask Omega before every commit, push, pull request and revert, keep the answers in a chained audit log, mask keys in the log, and `npm run verify` | `crew/permissions.mjs`, `crew/night.mjs`, `evaluation/verify.mjs` | [omega-audit](../runs/tirion-build/omega-audit.json) | `b19a2cb` |
| Lease a batch's files to its worker, check the change against the lease, and take a rejected batch out through Omega's compensation | `crew/night.mjs` | [omega-lease](../runs/tirion-build/omega-lease.json) | `c4ce966` |
| Keep a lesson for each batch a night gave up on, and show it to Tirion as fenced data the next time that file comes up | `crew/memory.mjs`, `crew/night.mjs`, `crew/report.mjs` | [omega-memory](../runs/tirion-build/omega-memory.json) | `b66c62f` |
| A lesson saved just before a kill still gets its one log line, so the report counts it | `crew/memory.mjs` | [omega-memory-ci](../runs/tirion-build/omega-memory-ci.json) | `56832e6` |
| Report a file outside the lease next to every other reason, and never call a batch taken out while one of its commits is still there | `crew/night.mjs` | [omega-lease-ci](../runs/tirion-build/omega-lease-ci.json) | `4a4bd5b` |
| Fix what SonarQube rejected on PR #42 | `crew/permissions.mjs` | [omega-audit-sonar](../runs/tirion-build/omega-audit-sonar.json) | `ef89102` |
| Replay a night from Omega's journal and compare its worker sessions, export its trace as standard spans, and play a small night through Omega's eval runner before a shift | `evaluation/replay.mjs`, `evaluation/preflight.mjs` | [omega-replay](../runs/tirion-build/omega-replay.json) | `9752614` |
| Stop starting Tirion when the night's token budget is reached, counted in Omega's spend ledger, and mask keys in the trace | `crew/budget.mjs`, `crew/night.mjs`, `crew/trace.mjs`, `crew/report.mjs` | [omega-budget](../runs/tirion-build/omega-budget.json) | `c503956` |
| Fix what SonarQube rejected on PR #47, and make its restart test read the check made after the restart | `crew/budget.mjs` | [omega-budget-ci](../runs/tirion-build/omega-budget-ci.json) | `3184092` |
| Report a file outside the lease once, and expect the lease's reason in the cheats test | `crew/night.mjs`, `crew/cheats.test.mjs` | [omega-lease-cheat](../runs/tirion-build/omega-lease-cheat.json) | `50fcb3a` |
| Count the SonarQube refusals of three more published nights, link each pass next to its refusal, and fail a test when a night is left out | `crew/certificate.mjs` | [cert-judged](../runs/tirion-build/cert-judged.json) | `2992ad0` |
| A model that keeps failing is tried last; a refusal reaches Tirion as Omega's unverified handoff | `crew/model-health.mjs`, `crew/repair-prompt.mjs`, `crew/night.mjs` | [omega-health](../runs/tirion-build/omega-health.json) | `840cd57` |
| One command runs the checks a judge needs, with a PASS or FAIL line for each | `evaluation/judge-verify.mjs` | [judge-verify](../runs/tirion-build/judge-verify.json) | `3501036` |
| Every new test must check something itself; always-true checks do not count | `crew/guards.mjs`, `crew/night.mjs` | [weak-tests](../runs/tirion-build/weak-tests.json) | `05f219d` |
| A change that takes out a sign-in, permission or owner check is refused | `crew/guards.mjs` | [access-guard](../runs/tirion-build/access-guard.json) | `804a246` |
| The kill tests run about four times as fast on a slow laptop | `crew/limit.mjs` | [fast-kill-tests](../runs/tirion-build/fast-kill-tests.json) | `6c6b182` |
| Morning report: one paragraph, at most three things to do first, the night hour by hour, plain reasons, folded lists | crew/report.mjs, crew/report-first.mjs, crew/report-timeline.mjs, crew/report-text.mjs, crew/report-again.mjs | [better-report](../runs/tirion-build/better-report.json) | `d8dc475` |
| A shift can stop after a set number of hours, and its night still writes the morning report | `crew/stop-time.mjs`, `crew/shift.mjs`, `crew/night.mjs`, `crew/report.mjs` | [stop-after](../runs/tirion-build/stop-after.json) | `d550ff5` |
| A run in which Tirion committed its own work counted as no change in the model health; three SonarQube issues | `crew/night.mjs`, `crew/sonar-gate.mjs`, `crew/certificate-page.mjs` | [last-polish](../runs/tirion-build/last-polish.json) | `48912c4` |

`changed` in a record is what git listed right after the session. It is empty when nothing was left uncommitted in that copy of the repository, so check the commit as well.

## Tried with Tirion, then written by hand

| File | What was wrong with Tirion's version |
|---|---|
| `crew/cheats.test.mjs` | Its stand-in printed the expected refusals. The real Verifier never ran ([record](../runs/tirion-build/cheats.json)). |
| `evaluation/check-claims.mjs` | It compared nothing ([record](../runs/tirion-build/check-claims.json)). |

Claude Code wrote both. It also wrote most of the code from before 21 December and the docs.

It also wrote the benchmark of 22 December and what the benchmark showed was missing: `evaluation/faults.json` and its runner, `crew/guards.mjs`, its tests, and 13 scenarios in `crew/behaviour/scenarios.cjs`. Tirion did not take part in those.

## How much of it, counted

Counted from git on 23 December 2026, 17:55 IST, on `main` after PR #55. A commit counts as Tirion's if it is in the first table above, small edits by others included. Lines on `main` are counted with `git blame` over every `.js`, `.mjs` and `.cjs` file outside `docs/`; the same count gave 1,122 of 7,063 (16%) at `c06fb0d` and 2,687 of 9,044 (30%) after PR #31.

| Code | Tirion | Everyone else |
|---|---|---|
| seerr's upgrade, `.ts` lines added on the branch | 2,080 | 0, and 15 lines removed by hand |
| Landing Crew, `.js` lines on `main` today, tests included | 5,408 of 11,654 (46%) | 6,246 (54%) |
| Landing Crew, `.js` lines added since 21 December | 5,606 in 55 commits | 3,475 in 34 commits, none of them after 01:00 IST on 22 December except a 1-line fixture fix and a merge |

Until 22 December the README said that Tirion wrote most of the changes to Landing Crew since 21 December. That was wrong.
