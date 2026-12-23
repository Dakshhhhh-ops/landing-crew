# A second target: Zod 3 to 4 in PlayCanvas editor-mcp-server

**The crew has not finished this upgrade.** A first night ran and [nothing landed](#the-first-night-nothing-landed), and neither did the 5 batches of [23 December](three-runs.md#run-3-23-december). This page shows a real project, its state before and after the version bump, and a frozen list of answers to hold the upgrade against. Nothing was sent to PlayCanvas.

| | |
|---|---|
| Project | [playcanvas/editor-mcp-server](https://github.com/playcanvas/editor-mcp-server), which lets AI agents control the PlayCanvas game editor |
| Commit | `4da39f086d4904dd937cd76ac2beb0459c040e3b` (version 0.8.0, 15 Dec 2026) |
| Licence | MIT |
| Size | 6,940 lines of TypeScript, 5,277 of them in `src/` |
| Upgrade | Zod 3.25.76 to 4.6.7 |

Why this one: it is small and active, its tests need no outside service, and Zod decides what each of its tools accepts. We read the code of 8 public projects. One was already on Zod 4 and one listed Zod without using it. Of the other six, this one uses Zod in the most files (19).

## Numbers

Measured on 21 and 22 Dec 2026, on Windows with Node 24.14.

| | Zod 3.25.76 | Zod 4.6.7, only the version changed | Zod 4.6.7 after the public codemod |
|---|---|---|---|
| Type errors | 2 | 13 | 4 |
| The project's tests | 39 of 39 pass | 39 of 39 pass | 39 of 39 pass |
| The server can list its tools | yes, 130 | **no** | **no** |
| Our 54 fixed tool calls: same answer | baseline | 29 | 29 |
| Same refusal, other wording | | 20 | 20 |
| Different behaviour | | 5 | 5 |

- The 2 type errors on Zod 3 are the project's own and have nothing to do with Zod. The 11 new ones all come from `z.record()` with one argument.
- The codemod is [zod-v3-to-v4](https://github.com/nicoespeon/zod-v3-to-v4) 1.22.5. It reported that it failed on `src/tools/asset.ts` and then that all files were migrated. Two `z.record()` errors are left in that file.

## What changed

The compiler and the project's tests report none of these.

| What a client does | On Zod 3 | On Zod 4 | Where |
|---|---|---|---|
| Asks the server for its tools | 130 tools | Error: "Custom types cannot be represented in JSON Schema" | `z.custom()` in `src/tools/entity.ts:15` and `src/tools/project.ts:66` |
| Uses an entity id that has the shape of a UUID but breaks the standard | accepted | refused | `src/tools/schema/common.ts:14` |
| Sets an asset property without a value | sent to the editor | refused | `src/tools/asset.ts:60` |
| Inserts into an asset list without a value | sent to the editor | refused | `src/tools/asset.ts:66` |
| Uses asset id 9007199254740992, above the safe integer limit | sent to the editor | refused | `src/tools/schema/common.ts:12` |
| Gives an author link with spaces around it | sent as typed | spaces removed | `src/tools/store.ts:84` |

The first one matters most. An AI client starts by asking for the tool list, so after the bump it cannot use the server, while all 39 tests are green. We also saw it by starting the real server on both versions, outside the test script.

The other five are edge cases, and the new answer may be the better one for some of them. That is a decision for a person. We do not know if real PlayCanvas projects contain such ids.

An example of new wording: a missing id was "Required at id" and is now "Invalid input: expected string, received undefined at id".

## How it was checked

[crew/zod-behaviour/run.mjs](../crew/zod-behaviour/run.mjs) connects a real MCP client to the project's own tools and sends the [54 calls](../crew/zod-behaviour/cases.mjs). It records the answer and what would have gone to the editor, which is replaced by a stand-in. The calls and the Zod 3 answers were committed (`c7acc3e`) before the first run on Zod 4. The answers have a SHA-256, `b6f8376934d38e11023fe232562d5b48972989308647adf1cc5ec98a6c8d6caf`, and the script stops if they do not match it.

The calls were written with Zod's migration guide in mind, so they show that changes exist, not how common they are. After the first Zod 4 run the script was changed once: it used to crash when the tool list failed, and now reports it. The calls and the frozen answers were not changed.

## Repeat it

In the Landing Crew folder, after `npm ci`:

```bash
git init -q work/zod-target-v4 && cd work/zod-target-v4
git fetch -q --depth 1 https://github.com/playcanvas/editor-mcp-server 4da39f086d4904dd937cd76ac2beb0459c040e3b
git checkout -q -b landing-crew/zod4 FETCH_HEAD
npm install --ignore-scripts --save-dev --save-exact zod@4.6.7
git commit -qam "Bump zod to 4.6.7"
npx --no-install tsc --noEmit      # 13 errors
node --test                        # 39 pass, about 70 seconds
cd ../..
node crew/zod-behaviour/run.mjs work/zod-target-v4 work/zod4.json
```

The last line counts 6 to fix: the 5 calls and the tool list.

## The first night: nothing landed

The compile-errors night ran on 22 December 2026, 00:31 to 00:42 IST, on the free `gemini-3.1-flash-lite` ([report](../runs/zod-compile-errors/morning-report.md), [log](../runs/zod-compile-errors/log.jsonl)). All of it was one Tirion session, `sess_81784cba27f82c33`.

| Try | What Tirion did | What the Verifier found |
|---|---|---|
| 1 | Used all 12 model requests. Our record says no file changed, but the error in `build.ts` reads differently afterwards, so it did edit something | the same 13 errors |
| Repair 1 | Changed files | still 13 errors, one of them new |
| Repair 2 | Changed more files | a syntax error in `src/tools/asset.ts:337` |

The Verifier refused it and the crew took the work out again. The single error at the end does not mean that 12 were fixed: TypeScript reports a syntax error before it checks any types. The behaviour night has not run, because it needs this one to land first.

## The nights to run

Compile errors first. They go in one batch, because the Verifier wants zero type errors after each batch. That batch therefore includes the project's 2 old errors.

```bash
node --env-file=.env crew/night.mjs --repo work/zod-target-v4 --night zod-compile-errors --pkg zod \
  --tsconfig tsconfig.json --tsc "npx --no-install tsc --noEmit" --lint "npx --no-install eslint" --test "node --test" \
  --scout "node crew/scout-tsc.mjs \"npx --no-install tsc --noEmit\"" --batch-size 100
```

When that has landed, the behaviour:

```bash
node --env-file=.env crew/night.mjs --repo work/zod-target-v4 --night zod-behaviour --pkg zod \
  --tsconfig tsconfig.json --tsc "npx --no-install tsc --noEmit" --lint "npx --no-install eslint" --test "node --test" \
  --scout "node crew/zod-behaviour/run.mjs" --edit-under src/ --batch-size 1
```

Both use the free default model, push nothing and open no PR. Everything before the first model call was tried with these options: the Scout, the plan (8 entries in 1 batch, then 6 in 4 batches), the prompts and the choice of tests. The type check, the linter and the tests also run by themselves. The [Zod guide](../crew/migrations/zod.json) is loaded by both nights, but its texts only reach Tirion in a night without `--scout`, which would find 37 deprecated uses.

## Not done

- The one night so far failed, on the smallest free model. We cannot say if the crew can finish this upgrade.
- The behaviour night was planned on the bumped code, not on code with the compile errors fixed.
- The coverage check and the SonarQube gate are not set up for this project.
- How the 130 published tool descriptions differ on Zod 4 is unknown while the list fails. The script counts them once it works, but does not send them back as work.
- Tools that need a live editor, a file or a download were not called.
