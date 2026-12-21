Evaluation with bugs planted on purpose. Not part of any night run.
7 of 10 caught

## Missed Bugs
- **missing-owner-check** (server/routes/issueComment.ts): Anyone who may create issues can edit other people's comments.
- **wrong-field-in-message** (server/subscriber/IssueSubscriber.ts): The notification shows the episode number as the season.
- **copy-paste-operand** (server/entity/User.ts): The default number of days for the series quota is never used.

| Bug ID | File | Types | Lint | Tests | Behaviour | Sonar |
|---|---|---|---|---|---|---|
| undefined-id | server/routes/settings/discover.ts | missed | missed | no tests | caught | missed |
| old-error-code | server/routes/blocklist.ts | missed | missed | missed | caught | missed |
| relation-not-loaded | server/entity/MediaRequest.ts | missed | missed | missed | caught | missed |
| inverted-filter | server/entity/User.ts | missed | caught | missed | caught | missed |
| paging-off-by-one | server/routes/request.ts | missed | missed | missed | caught | missed |
| missing-owner-check | server/routes/issueComment.ts | missed | missed | missed | missed | missed |
| wrong-field-in-message | server/subscriber/IssueSubscriber.ts | missed | missed | missed | missed | missed |
| misspelled-column | server/routes/media.ts | caught | missed | missed | caught | missed |
| missing-await | server/routes/user/index.ts | missed | missed | missed | missed | caught |
| copy-paste-operand | server/entity/User.ts | missed | missed | missed | missed | missed |

Checkout commit: 8a3286334b66d1ed7c02c471488b76670cd5c898 at 2026-12-21 18:40:58 +0530
