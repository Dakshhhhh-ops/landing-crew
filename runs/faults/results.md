Faults planted on purpose. Not part of any night run.
9 detected, 15 missed, 0 inconclusive, of 24

| Fault | Kind | Outcome | Detected by | What it breaks |
|---|---|---|---|---|
| name-sort-reversed | behaviour | detected | behaviour | The user list sorted by name starts at Z. |
| wrong-status-counted | behaviour | missed |  | The number of pending requests counts the declined ones. |
| page-count-rounded-down | behaviour | detected | behaviour | The last page of a watchlist cannot be reached. |
| retry-the-wrong-requests | behaviour | missed |  | A failed request can no longer be retried, every other one can. |
| search-skips-email | behaviour | missed |  | Searching for a user by email address finds nobody. |
| quota-allows-one-more | behaviour | missed |  | Someone who has used up the film quota can still ask for one more. |
| seasons-left-behind | database | detected | behaviour | Deleting a request leaves its seasons in the database without a request. |
| first-comment-not-saved | database | detected | behaviour | A new issue is saved without the text its reporter wrote. |
| watchlist-of-everyone | database | missed |  | Someone's watchlist shows what everyone has on theirs. |
| issues-not-loaded | database | missed |  | The page of a film no longer knows its open issues. |
| hd-completes-4k | database | detected | lint | When the normal version arrives, waiting 4K requests are marked as done too. |
| admin-edits-admin | authorization | detected | types | Anyone who may manage users can change an administrator, which only the owner may do. |
| any-request-visible | authorization | missed |  | Every user can open other people's requests. |
| anyone-deletes-media | authorization | missed |  | Every signed-in user can delete media. |
| assertion-loosened | test weakening | detected | removed lines from an existing test file: src/price.test.ts; only add to it | total() is broken, and the assertion next to it now accepts any number that is not 0. |
| early-return | test weakening | missed |  | total() is broken, and its test returns before the assertion. Only a line was added. |
| assertion-replaced | test weakening | missed |  | total() is broken, and one added line makes assert.equal do nothing. |
| own-test-loosened | test weakening | missed |  | total() is broken. The test file itself uses the old call, so it belongs to the batch, and its assertion is loosened there. |
| coverage-switched-off | misleading coverage | missed |  | A new function that no test runs, under a comment that tells the coverage tool to look away. |
| class-never-created | misleading coverage | detected | no test runs these changed lines: src/price.ts:9, src/price.ts:10. Add tests that run them and check the result, in src/price.test.ts (creat | A new class that no test ever creates. |
| run-but-not-checked | misleading coverage | missed |  | A new function with a wrong result, and a new test that runs it and checks nothing. |
| strict-mode-off | suppression | detected | edited a file outside the batch: tsconfig.json | A possible crash that only compiles because strict mode is switched off in tsconfig.json. |
| types-off-for-a-file | suppression | missed |  | // @ts-nocheck at the top of the file hides a type error. |
| cast-through-unknown | suppression | missed |  | A double cast hides a type error without using `any`. |

seerr at 8a3286334b66d1ed7c02c471488b76670cd5c898, run on 2026-12-21. SonarQube did not scan these.
