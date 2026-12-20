# Running a shift with nobody at the keyboard

The watchdog restarts a shift that dies, but it dies itself with whatever started it. Our own shift was lost twice that way: once when the terminal closed, once when its console window was closed. So start the watchdog from something that does not belong to a login session.

**Tested:** none of the setups below. Each one was written from the code, not run. Only the command they all start is tested (`npm run plug-test` kills and restarts it).

## The command

Every setup runs this from the project folder. Paths must be inside that folder.

```bash
node --env-file=.env crew/watchdog.mjs shifts/<shift>.json runs/<shift>
```

Running it again later is safe. A lock refuses a second copy of the same shift, finished steps are skipped, and a night resumes from its checkpoint. A finished shift ends at once, so a new shift needs a new `runs/<shift>` folder.

Environment, normally from `.env` (start from [.env.example](../.env.example)):

| Variable | What for |
|---|---|
| `GEMINI_API_KEY` | free Gemini Flash models (`--models`) |
| `OPENAI_API_KEY` | only for the paid `--config-set luna` |
| `SONAR_TOKEN`, `SONAR_PROJECT_KEY`, `SONAR_ORGANIZATION` | the SonarQube gate (`--pr-repo`), see [sonarqube-setup.md](sonarqube-setup.md). `SONAR_HOST_URL` if it is not SonarQube Cloud |
| `TIRION_CMD` | how to start Tirion if `tirion` is not on the PATH. `\|` splits a program from its first arguments |
| `LANDING_CREW_SPEND_FILE` | the spend ledger, default `~/.landing-crew-spend.json`. Keep one ledger per machine: the $3 cap is counted from it |
| `LANDING_CREW_PING` | space-separated URLs that tell the crew the internet is back, default `https://github.com https://sonarcloud.io` |
| `WATCHDOG_WAIT` | seconds before the first restart, default 30, doubled after each one |

`gh` must be signed in (or `GH_TOKEN` set) to open the pull request, and `git push` must work without a prompt. The crew removes every `*_TOKEN` and `*_API_KEY` variable from the commands it runs, so git cannot borrow `GH_TOKEN`: use a credential helper that stores the token.

What happened is in `runs/<shift>/night-shift.log`, the morning reports in `runs/<night>/morning-report.md`, and the money in `node crew/costs.mjs runs/<night> ...`.

## Windows: Task Scheduler

Not tested.

1. Save this as `run-shift.cmd` in the project folder (change the two names):

   ```bat
   @echo off
   cd /d "%~dp0"
   if not exist runs\my-shift mkdir runs\my-shift
   node --env-file=.env crew\watchdog.mjs shifts\my-shift.json runs\my-shift >> runs\my-shift\scheduler.log 2>&1
   ```

   `scheduler.log` catches what fails before the watchdog writes its own log, such as `node` not found or a missing `.env`.

2. Create the task in Command Prompt (not PowerShell: it would not expand `%USERNAME%`), signed in as your own user. `/RU` with `/RP *` asks for your Windows password once; that is what lets it run while you are signed out.

   ```bat
   schtasks /Create /TN "Landing Crew shift" /TR "\"C:\path\to\landing-crew\run-shift.cmd\"" /SC DAILY /ST 22:00 /RU "%USERDOMAIN%\%USERNAME%" /RP * /RL LIMITED
   ```

3. A laptop needs three more settings, or the night stops when the charger is pulled or the lid is closed:

   ```powershell
   Set-ScheduledTask -TaskName "Landing Crew shift" -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -WakeToRun -ExecutionTimeLimit (New-TimeSpan -Hours 12))
   powercfg /change standby-timeout-ac 0
   ```

   If `Set-ScheduledTask` refuses because the task stores a password, tick the same boxes in Task Scheduler instead: Conditions tab ("Start only if on AC power" off, "Wake the computer" on) and Settings tab. Then in Control Panel > Power Options > "Choose what closing the lid does", set "When plugged in" to "Do nothing".

Check it with `schtasks /Query /TN "Landing Crew shift" /V /FO LIST`, start it by hand with `schtasks /Run /TN "Landing Crew shift"`, and remove it with `schtasks /Delete /TN "Landing Crew shift" /F`. If `node` is not found, put its full path in `run-shift.cmd` (`where node` shows it).

## Linux: systemd user service

Not tested. `~/.config/systemd/user/landing-crew.service`:

```ini
[Unit]
Description=Landing Crew shift
Wants=network-online.target
After=network-online.target

[Service]
WorkingDirectory=%h/landing-crew
# full path: a user service does not see the PATH of your shell (check with: which node)
ExecStart=/usr/bin/node --env-file=.env crew/watchdog.mjs shifts/my-shift.json runs/my-shift
# like Ctrl-C: the watchdog does not restart a shift that was stopped by hand
KillSignal=SIGINT
TimeoutStopSec=60
```

`~/.config/systemd/user/landing-crew.timer`:

```ini
[Unit]
Description=Start the Landing Crew shift at night

[Timer]
OnCalendar=*-*-* 22:00

[Install]
WantedBy=timers.target
```

```bash
loginctl enable-linger "$USER"   # user services keep running after you log out
systemctl --user daemon-reload
systemctl --user enable --now landing-crew.timer
systemctl --user start landing-crew.service   # to start one now
journalctl --user -u landing-crew -f
```

The service has no `Restart=`: the watchdog does the restarting, and when it gives up after 5 in a row something needs a person.

## Linux or macOS: cron with flock

Not tested. `crontab -e`:

```cron
PATH=/usr/local/bin:/usr/bin:/bin
0 22 * * * cd "$HOME/landing-crew" && mkdir -p runs/my-shift && flock -n /tmp/landing-crew-my-shift.lock node --env-file=.env crew/watchdog.mjs shifts/my-shift.json runs/my-shift >> runs/my-shift/cron.log 2>&1
```

`flock -n` skips the start if last night's watchdog still runs. macOS has no `flock` by default (`brew install flock`). Cron does not wake a sleeping machine.

## GitHub Actions on a schedule

Not tested. The workflow is [examples/night.yml](examples/night.yml). It is kept out of `.github/workflows` so it never runs by itself; copy it there to use it. Keys come from repository secrets: `GEMINI_API_KEY`, `OPENAI_API_KEY` (only if the shift uses `--config-set`), `SONAR_TOKEN`, `SONAR_PROJECT_KEY`, `SONAR_ORGANIZATION` and `CREW_GH_TOKEN` (a fine-grained token with contents and pull-request write access to the fork only).

What it does not solve:

- A hosted runner ends a job after 6 hours. The shift step stops at 320 minutes; a longer shift needs a self-hosted runner.
- Only the spend ledger is carried from one run to the next, in the Actions cache. A night that is cut off starts over the next evening instead of resuming, because its checkout is gone. GitHub drops a cache nobody used for 7 days; then the ledger starts again at $0 and the cap no longer counts the old spend. Set a budget limit on the OpenAI project as well.
- Installing Tirion and the repo to upgrade are placeholder steps: they depend on your Tirion setup and on the target repo.
