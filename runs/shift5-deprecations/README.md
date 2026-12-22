# Shift 5: stopped by hand, nothing landed

Started 22 December 2026. **It is not an unattended night and we do not count it as one.**

- 17:16 IST: first start. It died within about two minutes without an error. We think its console window was closed; we cannot prove it.
- 17:19 IST: second start, without a window.
- 17:36 IST (12:06:25 UTC): during the second repair of b01, a git command in the Tirion session was cut off and left `.git/index.lock` behind.
- 17:38 IST: b01 was refused for a real reason: 2 deprecated uses were left in its files. The crew then had to put the files back. Git refused because of the lock, and the crew ignored that. b02 started on top of b01's rejected edits.
- 17:41 IST: we stopped the night. With the lock there, no batch could have been committed.

What was in the working tree at the stop, never judged as one change: [unfinished-change.diff](unfinished-change.diff).
