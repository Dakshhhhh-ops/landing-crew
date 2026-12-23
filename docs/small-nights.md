# What the small nights showed

The five nights are listed [in the README](../README.md#the-small-nights-before-it).

Both times that a batch got its two repairs, coverage rose but stayed under the limit of 80%: b05 of sonar-judge2 went from 4.5% to 37.5%, and sonar-judge5 from 26% to 38.8%. In sonar-judge5 Tirion was told exactly which lines had no test. It wrote one test, for one of six error handlers, and its second repair added none. Both nights ran with at most two repairs; [since then](https://github.com/Dakshhhhh-ops/landing-crew/pull/21) the crew allows up to four while coverage keeps rising. The 80% limit did not change.

Sonar-judge2 also showed three gaps in our own code, [fixed since](https://github.com/Dakshhhhh-ops/landing-crew/pull/7): a repair the Verifier refused was the last one, the repair request did not name the untested lines, and the report counts b05's repairs as "committed twice".

We stopped the night by hand twice to load [another fix](https://github.com/Dakshhhhh-ops/landing-crew/pull/6): the first restart still ran the old code, so b02 was judged without it. We also restarted sonar-judge3 by hand once, on other free models, when the daily quota ran out; its report does not count that as a stop. Sonar-judge5 was stopped and resumed by hand once too: free OpenRouter models had made no edit in 81 minutes, and Gemini took over in the same session.
