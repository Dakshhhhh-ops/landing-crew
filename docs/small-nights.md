# What the small nights showed

In the upgrade itself, the Verifier caught problems before SonarQube saw them. To see SonarQube reject real work, we first ran small nights on the same SonarQube bugs, with `--coverage-judge sonarqube`. No fault was planted.

| Night | Result |
|---|---|
| [sonar-judge](../runs/sonar-judge/morning-report.md) | The Verifier refused the only batch after two repairs. SonarQube never judged it. |
| [sonar-judge2](../runs/sonar-judge2/morning-report.md) | 1 of 6 batches landed. SonarQube rejected four others for untested code, and every one was taken out again. |
| [sonar-judge3](../runs/sonar-judge3/morning-report.md) | One of those four again, alone. Nothing landed: Tirion ran `git reset HEAD~1`, which undid an unrelated seerr commit, and the Verifier refused the result. SonarQube never judged it. |
| [sonar-judge4](../runs/sonar-judge4/morning-report.md) | The same bug once more, after [a rule against that](https://github.com/Dakshhhhh-ops/landing-crew/pull/10). It landed, and SonarQube passed it at the first scan. |
| [sonar-judge5](../runs/sonar-judge5/morning-report.md) | Six bugs in `MediaRequest.ts`. SonarQube rejected the fix at 26% coverage and both repairs, at 37.3% and 38.8%, so it was taken out again. |

In these five nights no rejection ended in a pass. Shift 8 was the first night where that happened.

**The pass of sonar-judge4 is weaker than it looks.** SonarQube shows 100% coverage on the new code, but no test runs it. Node counts the functions inside a class as covered even when no test ever creates that class. The crew does not catch this yet. In the upgrade PR it concerns 5 of 343 changed lines, all in the same class.

## What they taught us

Both times that a batch got its two repairs, coverage rose but stayed under the limit of 80%: b05 of sonar-judge2 went from 4.5% to 37.5%, and sonar-judge5 from 26% to 38.8%. In sonar-judge5 Tirion was told exactly which lines had no test. It wrote one test, for one of six error handlers, and its second repair added none. Both nights ran with at most two repairs; [since then](https://github.com/Dakshhhhh-ops/landing-crew/pull/21) the crew allows up to four while coverage keeps rising. The 80% limit did not change.

Sonar-judge2 also showed three gaps in our own code, [fixed since](https://github.com/Dakshhhhh-ops/landing-crew/pull/7): a repair the Verifier refused was the last one, the repair request did not name the untested lines, and the report counts b05's repairs as "committed twice".

We stopped the night by hand twice to load [another fix](https://github.com/Dakshhhhh-ops/landing-crew/pull/6): the first restart still ran the old code, so b02 was judged without it. We also restarted sonar-judge3 by hand once, on other free models, when the daily quota ran out; its report does not count that as a stop. Sonar-judge5 was stopped and resumed by hand once too: free OpenRouter models had made no edit in 81 minutes, and Gemini took over in the same session.
