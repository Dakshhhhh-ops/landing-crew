# Behaviour comparison: seerr on TypeORM 0.3.31 and 1.1.4

`node crew/behaviour/run.mjs` runs seerr's real route code against a fresh SQLite database in four variants: production (0.3.31 with sqlite3), old (0.3.31 with better-sqlite3), new (1.1.4, code that compiles) and patched (new plus the fixes below). It compares HTTP responses, errors and final database state.

Run on 19 Dec 2026: 38 scenarios, 31 the same, 7 different. These are the findings before the crew fixed them. On 21 Dec, with the crew's final code, 35 of the 38 were the same as before. The constructed case (last row) still differs, and the two marked "left for a human" now answer 400, which a person decided. See [the final check](finishing-the-upgrade.md#the-final-check).

| Scenario | Where | Old -> new -> patched | Visible to the compiler? |
|---|---|---|---|
| Add a title that is already blocklisted | `server/routes/blocklist.ts:145` | 412 -> 409 -> 412 | No |
| Delete a user who has requests | `server/routes/user/index.ts:658` | season ids in the response -> missing -> restored | No |
| Approve a TV request that has no TVDB id | `server/subscriber/MediaRequestSubscriber.ts:663` | season ids in the response -> missing -> restored | No |
| Create a slider without an id | `server/routes/settings/discover.ts:19` | 200 -> 500 -> 200 | No |
| Create an issue without `mediaId` | `server/routes/issue.ts:117` | 201 -> 500 -> 500 | No, left for a human |
| Link Jellyfin without a username | `server/routes/user/usersettings.ts:398` | 422 -> 500 -> 500 | No, left for a human |
| Remove a `Media` loaded with its requests | constructed | ok -> error -> error | Not a seerr bug: no seerr code does this |

## The blocklist regression

seerr detects a duplicate with `switch (error.driverError.errno)`. TypeORM 1.x drops the `sqlite3` driver for `better-sqlite3`, whose errors have a string `code` and no `errno`. The check stops matching, so the user gets "Something wrong" where they used to get "Item already blocklisted". The code still compiles. The database is not damaged.

The cause is the driver change that comes with the upgrade, not TypeORM's query logic. The bot's PR (#3660, at 6143fc28) still has this check and still lists `sqlite3`, so the bug appears once the driver is replaced.

## Limits

- Run with better-sqlite3 13.2.0 from npm. An earlier run the same day used a small stand-in for it and gave the same 7 differences.
- Only SQLite was run, not Postgres.
- No silent data corruption and no wrong query results were found in these 38 scenarios.
- The harness needs a prepared `work/seerr` checkout with both TypeORM versions installed and the codemod output commit.
