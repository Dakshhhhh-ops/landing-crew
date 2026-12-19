# NOTHING LANDED: 1 batch refused; 2 behaviour differences unresolved

Landing Crew morning report for `rehearsal2-behaviour`, package `typeorm`. 0 of 1 batch landed. Base [`89d1e63`](<https://github.com/Dakshhhhh-ops/seerr/commit/89d1e63>), head [`89d1e631`](<https://github.com/Dakshhhhh-ops/seerr/commit/89d1e63160c8ae3147bcde615277d279e820e1be>).

## Needs your decision
- [ ] `issue-create-without-mediaId` (`server/routes/issue.ts:117`): Before the upgrade this filed the issue on the first media item, which was already a bug. Should it now be a 400?
- [ ] `jellyfin-link-without-username` (`server/routes/user/usersettings.ts:398`): Before the upgrade a missing username matched some other linked user. Should it now be a 400?
- [ ] b01: try again, or migrate by hand?

## Landed
None.

## Not landed
- **Refused** b01 (1 behaviour change): `newly broken: server/subscriber/MediaRequestSubscriber.ts:663 request-approve-without-tvdb-id: The call behaves differently after the upgrade. Before the upgrad...`.

<details><summary>Files and Tirion sessions</summary>

- b01: `server/routes/blocklist.ts`; Tirion session `sess_aedf2281042b314f`

</details>

## Behaviour differences
3 checks recorded, 3 different or incomplete, 2 unresolved.

- b01 `blocklist-add-duplicate` (`silent`), used in `server/routes/blocklist.ts:145`: fixed<br>old `result.status = 412; result.body.message = "Item already blocklisted"`, upgraded `result.status = 409; result.body.message = "Something wrong"`, patched `result.status = 412; result.body.message = "Item already blocklisted"`
- plan `issue-create-without-mediaId` (`loud`), used in `server/routes/issue.ts:117`: **not fixed**<br>old `result.status = 201; result.body.createdBy = {"permissions":2,"warnings":[],"id":1,"email":"u1@x.dev","plexUsername":null,"jellyfinUsername":null,"username":"Ad...`, upgraded `result.status = 500; result.body.createdBy = missing; result.body.issueType = missing; result.body.problemSeason = missing; result.body.problemEpisode = missing...`, patched `not measured`
- plan `jellyfin-link-without-username` (`loud`), used in `server/routes/user/usersettings.ts:398`: **not fixed**<br>old `result.status = 422; result.body.message = "The specified account is already linked to a Seerr user"`, upgraded `result.status = 500; result.body.message = "Undefined value encountered in property 'User.jellyfinUsername' of a where condition. Set 'invalidWhereValuesBehavio...`, patched `not measured`

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned behaviour changes | 1 | 1 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |

## The night
- Start: 2026-12-19 23:27 UTC. Last event: 2026-12-19 23:36 UTC.
- Unattended work: **8 min 33 s** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 1. Extra attempts: 2. Model switches: 0.
- Tirion tokens: 1,026,507, all attempts.
- b01: `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`), then `gpt-6-luna` (`ok`)

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work.
