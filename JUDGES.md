# Landing Crew in two minutes

A dependency bot opened [seerr #3660](https://github.com/seerr-team/seerr/pull/3660). The version bump left 76 TypeScript errors. Even after a build compiled, the app gave users the wrong answer. Landing Crew compares old and new behavior, repairs changes in a fork and leaves the merge to a person.

**[Replay the night](https://dakshhhhh-ops.github.io/landing-crew/)** · **[Watch the film · 2:55](https://youtu.be/6ndPotyeu_Y)** · **[Open the morning report](https://dakshhhhh-ops.github.io/landing-crew/certificate/)** · [Fork PR #5](https://github.com/Dakshhhhh-ops/seerr/pull/5) · [SonarQube on main](https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_landing-crew)

| Time | Inspect | What to look for |
|---|---|---|
| 0–30s | [Recorded flight path](https://dakshhhhh-ops.github.io/landing-crew/#main) | Pick 20:27 IST. The Verifier sends a repair back because its lines lack tests. At 21:01 the behavior report still says NOT READY. |
| 30–60s | [The user-visible bug](docs/behaviour-findings.md#the-blocklist-regression) | A duplicate blocklist request changed from 412 to 409. [This change](https://github.com/Dakshhhhh-ops/seerr/commit/cfc93f287533e13ea1570110e466fff1f24ccd8d) restored the original answer. |
| 60–90s | [A separate repair run](docs/scoring/integration.md) | SonarQube failed the PR. Omega sent the finding to the same Tirion session. Coverage went from 52.9% to 94.4% in 4m 26s. Five other batches were reverted. |
| 90–120s | [Review the final commit](https://dakshhhhh-ops.github.io/landing-crew/certificate/#briefing) | 378 tests passed. A human removed an unsafe setting first. Check the missed permission bug and untested Postgres path before deciding. |

**Explore further.** [Try the recorded request](https://dakshhhhh-ops.github.io/landing-crew/walkthrough.html#bench) · [Replay three nights together](https://dakshhhhh-ops.github.io/landing-crew/walkthrough.html#runs) · [Compare morning decisions](https://dakshhhhh-ops.github.io/landing-crew/morning/) · [Preview your own upgrade](packages/scan/README.md)

## Verify without a model or account

Use Node 24 and Git. Only installation and cloning need network access.

```sh
git clone https://github.com/Dakshhhhh-ops/landing-crew.git
cd landing-crew
npm ci --ignore-scripts
npm run judge-verify
```

Expect three PASS lines. The checks recount seven claims, inspect public Omega records and replay the 16 Shift 8 batches against the checkpoint. Private worker sessions stay encrypted. A SKIPPED line means a required file or dependency is missing. [Commands, expected results and limits](docs/experiments.md).

**Pull the plug.** Run `npm run plug-test` separately. It takes minutes and kills local fixture processes with a stand-in for Tirion. Compare with the [real interruption](runs/night2/log.jsonl#L18-L21) and [recovery timeline](docs/recovery-evidence.md).

**Unattended work.** The [first six hours](runs/shift2/night-shift.log#L76-L346) sit inside an 8h 04m window. [Shift 9](runs/shift9/README.md) ran independently for 6h 30m. The final corrections to the upgrade were supervised.

[Official scorecard mapped to evidence](docs/scoring/README.md) · [Tech stack](docs/tech-stack.md) · [Engineering journal](docs/build-journal.md) · [Log index](runs/README.md)
