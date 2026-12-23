> Made again on 23 December 2026 from this night's records in [runs/shift9-web-bugs](<../../runs/shift9-web-bugs>), with newer report code. This night never wrote a report of its own.

# NOT READY: 71 of 81 batches did not finish; 9 batches refused

The crew tried 10 of 81 batches in 2 h 53 min of work. 1 landed and fixed 1 SonarQube bug; 80 did not. Why: 71 times the night stopped before reaching it; 4 times SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%); twice Tirion failed with exit 1; twice the bug SonarQube reported is still there; once it used a shortcut the crew does not allow. The full test suite was not run. The cost was not measured.

Landing Crew morning report for `shift9-web-bugs`, package `typeorm`. 1 of 81 batches landed. Base [`ff663390`](<https://github.com/Dakshhhhh-ops/seerr/commit/ff663390>), head not recorded.
Time worked: **2 h 53 min**
Night budget: **8283702** of 12000000 tokens used; 0 batches did not start because of it.

The crew was not restarted during this night.

## Do this first

1. Review the landed batch in [pull request #10](<https://github.com/Dakshhhhh-ops/seerr/pull/10>). Open b07 first (no test run). Risk: it landed with no test run.
2. Run b01, b02, b03, b04, b05, b06, b08, b09 and 72 more again, or do them by hand: [Not landed](#not-landed). Spent so far: 31 Tirion calls.

## The night, hour by hour (UTC)

| Hour | Landed | Taken out again | Refused | What else happened |
|---|---|---|---|---|
| 13:00 |  | b01 |  | night started at 13:34 |
| 14:00 |  | b02 | b03, b04 |  |
| 15:00 | b07 | b05 | b06, b08, b09 |  |
| 16:00 |  | b10 |  | the log stops at 16:27, with no finish event |

## Proven

- 1 batch landed with 0 TypeScript errors on record
- 1 batch passed the SonarQube gate

## Not proven

- 71 of 81 batches did not finish
- 9 batches refused
- 1 batch landed without a test run: b07
- 1 batch landed without a behaviour comparison: b07
- The full test suite was not run

## Your decision

- [ ] b01, b02, b03, b04, b05, b06, b08, b09 and 1 more: try again, or migrate by hand?
- [ ] b11, b12, b13, b14, b15, b16, b17, b18 and 63 more: resume the night to finish?
- [ ] the full test suite was not run (`no result recorded`). Run it before merging.

<details><summary>2 more decisions</summary>

- [ ] b07: landed without a test run (no related tests). Review these by hand.
- [ ] b07: landed without an old/new behaviour comparison. Is that enough for these files?

</details>

## Landed
- **b07** [`5674a0dd`](<https://github.com/Dakshhhhh-ops/seerr/commit/5674a0dd82c45c59f56e6ff8fc7771f76933c196>): 1 SonarQube bug in `src/components/Discover/DiscoverSliderEdit/index.tsx`. Tirion session `sess_e8f96a2633578918`.<br>TypeScript errors: 0, SonarQube bugs left: 0, tests: **not tested** (`no related tests`), SonarQube: passed, behaviour: not measured

## Not landed
- **Refused** b01, b02, b05, b10 (7 SonarQube bugs): SonarQube turned it down, because tests run too little of the pull request's new code (it wants 80%) (b01 79.1%, b02 73.6%, b05 79.7%, b10 77.9%).
- **Refused** b03, b09 (9 SonarQube bugs): Tirion failed with exit 1, no error text recorded; the bug SonarQube reported is still there (b03 S9383 in `src/components/BlocklistedTagsSelector/index.tsx:71`, b09 S9383 in `src/components/IssueDetails/index.tsx:317`).
- **Refused** b04 (5 SonarQube bugs): the bug SonarQube reported is still there (b04 S6959 in `src/components/CollectionDetails/index.tsx:268`).
- **Refused** b06 (9 SonarQube bugs): it used a shortcut the crew does not allow (4 times); the bug SonarQube reported is still there (6 times) (b06 S9383 in `src/components/Discover/CreateSlider/index.tsx:396`, S9383 in `src/components/Discover/CreateSlider/index.tsx:420` and 4 more).
- **Refused** b08 (2 SonarQube bugs): the bug SonarQube reported is still there (2 times) (b08 S9383 in `src/components/Discover/index.tsx:86`, S9383 in `src/components/Discover/index.tsx:105`).
- **Not started** b11 to b81 (300 SonarQube bugs): the night stopped before reaching it.

<details><summary>Reasons as recorded, files and Tirion sessions</summary>

- b01: `src/components/Blocklist/index.tsx`; Tirion session `sess_0b4cd7aae3c32dc9`<br>`SonarQube quality gate failed: new_coverage 79.1 (limit 80)`
- b02: `src/components/BlocklistModal/index.tsx`; Tirion session `sess_3680c160e223ece7`<br>`SonarQube quality gate failed: new_coverage 73.6 (limit 80)`
- b03: `src/components/BlocklistedTagsSelector/index.tsx`; Tirion session `sess_e3b8a929bf83e81e`<br>`still broken: src/components/BlocklistedTagsSelector/index.tsx:71 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure wh...`
- b04: `src/components/CollectionDetails/index.tsx`; Tirion session `sess_97acac00c9abb976`<br>`still broken: src/components/CollectionDetails/index.tsx:268 typescript:S6959: Add an initial value to this "reduce()" call.`
- b05: `src/components/Common/SettingsTabs/index.tsx`; Tirion session `sess_9156830baa6c3a8a`<br>`SonarQube quality gate failed: new_coverage 79.7 (limit 80)`
- b06: `src/components/Discover/CreateSlider/index.tsx`; Tirion session `sess_db4441a1f2212c8a`<br>`diff guard: loadOptions={(inputValue: string, callback: (options: any) => void) => {`<br>`still broken: src/components/Discover/CreateSlider/index.tsx:396 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure whe...`<br>`still broken: src/components/Discover/CreateSlider/index.tsx:420 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure whe...`<br>`still broken: src/components/Discover/CreateSlider/index.tsx:444 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure whe...`<br>`still broken: src/components/Discover/CreateSlider/index.tsx:468 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure whe...`<br>`still broken: src/components/Discover/CreateSlider/index.tsx:485 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure whe...`<br>`still broken: src/components/Discover/CreateSlider/index.tsx:502 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure whe...`
- b08: `src/components/Discover/index.tsx`; Tirion session `sess_0c2da7c0ef863af8`<br>`still broken: src/components/Discover/index.tsx:86 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure where the call is...`<br>`still broken: src/components/Discover/index.tsx:105 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure where the call i...`
- b09: `src/components/IssueDetails/index.tsx`; Tirion session `sess_d50121c44405d243`<br>`still broken: src/components/IssueDetails/index.tsx:317 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the 'void' operator. If it fails, nobody finds out. Handle the failure where the ca...`
- b10: `src/components/IssueList/index.tsx`; Tirion session `sess_95f25601fd075a17`<br>`SonarQube quality gate failed: new_coverage 77.9 (limit 80)`
- b11: `src/components/IssueModal/CreateIssueModal/index.tsx`
- b12: `src/components/LanguageSelector/index.tsx`
- b13: `src/components/Layout/UserDropdown/index.tsx`
- b14: `src/components/Layout/UserWarnings/index.tsx`
- b15: `src/components/Login/index.tsx`
- b16: `src/components/MediaSlider/index.tsx`
- b17: `src/components/MovieDetails/index.tsx`
- b18: `src/components/PersonDetails/index.tsx`
- b19: `src/components/RequestBlock/index.tsx`
- b20: `src/components/RequestButton/index.tsx`
- b21: `src/components/RequestCard/index.tsx`
- b22: `src/components/RequestList/RequestItem/index.tsx`
- b23: `src/components/RequestList/index.tsx`
- b24: `src/components/RequestModal/AdvancedRequester/index.tsx`
- b25: `src/components/RequestModal/CollectionRequestModal.tsx`
- b26: `src/components/RequestModal/MovieRequestModal.tsx`
- b27: `src/components/RequestModal/TvRequestModal.tsx`
- b28: `src/components/ResetPassword/index.tsx`
- b29: `src/components/Selector/index.tsx`
- b30: `src/components/Settings/Notifications/NotificationsDiscord.tsx`
- b31: `src/components/Settings/Notifications/NotificationsEmail.tsx`
- b32: `src/components/Settings/Notifications/NotificationsGotify/index.tsx`
- b33: `src/components/Settings/Notifications/NotificationsNtfy/index.tsx`
- b34: `src/components/Settings/Notifications/NotificationsPushbullet/index.tsx`
- b35: `src/components/Settings/Notifications/NotificationsPushover/index.tsx`
- b36: `src/components/Settings/Notifications/NotificationsSlack/index.tsx`
- b37: `src/components/Settings/Notifications/NotificationsTelegram.tsx`
- b38: `src/components/Settings/Notifications/NotificationsWebPush/index.tsx`
- b39: `src/components/Settings/Notifications/NotificationsWebhook/index.tsx`
- b40: `src/components/Settings/OverrideRule/OverrideRuleModal.tsx`
- b41: `src/components/Settings/OverrideRule/OverrideRuleTiles.tsx`
- b42: `src/components/Settings/RadarrModal/index.tsx`
- b43: `src/components/Settings/SettingsJellyfin.tsx`
- b44: `src/components/Settings/SettingsJobsCache/index.tsx`
- b45: `src/components/Settings/SettingsLogs/index.tsx`
- b46: `src/components/Settings/SettingsMain/index.tsx`
- b47: `src/components/Settings/SettingsNetwork/index.tsx`
- b48: `src/components/Settings/SettingsPlex.tsx`
- b49: `src/components/Settings/SettingsServices.tsx`
- b50: `src/components/Settings/SettingsUsers/index.tsx`
- b51: `src/components/Settings/SonarrModal/index.tsx`
- b52: `src/components/Setup/JellyfinSetup.tsx`
- b53: `src/components/Setup/LoginWithPlex.tsx`
- b54: `src/components/Setup/SetupLogin.tsx`
- b55: `src/components/Setup/index.tsx`
- b56: `src/components/TitleCard/ErrorCard.tsx`
- b57: `src/components/TitleCard/index.tsx`
- b58: `src/components/TvDetails/index.tsx`
- b59: `src/components/UserList/BulkEditModal.tsx`
- b60: `src/components/UserList/JellyfinImportModal.tsx`
- b61: `src/components/UserList/PlexImportModal.tsx`
- b62: `src/components/UserList/index.tsx`
- b63: `src/components/UserProfile/ProfileHeader/index.tsx`
- b64: `src/components/UserProfile/UserSettings/UserGeneralSettings/index.tsx`
- b65: `src/components/UserProfile/UserSettings/UserLinkedAccountsSettings/index.tsx`
- b66: `src/components/UserProfile/UserSettings/UserNotificationSettings/UserNotificationsDiscord.tsx`
- b67: `src/components/UserProfile/UserSettings/UserNotificationSettings/UserNotificationsEmail.tsx`
- b68: `src/components/UserProfile/UserSettings/UserNotificationSettings/UserNotificationsPushbullet.tsx`
- b69: `src/components/UserProfile/UserSettings/UserNotificationSettings/UserNotificationsPushover.tsx`
- b70: `src/components/UserProfile/UserSettings/UserNotificationSettings/UserNotificationsTelegram.tsx`
- b71: `src/components/UserProfile/UserSettings/UserNotificationSettings/UserNotificationsWebPush/index.tsx`
- b72: `src/components/UserProfile/UserSettings/UserPasswordChange/index.tsx`
- b73: `src/components/UserProfile/UserSettings/UserPermissions/index.tsx`
- b74: `src/context/UserContext.tsx`
- b75: `src/hooks/useDiscover.ts`
- b76: `src/hooks/useQuickConnect.ts`
- b77: `src/hooks/useRouteGuard.ts`
- b78: `src/hooks/useSearchInput.ts`
- b79: `src/hooks/useUpdateQueryParams.ts`
- b80: `src/hooks/useVerticalScroll.ts`
- b81: `src/pages/_app.tsx`

</details>

## Behaviour differences
Not measured.

## Quality gate (SonarQube)
- b01: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 79.1 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b02: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 73.6 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`); repair 2: did not use SonarQube's MCP server (`none in the session export`)
- b05: **failed**, issues: 0, rounds: 2, `quality gate failed: new_coverage 79.7 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`)
- b07: passed, issues: 0, rounds: 0, `quality gate passed`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>)
- b10: **failed**, issues: 0, rounds: 3, `quality gate failed: new_coverage 77.9 (limit 80)`, [dashboard](<https://sonarcloud.io/dashboard?id=Dakshhhhh-ops_seerr&pullRequest=10>); repair 1: did not use SonarQube's MCP server (`none in the session export`); repair 2: did not use SonarQube's MCP server (`none in the session export`); repair 3: did not use SonarQube's MCP server (`none in the session export`)

## Before and after
| | Before | After |
|---|---|---|
| Planned SonarQube bugs | 333 | 332 |
| TypeScript errors | not measured | 0 (at b07, the last commit) |
| Full test suite | not measured | not run (`no result recorded`) |
| SonarQube open issues | main: 430 | main: not measured |
| SonarQube bugs | main: 392 | main: not measured |
| SonarQube vulnerabilities | main: 2 | main: not measured |
| SonarQube code smells | main: 36 | main: not measured |
| Coverage % (SonarQube) | main: 0.0 | main: not measured |
| Duplicated lines % (SonarQube) | main: 11.6 | main: not measured |

## The night
- Start: 2026-12-23 13:34 UTC. Last event: 2026-12-23 16:27 UTC (the log stops there, with no finish event).
- Unattended work: **2 h 53 min** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 10. Extra attempts: 22. Model switches: 1.
- Lessons from earlier nights: 0 used, 9 new.
- Tirion tokens: 8,110,620, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)
- b02: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b03: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`incomplete`)
- b04: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

<details><summary>5 more model histories</summary>

- b05: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`quota`), then `gemini-3.1-flash-lite` (`ok`)
- b06: `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)
- b08: `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)
- b09: `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`incomplete`)
- b10: `gemini-3.1-flash-lite` (`incomplete`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`), then `gemini-3.1-flash-lite` (`ok`)

</details>

## Handoffs
171 handoffs in the Omega mailbox, 81 open. Migrator is Tirion; the other roles are code.

- 12-23 13:34 scout -> migrator b01: `2 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b02: `1 SonarQube bug in 1 file`
- 12-23 13:34 scout -> migrator b03: `2 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b04: `5 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b05: `2 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b06: `9 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b07: `1 SonarQube bug in 1 file`
- 12-23 13:34 scout -> migrator b08: `2 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b09: `7 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b10: `2 SonarQube bugs in 1 file`
- 12-23 13:34 scout -> migrator b11: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b12: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b13: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b14: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b15: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b16: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b17: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b18: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b19: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b20: `10 SonarQube bugs in 1 file` (open)

<details><summary>151 more handoffs</summary>

- 12-23 13:34 scout -> migrator b21: `9 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b22: `6 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b23: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b24: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b25: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b26: `6 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b27: `6 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b28: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b29: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b30: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b31: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b32: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b33: `7 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b34: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b35: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b36: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b37: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b38: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b39: `10 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b40: `16 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b41: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b42: `10 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b43: `8 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b44: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b45: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b46: `12 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b47: `10 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b48: `11 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b49: `8 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b50: `4 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b51: `11 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b52: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b53: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b54: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b55: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b56: `4 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b57: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b58: `7 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b59: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b60: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b61: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b62: `6 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b63: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b64: `4 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b65: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b66: `5 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b67: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b68: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b69: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b70: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b71: `9 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b72: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b73: `2 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b74: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b75: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b76: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b77: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b78: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b79: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:34 scout -> migrator b80: `1 SonarQube bug in 1 file` (open)
- 12-23 13:34 scout -> migrator b81: `3 SonarQube bugs in 1 file` (open)
- 12-23 13:36 migrator -> verifier b01: `1 file changed`
- 12-23 13:37 verifier -> migrator b01: `1 check failed: tsc: 2 errors: src/components/Blocklist/index.tsx(102,9): error TS2304: Cannot find name 'logger'. | src/components/Blocklist/index.tsx(138,21):...`
- 12-23 13:38 migrator -> verifier b01: `repair 1 done`
- 12-23 13:39 verifier -> lander b01: `checks passed, no related tests`
- 12-23 13:40 lander -> gate b01: `commit b77a3d8d`
- 12-23 13:43 gate -> migrator b01: `0 SonarQube issues, failed condition new_coverage 79.1 (limit 80)`
- 12-23 13:46 migrator -> verifier b01: `repair 1 done`
- 12-23 13:46 verifier -> migrator b01: `1 check failed: Tirion changed nothing`
- 12-23 13:47 migrator -> verifier b01: `repair 2 done`
- 12-23 13:48 verifier -> lander b01: `checks passed, no related tests`
- 12-23 13:49 lander -> gate b01: `repair commit f5e2210d`
- 12-23 13:54 gate -> herald b01: `taken out again: quality gate failed: new_coverage 79.1 (limit 80)` (open)
- 12-23 13:58 migrator -> verifier b02: `1 file changed`
- 12-23 13:59 verifier -> migrator b02: `1 check failed: the compiler was told to accept a type it had rejected: src/components/BlocklistModal/index.tsx: setError(err as unknown as null);`
- 12-23 14:00 migrator -> verifier b02: `repair 1 done`
- 12-23 14:01 verifier -> lander b02: `checks passed, no related tests`
- 12-23 14:01 lander -> gate b02: `commit 953bc673`
- 12-23 14:05 gate -> migrator b02: `1 SonarQube issue, typescript:S9383 src/components/BlocklistModal/index.tsx:79, failed condition new_reliability_rating 3 (limit 1), failed condition new_covera...`
- 12-23 14:06 migrator -> verifier b02: `repair 1 done`
- 12-23 14:07 verifier -> lander b02: `checks passed, no related tests`
- 12-23 14:07 lander -> gate b02: `repair commit 4644896b`
- 12-23 14:11 gate -> migrator b02: `0 SonarQube issues, failed condition new_coverage 73.6 (limit 80)`
- 12-23 14:12 migrator -> verifier b02: `repair 2 done`
- 12-23 14:13 verifier -> lander b02: `checks passed, no related tests`
- 12-23 14:13 lander -> gate b02: `repair commit 22247342`
- 12-23 14:20 gate -> herald b02: `taken out again: quality gate failed: new_coverage 73.6 (limit 80)` (open)
- 12-23 14:22 migrator -> verifier b03: `1 file changed`
- 12-23 14:23 verifier -> migrator b03: `4 checks failed: diff guard: // eslint-disable-next-line no-console; diff guard: // eslint-disable-next-line no-console; still broken: src/components/Blockliste...`
- 12-23 14:24 migrator -> verifier b03: `repair 1 done`
- 12-23 14:25 verifier -> migrator b03: `1 check failed: still broken: src/components/BlocklistedTagsSelector/index.tsx:71 typescript:S9383: Promises must be awaited, end with a call to .catch, end wit...`
- 12-23 14:29 migrator -> verifier b03: `repair 2 done`
- 12-23 14:30 verifier -> lander b03: `refused after 2 repairs, 1 check failed: still broken: src/components/BlocklistedTagsSelector/index.tsx:71 typescript:S9383: Promises must be awaited, end with ...`
- 12-23 14:30 lander -> herald b03: `refused, nothing committed: still broken: src/components/BlocklistedTagsSelector/index.tsx:71 typescript:S9383: Promises must be awaited, end with a call to .ca...` (open)
- 12-23 14:37 migrator -> verifier b04: `0 files changed`
- 12-23 14:38 verifier -> migrator b04: `4 checks failed: still broken: src/components/CollectionDetails/index.tsx:103 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a ...`
- 12-23 14:42 migrator -> verifier b04: `repair 1 done`
- 12-23 14:43 verifier -> migrator b04: `1 check failed: still broken: src/components/CollectionDetails/index.tsx:268 typescript:S6959: Add an initial value to this "reduce()" call.`
- 12-23 14:45 migrator -> verifier b04: `repair 2 done`
- 12-23 14:46 verifier -> lander b04: `refused after 2 repairs, 1 check failed: still broken: src/components/CollectionDetails/index.tsx:268 typescript:S6959: Add an initial value to this "reduce()" ...`
- 12-23 14:46 lander -> herald b04: `refused, nothing committed: still broken: src/components/CollectionDetails/index.tsx:268 typescript:S6959: Add an initial value to this "reduce()" call.` (open)
- 12-23 14:50 migrator -> verifier b05: `0 files changed`
- 12-23 14:51 verifier -> lander b05: `checks passed, no related tests`
- 12-23 14:51 lander -> gate b05: `commit ce2b27e1`
- 12-23 14:56 gate -> migrator b05: `0 SonarQube issues, failed condition new_coverage 79.7 (limit 80)`
- 12-23 14:57 migrator -> verifier b05: `repair 1 done`
- 12-23 14:58 verifier -> migrator b05: `2 checks failed: diff guard: // eslint-disable-next-line no-console; diff guard: // eslint-disable-next-line no-console`
- 12-23 14:59 migrator -> verifier b05: `repair 2 done`
- 12-23 15:00 verifier -> gate b05: `repair rejected, 1 check failed: Tirion changed nothing`
- 12-23 15:01 gate -> herald b05: `taken out again: quality gate failed: new_coverage 79.7 (limit 80)` (open)
- 12-23 15:09 migrator -> verifier b06: `0 files changed`
- 12-23 15:10 verifier -> migrator b06: `6 checks failed: still broken: src/components/Discover/CreateSlider/index.tsx:389 typescript:S9383: Promises must be awaited, end with a call to .catch, end wit...`
- 12-23 15:15 migrator -> verifier b06: `repair 1 done`
- 12-23 15:16 verifier -> migrator b06: `6 checks failed: still broken: src/components/Discover/CreateSlider/index.tsx:396 typescript:S9383: Promises must be awaited, end with a call to .catch, end wit...`
- 12-23 15:17 migrator -> verifier b06: `repair 2 done`
- 12-23 15:18 verifier -> lander b06: `refused after 2 repairs, 10 checks failed: diff guard: loadOptions={(inputValue: string, callback: (options: any) => void) => {; diff guard: loadOptions={(input...`
- 12-23 15:18 lander -> herald b06: `refused, nothing committed: diff guard: loadOptions={(inputValue: string, callback: (options: any) => void) => {; diff guard: loadOptions={(inputValue: string, ...` (open)
- 12-23 15:21 migrator -> verifier b07: `1 file changed`
- 12-23 15:23 verifier -> lander b07: `checks passed, no related tests`
- 12-23 15:23 lander -> gate b07: `commit 5674a0dd`
- 12-23 15:28 gate -> herald b07: `SonarQube gate passed, 0 issues` (open)
- 12-23 15:28 migrator -> verifier b08: `1 file changed`
- 12-23 15:29 verifier -> migrator b08: `2 checks failed: still broken: src/components/Discover/index.tsx:86 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .t...`
- 12-23 15:30 migrator -> verifier b08: `repair 1 done`
- 12-23 15:31 verifier -> migrator b08: `2 checks failed: still broken: src/components/Discover/index.tsx:86 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call to .t...`
- 12-23 15:31 migrator -> verifier b08: `repair 2 done`
- 12-23 15:32 verifier -> lander b08: `refused after 2 repairs, 2 checks failed: still broken: src/components/Discover/index.tsx:86 typescript:S9383: Promises must be awaited, end with a call to .cat...`
- 12-23 15:32 lander -> herald b08: `refused, nothing committed: still broken: src/components/Discover/index.tsx:86 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a...` (open)
- 12-23 15:36 migrator -> verifier b09: `1 file changed`
- 12-23 15:37 verifier -> migrator b09: `10 checks failed: diff guard: // eslint-disable-next-line no-console; diff guard: // eslint-disable-next-line no-console; diff guard: // eslint-disable-next-lin...`
- 12-23 15:40 migrator -> verifier b09: `repair 1 done`
- 12-23 15:41 verifier -> migrator b09: `1 check failed: still broken: src/components/IssueDetails/index.tsx:317 typescript:S9383: Promises must be awaited, end with a call to .catch, end with a call t...`
- 12-23 15:44 migrator -> verifier b09: `repair 2 done`
- 12-23 15:45 verifier -> lander b09: `refused after 2 repairs, 1 check failed: still broken: src/components/IssueDetails/index.tsx:317 typescript:S9383: Promises must be awaited, end with a call to ...`
- 12-23 15:45 lander -> herald b09: `refused, nothing committed: still broken: src/components/IssueDetails/index.tsx:317 typescript:S9383: Promises must be awaited, end with a call to .catch, end w...` (open)
- 12-23 15:49 migrator -> verifier b10: `0 files changed`
- 12-23 15:50 verifier -> lander b10: `checks passed, no related tests`
- 12-23 15:50 lander -> gate b10: `commit 1102f4ed`
- 12-23 15:55 gate -> migrator b10: `0 SonarQube issues, failed condition new_coverage 79.1 (limit 80)`
- 12-23 15:56 migrator -> verifier b10: `repair 1 done`
- 12-23 15:58 verifier -> lander b10: `checks passed, no related tests`
- 12-23 15:59 lander -> gate b10: `repair commit 16fa7c95`
- 12-23 16:03 gate -> migrator b10: `0 SonarQube issues, failed condition new_coverage 77.9 (limit 80)`
- 12-23 16:08 migrator -> verifier b10: `repair 2 done`
- 12-23 16:09 verifier -> lander b10: `checks passed, no related tests`
- 12-23 16:10 lander -> gate b10: `repair commit 4d6bcac1`
- 12-23 16:15 gate -> migrator b10: `0 SonarQube issues, failed condition new_coverage 79.1 (limit 80)`
- 12-23 16:16 migrator -> verifier b10: `repair 3 done`
- 12-23 16:17 verifier -> lander b10: `checks passed, no related tests`
- 12-23 16:18 lander -> gate b10: `repair commit 2e1942e8`
- 12-23 16:27 gate -> herald b10: `taken out again: quality gate failed: new_coverage 77.9 (limit 80)` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
