# Every stop of shift2

The [6-hour run](../README.md#the-6-hour-run) itself had no stop. This is what happened before and after it.

## Before

The same shift had stopped four times before those 6 hours, and none of that time is counted: it died with the terminal that had started it (20 December, about 00:02 IST), we stopped it by hand (04:05), we force-killed it in the middle of a Tirion call to test the watchdog (17:09, running again after 31 seconds), and the whole process tree ended without an error at 17:59, most likely because its console window was closed. It resumed at the next unfinished step each time.

## After

After the 6 hours the crew kept going with the SonarQube-bugs phase, and it stopped seven more times. The watchdog writes a `watchdog:` line for every restart it makes. These restarts have none, because we made them by hand with the same command. The watchdog had died together with the crew. [The log](../runs/shift2/night-shift.log) shows each one as "the run before this one died without an exit line":

| Log line | Stopped (UTC, 20 Dec) | What happened | Started again |
|---|---|---|---|
| 404 | 20:44, silently | The whole process tree, watchdog included, ended without an error. | 20:57, by hand |
| 421-425 | 21:56, by us | We stopped it on purpose to switch on side-by-side test files ([README](../README.md#the-6-hour-run)). The restart came too soon: Windows was still ending the old night, so the new one refused to start ("already running"). The old `goOn` rule then saved the step as done, and the shift logged "shift finished". We fixed `crew/shift.mjs` so a failed step stays unfinished, added a test, and removed the wrong entry from `shift-state.json` by hand. | 21:56, by hand, and it ended at 21:57 |
| 426 | | The real restart. | 21:58, by hand |
| 430 | 21:58, silently | Same as line 404. | 22:08, by hand |
| 446 | 22:40, silently | Same as line 404. | 22:40, by hand |
| 467 | 23:12, silently | Same as line 404. | 23:13, by hand |
| 472 | 23:14, silently | Same as line 404, one minute after that restart. | 23:16, by hand |

We do not know why the whole tree died five times. The first three times we had started `node --test` in another checkout on the same machine seconds before, but the last two came with no tests running, so that is not the cause. Neither is Omega's clean-up of left-over sandbox processes, which works through POSIX process groups and never ends a Windows process tree. The silent stops ended with the restart at 23:16. The next stop, at 00:50 on 21 December (line 550), was a different one with a known cause: Omega ends a workflow after 64 supersteps by default, and 16 batches need 69. That time the watchdog was alive and restarted the shift by itself after 30 seconds. We raised the limit in `crew/night.mjs` before it did. Each time it resumed from its checkpoint and repeated no Tirion call, commit or handoff.
