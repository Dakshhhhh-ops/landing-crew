# The Skeptic: requests nobody wrote for the change

An experiment, not part of any night. A second Tirion session, which may only read, gets the diff and proposes requests that could prove the change wrong. [`crew/behaviour/skeptic.mjs`](../../crew/behaviour/skeptic.mjs) sends each one to the app before and after the change. The answers decide, not the model. It ran on 21 and 22 December 2026 on the free `gemini-3.1-flash-lite`.

First on the finished seerr upgrade (`8a328633`), then on the three [planted bugs](../planted-bugs/) that every other check had missed, then on the upgrade again:

| Run | Attempts | Refused before the change too | Answered differently |
|---|---|---|---|
| [the upgrade, first prompt](upgrade-1.json) | 3 | not counted | 0 |
| [`copy-paste-operand`](copy-paste-operand.json) | 8 | 2 | **2: found the bug** |
| [`missing-owner-check`](missing-owner-check.json) | 8 | 7 | 0: missed |
| [`wrong-field-in-message`](wrong-field-in-message.json) | 8 | 0 | 0: missed |
| [the upgrade, second prompt](upgrade-2.json) | 8 | 6 | 1: a change we already knew |

- **Found.** With `copy-paste-operand`, an empty series quota comes back as `null` instead of falling back to the default.
- **Missed, a security hole.** For `missing-owner-check` it sent every edit as the admin, even where its own reason names user 3. An attempt the app refused all along proves nothing, so those are counted separately.
- **Missed, out of reach.** `wrong-field-in-message` only shows in the text of a notification. The Skeptic compares answers to requests.
- **On the upgrade** it found that an issue without `mediaId` now answers 400. That is [a decision a person made](../../docs/finishing-the-upgrade.md#shift-3-finishing-the-upgrade), and a scenario covers it already. Nothing new was found, but 6 of 8 attempts were refused before the change too, so this says little.

**This is not a fair test of how much it finds.** After the first run we changed the prompt to ask for at least 8 attempts and to explain how to give a user permissions. We already knew the three missed bugs when we wrote that. Each bug got one run, and the diff held only that bug, which is easier than finding it in a whole upgrade. The 7 of 10 for the crew's checks stays as it was.

## Checked again with the right version

The runs above compared with a slightly different seerr commit (`62f45d2b`) instead of the one the upgrade starts from (`a60e1da6`). Both are on TypeORM 0.3.31, but they differ in user settings. On 22 December we sent the saved requests of two runs again, without a model, to the right one:

| Requests of | After | Answered differently |
|---|---|---|
| `copy-paste-operand` | [with the bug](right-base/copy-paste-operand.json) | the same 2 |
| `copy-paste-operand` | [without the bug](right-base/copy-paste-operand-without-the-bug.json) | 0 |
| the upgrade, second prompt | [the finished upgrade](right-base/upgrade-2.json) | the same 1 |

So the finding comes from the planted bug and not from the wrong commit.
