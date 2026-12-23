# How the crew works

The roles, the handoffs, the limits, and the options for a night of your own.

## The crew

The roles work in one durable [Omega](https://github.com/future-agi/omega) workflow and share one durable Omega mailbox. [Tirion](https://www.tirioncode.com/) is the only model in the crew and the only thing that edits the target's code. The other roles are plain code.

The picture is [in the README](../README.md#landing-crew).

| Role | What it does |
|---|---|
| Scout | Finds work with the target's own type checker: deprecated uses before the upgrade, compile errors after it, then scenarios that behave differently, then bugs SonarQube already reports. It sees deprecated type aliases that SonarQube rule S1874 does not (72 uses against 8 expected in seerr). |
| Migrator | Sends one small batch to `tirion --prompt`. Its session id is saved as soon as Tirion prints it. |
| Verifier | Checks that only allowed files changed and that nothing was silenced (`eslint-disable`, `@ts-ignore`, `NOSONAR`, `any`, skipped tests, TypeORM's check for missing search values). Then it runs `tsc`, ESLint, the Scout again, and every test that imports a changed file. If more than 20% of the changed lines are not run by any test, Tirion has to add one. |
| Lander | One commit per batch, with the Tirion session id in the message. |
| Gate | Scans the PR with SonarQube. Findings go back to the same Tirion session and the result is scanned again, at most twice; up to four times when untested code is all that is left and the last repair raised the coverage. A batch that still fails is reverted. A scan that does not finish is repeated, 3 scans at most; then the night stops instead of counting it as passed. |
| Herald | Writes the [morning report](#the-morning-report) from the logs. Fixed rules decide the verdict. |

### Handoffs

Work moves between roles as deliveries in the mailbox, including what is sent back for repair and the last handoff to a person. A role has to claim and acknowledge a delivery before it starts, and its answer is the next delivery. Each one carries the batch, the Tirion session, and the evidence: commit, failed checks or SonarQube issue keys. In the log it is one line, here from [sonar-judge2](../runs/sonar-judge2/log.jsonl):

```
handoff gate -> migrator b02: 0 SonarQube issues, failed condition new_coverage 30.0 (limit 80)
```

The id of an answer follows from the id it answers, so a restarted night can see which work is already done and never sends, commits or pays for it twice. The morning report ends with the whole chain. To take over a night: `node crew/handoffs.mjs accept runs/<night>`.

## What keeps it safe to leave alone

- **Spending:** a hard cap for the whole project ($3 here; it was $2 until 20 December). The worst case is reserved before each paid call, and a crashed call keeps its reservation.
- **Quota:** when a model runs out, the next one takes over. If none is left, the batch is deferred and the same command picks it up later.
- **Limits:** capped model requests, time, crashes and repairs for each batch.
- **Scope:** a batch may edit only its own files. Your repo's scripts never see the crew's keys.
- **No merging:** it opens a PR inside your fork and stops. A person reviews and merges.
- **No hiding:** it has no code that can accept, mute or close a SonarQube issue, or change a gate.

### Bad patches it refuses

A model can make checks go quiet instead of fixing the code. [`crew/cheats.test.mjs`](../crew/cheats.test.mjs) tries eleven ways to do that. A stand-in for Tirion makes the right migration, adds one bad edit and repeats it on every repair. The real Scout, Verifier and Lander do the rest. Each one must be refused with nothing committed, and the same migration without a bad edit must land.

| A patch that... | Refused by |
|---|---|
| silences the linter, the compiler or SonarQube, or casts to `any` | diff guard |
| switches a test off with `.skip` | diff guard |
| turns off TypeORM's check for missing search values | diff guard |
| deletes an assertion from an existing test | test check |
| deletes a test file | test check |
| edits a file it was not given | scope check |
| leaves a type error | TypeScript |
| changes nothing and says it is done | empty-change check |

These are the cheats we know of. For bugs that hide better, see the [ten planted bugs](finishing-the-upgrade.md#ten-planted-bugs-7-caught), where three got through.

## The morning report

The first line is a verdict: `READY FOR REVIEW`, `NOT READY` or `NOTHING LANDED`, with the reason. Next come the time and cost and three boxes: **Proven**, **Not proven** and **Your decision**. Then what landed, what did not and why, behaviour differences, gate results, and how long it really worked. Anything not measured says "not measured". With `DISCORD_WEBHOOK_URL` set, the boxes are also sent to a Discord channel. The shift2 reports were written before the boxes existed.

[The comic of the deprecations night](../runs/shift2-deprecations/morning-comic.svg) is drawn by code from the real handoffs, one panel per batch. The [behaviour night](../runs/shift2-behaviour/morning-comic.svg) shows a refused batch. The comic was added after the 6-hour run, so these two were drawn later from the same logs.

An honest bad one: [night0](../runs/night0/morning-report.md), where the free model quota ran out.

## A whole shift

[crew/shift.mjs](../crew/shift.mjs) runs these phases one after another. The seerr shift is [shifts/shift2.json](../shifts/shift2.json).

1. **Deprecations**, on the old TypeORM version, where the app still works.
2. **Bump** to TypeORM 1.1.4 and the new driver.
3. **Compile errors** that are left.
4. **Behaviour**: scenarios that answer differently than before.
5. **SonarQube bugs** that were already in the server code: 47, of which 42 are promises whose failure nobody handles.

A watchdog keeps it going:

```bash
node --env-file=.env crew/watchdog.mjs shifts/<shift>.json runs/<shift>
```

If the shift ends before it is done, [crew/watchdog.mjs](../crew/watchdog.mjs) writes the reason to the log and runs the same command again after 30 seconds, then 60, 120 and so on, at most 5 times in a row. When the internet is down the crew checks every 30 seconds and goes on once it is back; that time is not counted as work. Locks make sure that a shift, or two nights in one checkout, never run twice at once. The watchdog dies with the terminal that started it, so use one that stays open.

## Options for a night

### Your own night

You need Node 24, git, the [GitHub CLI](https://cli.github.com/) (signed in) and [Tirion](https://www.tirioncode.com/) 0.5 or later. For a night on your own fork, checked out at `work/<repo>` with its dependencies installed:

```bash
git clone https://github.com/Dakshhhhh-ops/landing-crew && cd landing-crew
npm ci && npm test     # no keys needed
cp .env.example .env   # add your keys
node --env-file=.env crew/night.mjs \
  --repo work/seerr --night night1 --pkg typeorm --tsconfig server/tsconfig.json \
  --tsc "pnpm -s typecheck:server" --lint "pnpm -s exec eslint" --test "pnpm -s test" \
  --pr-repo <you>/<fork> --pr-base develop --push-remote fork
```

- It uses the free Gemini Flash tier by default. `--config-set luna` picks a paid Tirion config set, under the cap.
- Without `--pr-repo` nothing is pushed and the report says that the gate did not run.
- `--coverage-judge sonarqube` leaves the coverage rule to SonarQube. A gate that fails on coverage alone then also goes back to Tirion.
- Tell SonarQube which files are tests, or it counts them as product code: [docs/sonarqube-setup.md](sonarqube-setup.md).
- `npm run costs -- runs/<night>` shows what a night cost. `node crew/journey.mjs runs/<night>` writes the path of each issue through the crew ([example](journeys/shift2-behaviour.md)).
- To leave it running overnight: [docs/run-overnight.md](run-overnight.md).
- Another package needs a short replacement guide in [crew/migrations/](../crew/migrations/). All other options are at the top of [crew/night.mjs](../crew/night.mjs).

## Checks you can run

These checks need no model credentials. The public replay skips the encrypted worker sessions. On the original machine, omit `--journal-only` to include them.

```bash
npm run judge-verify                         # the next three in one go
npm run check-claims                         # the README's main numbers against the logs
npm run verify                               # what each published night recorded, read with Omega's own stores
npm run replay -- runs/shift8-sonar-bugs --journal-only   # compare public steps with the checkpoint
npm run judge-verify -- --full               # also preflight (seconds) and plug-test (minutes)
npm test                                     # a minute or two
npm run test:all                             # every night scenario, several minutes
```

## Limits, in full

- Only TypeScript repos. Only the seerr upgrade is finished; [two nights on a second project](second-target.md) landed nothing.
- The behaviour scenarios were written for seerr by hand. Another repo needs its own.
- Behaviour was compared on SQLite, not Postgres.
- The night cannot tell yet when Tirion commits its own work, which our prompt forbids. We reported some of those runs [to the Tirion team](https://github.com/tirioncode/tirion/discussions/8#discussioncomment-20656100) as "no file changed", and that was wrong. From our logs they found the cause, a fault in Tirion's own reminder, and said the fix comes with the next release.
- AI tools that fix breaking upgrades already exist. In the docs we read (GitLab Duo, GitHub's agents, AWS Transform, bumpgen), we did not find one that compares old and new behaviour.
