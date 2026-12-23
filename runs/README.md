# Logs

Everything in this folder is raw output, failures included.

| Run | What happened |
|---|---|
| [night0](night0/), [night1](night1/) | Free quota ran out; then seerr's interactive commit prompt stopped the night. |
| [night2](night2/) | Full loop with real SonarQube scans, including a [real force-kill](../docs/recovery-evidence.md). |
| [trial1](trial1/), [trial2](trial2/) | One batch was refused because our prompt contradicted itself. On the second try SonarQube sent it back at 47.8% coverage. |
| [shift1](shift1/) | Stopped by hand after 47 minutes: we counted coverage on the wrong lines, so good work was refused. Fixed since. |
| [rehearsal](rehearsal/), [2](rehearsal2/), [3](rehearsal3/) | Practice for the later phases, without SonarQube. |
| [shift2](shift2/) | [The 6-hour run](../docs/three-runs.md#the-6-hour-run), with the stops before it. One folder for each phase: `runs/shift2-*`. |
| [shift3](shift3/) | [Finishing the upgrade](../docs/finishing-the-upgrade.md#shift-3-finishing-the-upgrade). Watched, and restarted by hand twice. |
| [sonar-judge](sonar-judge/), [2](sonar-judge2/), [3](sonar-judge3/), [4](sonar-judge4/), [5](sonar-judge5/) | [Small nights](../docs/small-nights.md) to see SonarQube reject real work. |
| [shift4](shift4/), [5](shift5/), [6](shift6/), [7](shift7/) | New tries at an unattended night on 22 December. We stopped all four by hand. The Verifier had missed failing tests, an old git lock blocked every commit, a package was missing in our second checkout, and the crew gave up a batch without asking its other models. The three faults in the crew are fixed. |
| [shift8](shift8/) | 4 hours 20 minutes with nobody at the keyboard, until the work ran out. [SonarQube rejected 8 batches](../docs/sonar-repair-evidence.md#inside-a-night-with-nobody-at-the-keyboard). |
| [shift9](shift9/) | 6 h 30 min on 23 December with nobody touching the crew and no restart. [Little landed](../docs/three-runs.md#run-3-23-december). One folder for each step: `runs/shift9-*`. |
| [planted-bugs](planted-bugs/) | Not a night: [ten bugs planted on purpose](../docs/finishing-the-upgrade.md#ten-planted-bugs-7-caught). |
| [skeptic](skeptic/) | Not a night: a second Tirion session tries to break the finished change. |
| [zod-compile-errors](zod-compile-errors/) | A second project, [Zod 3 to 4](../docs/second-target.md). Nothing landed: the last repair left a syntax error and the Verifier refused it. |
| [final-check](final-check/) | Not a night: every check again on the final commit, in a fresh clone. |
| [tirion-build](tirion-build/) | The Tirion sessions that changed Landing Crew itself, from 21 December. |
