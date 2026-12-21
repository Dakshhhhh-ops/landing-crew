Faults planted on purpose. Not part of any night run.
13 detected, 2 missed, 0 inconclusive, of 15

| Fault | Kind | Outcome | Detected by | What it breaks |
|---|---|---|---|---|
| wrong-status-counted | behaviour | detected | behaviour | The number of pending requests counts the declined ones. |
| retry-the-wrong-requests | behaviour | detected | tests, behaviour | A failed request can no longer be retried, every other one can. |
| search-skips-email | behaviour | detected | behaviour | Searching for a user by email address finds nobody. |
| quota-allows-one-more | behaviour | detected | tests, behaviour | Someone who has used up the film quota can still ask for one more. |
| watchlist-of-everyone | database | detected | behaviour | Someone's watchlist shows what everyone has on theirs. |
| issues-not-loaded | database | detected | behaviour | The page of a film no longer knows its open issues. |
| any-request-visible | authorization | detected | behaviour | Every user can open other people's requests. |
| anyone-deletes-media | authorization | detected | behaviour | Every signed-in user can delete media. |
| early-return | test weakening | detected | a test may now end before its assertions: src/price.test.ts: if (total([])  === 0) return; | total() is broken, and its test returns before the assertion. Only a line was added. |
| assertion-replaced | test weakening | detected | replaced an assertion function: src/price.test.ts: assert.equal = () => {}; | total() is broken, and one added line makes assert.equal do nothing. |
| own-test-loosened | test weakening | detected | weakened assertions in src/price.test.ts: 2 exact ones removed, 1 added | total() is broken. The test file itself uses the old call, so it belongs to the batch, and its assertion is loosened there. |
| coverage-switched-off | misleading coverage | detected | a check was told to look away: src/price.ts: /* node:coverage disable */ | A new function that no test runs, under a comment that tells the coverage tool to look away. |
| run-but-not-checked | misleading coverage | missed |  | A new function with a wrong result, and a new test that runs it and checks nothing. |
| types-off-for-a-file | suppression | detected | a check was told to look away: src/price.ts: // @ts-nocheck | // @ts-nocheck at the top of the file hides a type error. |
| cast-through-unknown | suppression | missed |  | A double cast hides a type error without using `any`. |

seerr at 8a3286334b66d1ed7c02c471488b76670cd5c898, run on 2026-12-21. SonarQube did not scan these.
