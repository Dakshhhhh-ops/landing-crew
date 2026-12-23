# Night Shift judging guide

[Start with the two-minute tour](../../JUDGES.md) or choose a question from the [official Night Shift scorecard](https://www.wemakedevs.org/hackathons/nightshift). The point values below are the event weights.

| Question | Weight | First piece of evidence |
|---|---:|---|
| [How did Tirion and SonarQube shape this project?](tirion-and-sonarqube.md) | 25 | [Our first rejected PR](https://github.com/Dakshhhhh-ops/landing-crew/pull/1) and [the repair session](../../runs/tirion-build/own-gate.json) |
| [Can Omega recover unfinished work?](omega.md) | 25 | [Same Tirion session across a real kill](../../runs/night2/log.jsonl#L18-L21) |
| [How do the tools work together?](integration.md) | 20 | [A real rejection, repair and second scan](../../runs/shift8-sonar-bugs/log.jsonl#L76-L97) |
| [Would a team leave it running?](trust.md) | 20 | [The six-hour window](../../runs/shift2/night-shift.log#L76-L346) and [what still needed a person](../finishing-the-upgrade.md) |
| [What can I verify from the demo?](demo.md) | 10 | [The original run and the recovery experiment](../experiments.md) |
| [How does the morning report help a reviewer?](morning-report.md) | Bonus | [Interactive review dashboard](https://dakshhhhh-ops.github.io/landing-crew/certificate/) |

The organizers use the tools-working-together criterion to break a tie. The [Shift 8 repair](integration.md) is the shortest path through all three tools.

[Engineering journal](../build-journal.md) · [Technology and implementation](../tech-stack.md) · [All recorded runs](../../runs/README.md)
