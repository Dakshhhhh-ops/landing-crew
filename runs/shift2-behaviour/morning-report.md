# NOT READY: 1 batch refused; 3 behaviour differences unresolved

Landing Crew morning report for `shift2-behaviour`, package `typeorm`. 2 of 3 batches landed. Base [`2cdbfcd`](<https://github.com/Dakshhhhh-ops/seerr/commit/2cdbfcd>), head [`cfc93f28`](<https://github.com/Dakshhhhh-ops/seerr/commit/cfc93f287533e13ea1570110e466fff1f24ccd8d>).

## Needs your decision
- [ ] b03: is the new behaviour of `request-approve-without-tvdb-id` acceptable?
- [ ] `issue-create-without-mediaId` (`server/routes/issue.ts:117`): Before the upgrade this filed the issue on the first media item, which was already a bug. Should it now be a 400?
- [ ] `jellyfin-link-without-username` (`server/routes/user/usersettings.ts:398`): Before the upgrade a missing username matched some other linked user. Should it now be a 400?
- [ ] b03: try again, or migrate by hand?
- [ ] b01: landed without a test run (no related tests). Review these by hand.

## Landed
- **b01** [`587f85e1`](<https://github.com/Dakshhhhh-ops/seerr/commit/587f85e1abbb7383e368410ac32c9a2a13c8857a>): 1 behaviour change in `server/routes/settings/discover.ts`. Tirion session `sess_f692b7401c6eded6`.<br>TypeScript errors: 0, behaviour changes left: 0, tests: **not tested** (`no related tests`), SonarQube: passed, behaviour: 1 check
- **b02** [`cfc93f28`](<https://github.com/Dakshhhhh-ops/seerr/commit/cfc93f287533e13ea1570110e466fff1f24ccd8d>): 1 behaviour change in `server/routes/blocklist.ts`. Tirion session `sess_1c07d4adfe63b6ae`.<br>TypeScript errors: 0, behaviour changes left: 0, tests: passed (1 file), SonarQube: passed, behaviour: 1 check

## Not landed
- **Refused** b03 (2 behaviour changes): Tirion failed with exit 1, no error text recorded; `still broken: server/subscriber/MediaRequestSubscriber.ts:663 request-approve-without-tvdb-id: The call behaves differently after the upgrade. Before the upgrad...`.

<details><summary>Files and Tirion sessions</summary>

- b03: `server/routes/user/index.ts`, `server/subscriber/MediaRequestSubscriber.ts`; Tirion session `sess_8cc4e5741d920819`

</details>

## Behaviour differences
6 checks recorded, 6 different or incomplete, 3 unresolved.

- b01 `slider-create-without-id` (`loud`), used in `server/routes/settings/discover.ts:19`: fixed<br>old `result.status = 200; result.body = [{"type":3,"title":"mine","data":"1","enabled":true}]; state.discover_slider.2 = {"id":3,"type":3,"order":0,"isBuiltIn":0,"en...`, upgraded `result.status = 500; result.body = {"message":"Undefined value encountered in property 'DiscoverSlider.id' of a where condition. Set 'invalidWhereValuesBehavior...`, patched `result.status = 200; result.body = [{"type":3,"title":"mine","data":"1","enabled":true}]; state.discover_slider.2 = {"id":3,"type":3,"order":0,"isBuiltIn":0,"en...`
- b02 `blocklist-add-duplicate` (`silent`), used in `server/routes/blocklist.ts:145`: fixed<br>old `result.status = 412; result.body.message = "Item already blocklisted"`, upgraded `result.status = 409; result.body.message = "Something wrong"`, patched `result.status = 412; result.body.message = "Item already blocklisted"`
- b03 `user-delete` (`silent`), used in `server/routes/user/index.ts:658`: fixed<br>old `result.body.requests.0.seasons.0.id = 2`, upgraded `result.body.requests.0.seasons.0.id = missing`, patched `result.body.requests.0.seasons.0.id = 2`
- b03 `request-approve-without-tvdb-id` (`silent`), used in `server/subscriber/MediaRequestSubscriber.ts:663`: **not fixed**<br>old `result.body.seasons.0.id = 2`, upgraded `result.body.seasons.0.id = missing`, patched `result.body.seasons.0.id = missing`
- plan `issue-create-without-mediaId` (`loud`), used in `server/routes/issue.ts:117`: **not fixed**<br>old `result.status = 201; result.body.createdBy = {"permissions":2,"warnings":[],"id":1,"email":"u1@x.dev","plexUsername":null,"jellyfinUsername":null,"username":"Ad...`, upgraded `result.status = 500; result.body.createdBy = missing; result.body.issueType = missing; result.body.problemSeason = missing; result.body.problemEpisode = missing...`, patched `not measured`

<details><summary>1 more differences</summary>

- plan `jellyfin-link-without-username` (`loud`), used in `server/routes/user/usersettings.ts:398`: **not fixed**<br>old `result.status = 422; result.body.message = "The specified account is already linked to a Seerr user"`, upgraded `result.status = 500; result.body.message = "Undefined value encountered in property 'User.jellyfinUsername' of a where condition. Set 'invalidWhereValuesBehavio...`, patched `not measured`

</details>

## Quality gate (SonarQube)
- b01: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)
- b02: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=5>)

## Before and after
| | Before | After |
|---|---|---|
| Planned behaviour changes | 4 | 2 |
| TypeScript errors | not measured | 0 (at b02, the last commit) |
| Full test suite | not measured | passed |

## The night
- Start: 2026-12-20 14:41 UTC. Last event: 2026-12-20 15:31 UTC.
- Unattended work: **50 min 5 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 3. Extra attempts: 4. Model switches: 0.
- Tirion tokens: 1,695,086, all attempts.
- b02: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)
- b03: `gpt-6-luna` (`incomplete`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`incomplete`)

