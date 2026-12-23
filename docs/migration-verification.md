# The same upgrade, three ways

seerr from TypeORM 0.3.31 to 1.1.4, starting from the same bot PR ([seerr#3660](https://github.com/seerr-team/seerr/pull/3660), commit `6143fc28`).

| | Only raise the version | Plus TypeORM's own codemod | Landing Crew |
|---|---|---|---|
| TypeScript errors | 76 in 18 files | 8 | 0 |
| seerr's tests | not run: the code does not compile | 12 test files stop on a compile error | 378 of 378 pass |
| Behaviour before and after | cannot run | cannot run | 35 of 38 scenarios the same, 2 changed by decision, 1 constructed case still differs |
| Deprecated TypeORM uses in seerr | 72 | not measured | 0 |
| Existing 0.3 database opened with 1.1 | not measured | not measured | 14 of 14 tables and 8 of 8 queries the same |

Codemod: `npx @typeorm/codemod v1 server/`, version 1.0.5, run on 17 December 2026. It is good at what it does: 68 of 76 errors gone in one command, and it fixed every error in the test files. The crew starts where it stops.

**What the codemod left:** `@RelationCount` still used after its import was removed (2), `.exist()` (2), `select` with a list of strings (3) and a comparison with the old `'sqlite'` driver name (1).

## Compiling is not the end

To see what is left once the errors are gone, we made a version that compiles and ran 38 scenarios of seerr's real routes on it. Seven answered differently from the old version and the compiler saw none of them. The clearest one: adding a title that is already blocklisted answered 409 instead of 412, so the user reads "Something wrong" instead of "Item already blocklisted".

That version is not the codemod's output, which does not compile. So this shows what a finished compile can still hide, not a fault in the codemod.

One of the seven was built for the test and is not something seerr does. The others, with their files and lines: [behaviour-findings.md](behaviour-findings.md).

## How the final code was checked

All on commit `8a328633` in a fresh clone. Raw output: [runs/final-check/](../runs/final-check/).

| Question | Check |
|---|---|
| Does it compile? | TypeScript: 0 errors |
| Do the old tests pass? | 378 of 378 |
| Does it answer as before? | 35 of 38 scenarios the same; 2 answer 400 because a person decided it; 1 still differs, a constructed case that no seerr code does |
| Does an existing database survive? | 14 of 14 tables and 8 of 8 queries the same, no migration needed |
| Is the new code clean? | SonarQube: passed, 0 issues, 96.7% coverage on new code |

## Did it get slower?

No. `node crew/behaviour/speed.mjs <repo on 0.3> <repo on 1.1> <out.json>` compares both versions. Raw output: [speed.json](../runs/final-check/speed.json).

**Database queries.** The 38 scenarios send 442 queries before the upgrade and 337 after it, and none sends more. 93 of the 105 saved queries are counts: TypeORM 0.3 sent a separate query for the number of requests of a user or seasons of a request, and the new code counts inside the main query. Most of the others come from a request with a missing `mediaId`, which is now refused before it reaches the database.

**Time in milliseconds**, 300 runs of each read, on a database with about 200 media items and 200 requests:

| Read | Half are under, before | after | 95% are under, before | after |
|---|---|---|---|---|
| users with their settings | 2.26 | 0.72 | 5.28 | 1.2 |
| media with requests and seasons | 9.1 | 3.77 | 12.8 | 5.47 |
| a page of requests | 6.23 | 2.89 | 9.31 | 4.02 |
| issues with comments | 3.8 | 1.37 | 6.74 | 1.93 |
| blocklist rows without a user | 1.81 | 0.41 | 4.12 | 0.85 |
| media counted by status | 0.45 | 0.1 | 1.16 | 0.15 |
| requests counted by status | 0.6 | 0.09 | 8.7 | 0.18 |
| the watchlist | 4.03 | 1.47 | 9.1 | 2.27 |

The database driver changed together with TypeORM, so this does not show which of the two made it faster. It ran on a laptop that was also doing other work; the two versions took turns, three rounds each. It is not a test of a large database or of many users at once.

## What this does not prove

- Only SQLite. seerr also supports Postgres, and we did not run it there.
- The scenarios were written by hand, for seerr. Behaviour no scenario touches was not compared.
- We [planted ten bugs](finishing-the-upgrade.md#ten-planted-bugs-7-caught) in the final code and three got past every check.
- This is one upgrade of one project.