## Handoffs
23 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-20 14:41 scout -> migrator b01: `1 behaviour change in 1 file`
- 12-20 14:41 scout -> migrator b02: `1 behaviour change in 1 file`
- 12-20 14:41 scout -> migrator b03: `2 behaviour changes in 2 files`
- 12-20 14:43 migrator -> verifier b01: `1 file changed`
- 12-20 14:46 verifier -> lander b01: `checks passed, no related tests`
- 12-20 14:47 lander -> gate b01: `commit 587f85e1`
- 12-20 14:52 gate -> herald b01: `SonarQube gate passed, 0 issues`
- 12-20 14:55 migrator -> verifier b02: `1 file changed`
- 12-20 14:57 verifier -> migrator b02: `1 check failed: no test runs these changed lines: server/routes/blocklist.ts:31, server/routes/blocklist.ts:32, server/routes/blocklist.ts:33, server/routes/blo...`
- 12-20 15:01 migrator -> verifier b02: `repair 1 done`
- 12-20 15:03 verifier -> migrator b02: `1 check failed: no test runs these changed lines: server/routes/blocklist.ts:156, server/routes/blocklist.ts:157, server/routes/blocklist.ts:158, server/routes/...`
- 12-20 15:04 migrator -> verifier b02: `repair 2 done`
- 12-20 15:06 verifier -> lander b02: `checks passed, 1 test file run`
- 12-20 15:07 lander -> gate b02: `commit cfc93f28`
- 12-20 15:11 gate -> herald b02: `SonarQube gate passed, 0 issues`
- 12-20 15:14 migrator -> verifier b03: `2 files changed`
- 12-20 15:15 verifier -> migrator b03: `3 checks failed: tsc: 2 errors: server/routes/user/index.ts(659,9): error TS2769: No overload matches this call. | server/subscriber/MediaRequestSubscriber.ts(6...`
- 12-20 15:16 migrator -> verifier b03: `repair 1 done`
- 12-20 15:16 verifier -> migrator b03: `1 check failed: still broken: server/subscriber/MediaRequestSubscriber.ts:663 request-approve-without-tvdb-id: The call behaves differently after the upgrade. B...`
- 12-20 15:19 migrator -> verifier b03: `repair 2 done`

<details><summary>3 more handoffs</summary>

- 12-20 15:20 verifier -> lander b03: `refused after 2 repairs, 1 check failed: still broken: server/subscriber/MediaRequestSubscriber.ts:663 request-approve-without-tvdb-id: The call behaves differe...`
- 12-20 15:20 lander -> herald b03: `refused, nothing committed: still broken: server/subscriber/MediaRequestSubscriber.ts:663 request-approve-without-tvdb-id: The call behaves differently after th...`
- 12-20 15:31 herald -> human: `NOT READY: 2 of 3 batches landed, 1 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
