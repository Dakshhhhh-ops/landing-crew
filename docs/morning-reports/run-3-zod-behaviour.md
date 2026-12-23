> Made again on 23 December 2026 from this night's records in [runs/shift9-zod-behaviour](<../../runs/shift9-zod-behaviour>), with newer report code. The original: [morning-report.md](<../../runs/shift9-zod-behaviour/morning-report.md>).

# NOTHING LANDED: 4 batches refused; 21 behaviour differences unresolved

The crew tried all 4 batches in 1 h 5 min of work. None landed. Why: twice the code does not compile; twice it edited a file outside its batch. The full test suite was not run. The cost was not measured.

Landing Crew morning report for `shift9-zod-behaviour`, package `zod`. 0 of 4 batches landed. Base `c7a41ff`, head `c7a41ff5`.
Time worked: **1 h 5 min**
Night budget: **2976925** of 12000000 tokens used; 0 batches did not start because of it.

The crew was not restarted during this night.

## Do this first

1. Decide on 21 open differences. The first: b02: is the new behaviour of `asset-id-above-safe` acceptable? All of them: [Behaviour differences](#behaviour-differences). Risk: the app answers differently after the change.
2. Run b01, b02, b03, b04 again, or do them by hand: [Not landed](#not-landed). Spent so far: 12 Tirion calls.

![Morning comic](../../runs/shift9-zod-behaviour/morning-comic.svg)

## The night, hour by hour (UTC)

| Hour | Landed | Taken out again | Refused | What else happened |
|---|---|---|---|---|
| 10:00 |  |  | b01, b02, b03 | night started at 10:05 |
| 11:00 |  |  | b04 | full tests not run at 11:10, night finished at 11:10 (`succeeded`) |

## Proven

- 5 behaviour differences fixed

## Not proven

- 4 batches refused
- 21 behaviour differences unresolved

## Your decision

- [ ] b02: is the new behaviour of `asset-id-above-safe` acceptable?
- [ ] `entity-id-word` (`src/tools/schema/common.ts:14`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `entity-id-missing` (`src/tools/schema/common.ts:14`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?

<details><summary>19 more decisions</summary>

- [ ] `create-nested-bad-child` (`src/tools/schema/entity.ts:307`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `create-none` (`src/tools/entity.ts:24`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `sound-bad-slot` (`src/tools/schema/entity.ts:247`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `light-colour-short` (`src/tools/schema/common.ts:3`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `light-too-bright` (`src/tools/schema/entity.ts:115`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `light-bad-type` (`src/tools/schema/entity.ts:107`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `attach-script-array` (`src/tools/entity.ts:320`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `list-limit-text` (`src/tools/entity.ts:158`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `list-limit-high` (`src/tools/entity.ts:158`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `edit-unset-with-value` (`src/tools/entity.ts:16`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `settings-bad-scope` (`src/tools/project.ts:61`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `asset-id-fraction` (`src/tools/schema/common.ts:12`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `asset-id-null` (`src/tools/schema/common.ts:12`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `reimport-unknown-key` (`src/tools/asset.ts:52`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `sprite-bad-frame` (`src/tools/processing.ts:22`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `anim-bad-key-and-value` (`src/tools/animation.ts:8`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `link-no-scheme` (`src/tools/store.ts:84`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] `project-settings-text` (`src/tools/project.ts:94`): Still refused, but Zod words the error differently. Keep the old text or accept the new one?
- [ ] b01, b02, b03, b04: try again, or migrate by hand?

</details>

## Not checked
The impact map was not made again; see the original report.

## Landed
None.

## Not landed
- **Refused** b01, b03 (3 behaviour changes): the code does not compile (b01 7 TypeScript errors, b03 13 TypeScript errors).
- **Refused** b02 (2 behaviour changes): it edited a file outside its batch (2 times); it moved a package back to an older version; the code does not compile; it broke something that worked before; the app still behaves differently after the upgrade (b02 `package-lock.json`, `package.json` and 2 more).
- **Refused** b04 (1 behaviour change): it edited a file outside its batch (2 times); it moved a package back to an older version; the code does not compile (b04 `package-lock.json`, `package.json` and 2 more).

<details><summary>Reasons as recorded, files and Tirion sessions</summary>

- b01: `src/tools/entity.ts`; Tirion session `sess_4265d96b3b7ce9c1`<br>`tsc: 7 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/build.ts(252,52): error TS2345: Argument of type 'ReadableStream<Uint8Array<ArrayBuffer>>' is not assignable to parameter of type 'ReadableStream<any>'. | src/tools/processing.ts(22,15): error TS2554: Exp...`
- b02: `src/tools/schema/common.ts`; Tirion session `sess_5d86ac046846fa63`<br>`edited a file outside the batch's lease lease-shift9-zod-behaviour-b02: package-lock.json`<br>`edited a file outside the batch's lease lease-shift9-zod-behaviour-b02: package.json`<br>`package downgrade: zod 4.6.7 -> 3.25.76`<br>`tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/build.ts(252,52): error TS2345: Argument of type 'ReadableStream<Uint8Array<ArrayBuffer>>' is not assignable to parameter of...`<br>`newly broken: src/tools/schema/common.ts:14 entity-id-word: The MCP tool get_entity answers differently after the upgrade. Before: result.refused = true; result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_entity: Invalid uuid at id"; result.sent.0 = missing. Now:...`<br>`still broken: src/tools/schema/common.ts:12 asset-id-above-safe: The MCP tool get_asset answers differently after the upgrade. Before: result.refused = false; result.text = "ok"; result.sent.0 = ["assets:get",9007199254740992]. Now: result.refused = true; result.text = "MCP error -32602: Input valid...`
- b03: `src/tools/asset.ts`; Tirion session `sess_914bc8dfc70b8cdb`<br>`tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/build.ts(252,52): error TS2345: Argument of type 'ReadableStream<Uint8Array<ArrayBuffer>>' is not assignable to parameter of...`
- b04: `src/tools/store.ts`; Tirion session `sess_406d3368f8fda783`<br>`edited a file outside the batch's lease lease-shift9-zod-behaviour-b04: package-lock.json`<br>`edited a file outside the batch's lease lease-shift9-zod-behaviour-b04: package.json`<br>`package downgrade: zod 4.6.7 -> 3.25.76`<br>`tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 arguments, but got 1. | src/tools/build.ts(252,52): error TS2345: Argument of type 'ReadableStream<Uint8Array<ArrayBuffer>>' is not assignable to parameter of...`

</details>

## Behaviour differences
26 checks recorded, 26 different or incomplete, 21 unresolved.

- b01 `tool-list` (`loud`), used in `src/tools/entity.ts:15`: fixed<br>old `130 tools listed`, upgraded `tools/list fails with "MCP error -32603: Custom types cannot be represented in JSON Schema", so a client sees no tools`, patched `130 tools listed`
- b02 `entity-id-not-rfc` (`silent`), used in `src/tools/schema/common.ts:14`: fixed<br>old `result.refused = false; result.text = "ok"; result.sent.0 = ["entities:get","11111111-2222-3333-4444-555555555555"]`, upgraded `result.refused = true; result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_entity: Invalid UUID at id"; result.sent.0 = miss...`, patched `result.refused = false; result.text = "ok"; result.sent.0 = ["entities:get","11111111-2222-3333-4444-555555555555"]`
- b02 `asset-id-above-safe` (`silent`), used in `src/tools/schema/common.ts:12`: **not fixed**<br>old `result.refused = false; result.text = "ok"; result.sent.0 = ["assets:get",9007199254740992]`, upgraded `result.refused = true; result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_asset: Too big: expected int to be <=900719925474...`, patched `result.refused = true; result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_asset: Invalid input at id"; result.sent.0 = miss...`
- b03 `asset-set-no-value` (`silent`), used in `src/tools/asset.ts:60`: fixed<br>old `result.refused = false; result.text = "ok"; result.sent.0 = ["assets:modify",[{"id":7,"path":"data.opacity"}]]`, upgraded `result.refused = true; result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_assets: Invalid input at edits[0]"; result.sen...`, patched `result.refused = false; result.text = "ok"; result.sent.0 = ["assets:modify",[{"id":7,"path":"data.opacity"}]]`
- b03 `asset-insert-no-value` (`silent`), used in `src/tools/asset.ts:66`: fixed<br>old `result.refused = false; result.text = "ok"; result.sent.0 = ["assets:modify",[{"id":7,"path":"data.layers","op":"insert"}]]`, upgraded `result.refused = true; result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_assets: Invalid input at edits[0]"; result.sen...`, patched `result.refused = false; result.text = "ok"; result.sent.0 = ["assets:modify",[{"id":7,"path":"data.layers","op":"insert"}]]`

<details><summary>21 more differences</summary>

- b04 `link-with-spaces` (`silent`), used in `src/tools/store.ts:84`: fixed<br>old `result.sent.0.3.authorUrl = " https://sketchfab.com/ann lee "`, upgraded `result.sent.0.3.authorUrl = "https://sketchfab.com/ann lee"`, patched `result.sent.0.3.authorUrl = " https://sketchfab.com/ann lee "`
- plan `entity-id-word` (`silent`), used in `src/tools/schema/common.ts:14`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_entity: Invalid uuid at id"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_entity: Invalid UUID at id"`, patched `not measured`
- plan `entity-id-missing` (`silent`), used in `src/tools/schema/common.ts:14`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_entity: Required at id"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_entity: Invalid input: expected string, received undefined at id"`, patched `not measured`
- plan `create-nested-bad-child` (`silent`), used in `src/tools/schema/entity.ts:307`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool create_entities: Array must contain exactly 3 element(s) at entities[0].enti...`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool create_entities: Too small: expected array to have exactly 3 items at entiti...`, patched `not measured`
- plan `create-none` (`silent`), used in `src/tools/entity.ts:24`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool create_entities: Array must contain at least 1 element(s) at entities"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool create_entities: Too small: expected array to have >=1 items at entities"`, patched `not measured`
- plan `sound-bad-slot` (`silent`), used in `src/tools/schema/entity.ts:247`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Number must be less than or equal to 1 at components.sound.s...`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Too big: expected number to be <=1 at components.sound.slots...`, patched `not measured`
- plan `light-colour-short` (`silent`), used in `src/tools/schema/common.ts:3`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Array must contain exactly 3 element(s) at components.light....`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Too small: expected array to have exactly 3 items at compone...`, patched `not measured`
- plan `light-too-bright` (`silent`), used in `src/tools/schema/entity.ts:115`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Number must be less than or equal to 32 at components.light....`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Too big: expected number to be <=32 at components.light.inte...`, patched `not measured`
- plan `light-bad-type` (`silent`), used in `src/tools/schema/entity.ts:107`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Invalid enum value. Expected 'directional' | 'spot' | 'omni'...`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool add_components: Invalid option: expected one of \"directional\"|\"spot\"|\"o...`, patched `not measured`
- plan `attach-script-array` (`silent`), used in `src/tools/entity.ts:320`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool attach_script: Expected object, received array at attributes"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool attach_script: Invalid input: expected record, received array at attributes"`, patched `not measured`
- plan `list-limit-text` (`silent`), used in `src/tools/entity.ts:158`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool list_entities: Expected number, received string at limit"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool list_entities: Invalid input: expected number, received string at limit"`, patched `not measured`
- plan `list-limit-high` (`silent`), used in `src/tools/entity.ts:158`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool list_entities: Number must be less than or equal to 500 at limit"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool list_entities: Too big: expected number to be <=500 at limit"`, patched `not measured`
- plan `edit-unset-with-value` (`silent`), used in `src/tools/entity.ts:16`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_entities: Unrecognized key(s) in object: 'value' at edits[0]"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_entities: Unrecognized key: \"value\" at edits[0]"`, patched `not measured`
- plan `settings-bad-scope` (`silent`), used in `src/tools/project.ts:61`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_settings: Invalid enum value. Expected 'project' | 'projectUser' | 'p...`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_settings: Invalid option: expected one of \"project\"|\"projectUser\"...`, patched `not measured`
- plan `asset-id-fraction` (`silent`), used in `src/tools/schema/common.ts:12`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_asset: Expected integer, received float at id"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_asset: Invalid input: expected int, received number at id"`, patched `not measured`
- plan `asset-id-null` (`silent`), used in `src/tools/schema/common.ts:12`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_asset: Expected number, received null at id"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool get_asset: Invalid input: expected number, received null at id"`, patched `not measured`
- plan `reimport-unknown-key` (`silent`), used in `src/tools/asset.ts:52`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool reimport_assets: Unrecognized key(s) in object: 'quality' at settings"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool reimport_assets: Unrecognized key: \"quality\" at settings"`, patched `not measured`
- plan `sprite-bad-frame` (`silent`), used in `src/tools/processing.ts:22`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_sprite_asset: Array must contain exactly 4 element(s) at props.frames...`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_sprite_asset: Too small: expected array to have exactly 4 items at pr...`, patched `not measured`
- plan `anim-bad-key-and-value` (`silent`), used in `src/tools/animation.ts:8`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_animation_events: Number must be less than or equal to 1 at operation...`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_animation_events: Too big: expected number to be <=1 at operations[0]...`, patched `not measured`
- plan `link-no-scheme` (`silent`), used in `src/tools/store.ts:84`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool store_download: Invalid url at license.authorUrl"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool store_download: Invalid URL at license.authorUrl"`, patched `not measured`
- plan `project-settings-text` (`silent`), used in `src/tools/project.ts:94`: **not fixed**<br>old `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_project_settings: Expected object, received string at settings"`, upgraded `result.text = "MCP error -32602: Input validation error: Invalid arguments for tool modify_project_settings: Invalid input: expected record, received string at ...`, patched `not measured`

</details>

## Quality gate (SonarQube)
Not measured.

## Before and after
| | Before | After |
|---|---|---|
| Planned behaviour changes | 6 | 6 |
| TypeScript errors | not measured | not measured |
| Full test suite | not measured | not run (`nothing landed`) |
| SonarQube open issues | main: 430 | main: 430 |
| SonarQube bugs | main: 392 | main: 392 |
| SonarQube vulnerabilities | main: 2 | main: 2 |
| SonarQube code smells | main: 36 | main: 36 |
| Coverage % (SonarQube) | main: 0.0 | main: 0.0 |
| Duplicated lines % (SonarQube) | main: 11.6 | main: 11.6 |

## The night
- Start: 2026-12-23 10:05 UTC. Last event: 2026-12-23 11:10 UTC (finished, `succeeded`).
- Unattended work: **1 h 5 min** active. Not counted: no gaps found.
- Resumes: 0. Failed Tirion calls retried: 0.
- Batches tried: 4. Extra attempts: 8. Model switches: 0.
- Lessons from earlier nights: 1 used, 4 new.
- Tirion tokens: 2,976,925, all attempts.
- b01: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b02: `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)
- b03: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`)
- b04: `gemini-3.5-flash-lite` (`incomplete`), then `gemini-3.5-flash-lite` (`ok`), then `gemini-3.5-flash-lite` (`ok`)

## Handoffs
33 handoffs in the Omega mailbox, 1 open. Migrator is Tirion; the other roles are code.

- 12-23 10:05 scout -> migrator b01: `1 behaviour change in 1 file`
- 12-23 10:05 scout -> migrator b02: `2 behaviour changes in 1 file`
- 12-23 10:05 scout -> migrator b03: `2 behaviour changes in 1 file`
- 12-23 10:05 scout -> migrator b04: `1 behaviour change in 1 file`
- 12-23 10:10 migrator -> verifier b01: `5 files changed`
- 12-23 10:11 verifier -> migrator b01: `2 checks failed: tsc: 7 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/build.ts(252,52): error TS2345: Argument of typ...`
- 12-23 10:11 migrator -> verifier b01: `repair 1 done`
- 12-23 10:12 verifier -> migrator b01: `2 checks failed: tsc: 7 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/build.ts(252,52): error TS2345: Argument of typ...`
- 12-23 10:12 migrator -> verifier b01: `repair 2 done`
- 12-23 10:13 verifier -> lander b01: `refused after 2 repairs, 1 check failed: tsc: 7 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/build.ts(252,52): error...`
- 12-23 10:13 lander -> herald b01: `refused, nothing committed: tsc: 7 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/build.ts(252,52): error TS2345: Argu...`
- 12-23 10:16 migrator -> verifier b02: `0 files changed`
- 12-23 10:18 verifier -> migrator b02: `3 checks failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 a...`
- 12-23 10:21 migrator -> verifier b02: `repair 1 done`
- 12-23 10:25 verifier -> migrator b02: `6 checks failed: edited a file outside the batch's lease lease-shift9-zod-behaviour-b02: package-lock.json; edited a file outside the batch's lease lease-shift9...`
- 12-23 10:27 migrator -> verifier b02: `repair 2 done`
- 12-23 10:28 verifier -> lander b02: `refused after 2 repairs, 6 checks failed: edited a file outside the batch's lease lease-shift9-zod-behaviour-b02: package-lock.json; edited a file outside the b...`
- 12-23 10:28 lander -> herald b02: `refused, nothing committed: edited a file outside the batch's lease lease-shift9-zod-behaviour-b02: package-lock.json; edited a file outside the batch's lease l...`
- 12-23 10:45 migrator -> verifier b03: `0 files changed`
- 12-23 10:46 verifier -> migrator b03: `1 check failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 ar...`

<details><summary>13 more handoffs</summary>

- 12-23 10:48 migrator -> verifier b03: `repair 1 done`
- 12-23 10:49 verifier -> migrator b03: `1 check failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 ar...`
- 12-23 10:49 migrator -> verifier b03: `repair 2 done`
- 12-23 10:50 verifier -> lander b03: `refused after 2 repairs, 1 check failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): erro...`
- 12-23 10:50 lander -> herald b03: `refused, nothing committed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Exp...`
- 12-23 11:04 migrator -> verifier b04: `0 files changed`
- 12-23 11:04 verifier -> migrator b04: `3 checks failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 a...`
- 12-23 11:07 migrator -> verifier b04: `repair 1 done`
- 12-23 11:07 verifier -> migrator b04: `2 checks failed: tsc: 13 errors: src/tools/asset.ts(150,14): error TS18047: 'raw' is possibly 'null'. | src/tools/asset.ts(332,29): error TS2554: Expected 2-3 a...`
- 12-23 11:09 migrator -> verifier b04: `repair 2 done`
- 12-23 11:10 verifier -> lander b04: `refused after 2 repairs, 4 checks failed: edited a file outside the batch's lease lease-shift9-zod-behaviour-b04: package-lock.json; edited a file outside the b...`
- 12-23 11:10 lander -> herald b04: `refused, nothing committed: edited a file outside the batch's lease lease-shift9-zod-behaviour-b04: package-lock.json; edited a file outside the batch's lease l...`
- 12-23 11:10 herald -> human: `NOTHING LANDED: 0 of 4 batches landed, 4 refused, 0 deferred; read morning-report.md` (open)

</details>

## How the verdict is decided
Fixed rules in code; no model has a say.
- **NOTHING LANDED**: no batch was committed.
- **READY FOR REVIEW**: every planned batch was committed with a passing verification and a SonarQube gate that ran and passed, the full test suite did not fail, and every recorded behaviour difference is fixed.
- **NOT READY**: anything else, including a skipped gate or an unfinished, deferred or refused batch. Missing tests or behaviour checks do not block; they are listed for your decision.
- Time between a stop and a resume, and any silence over 35 minutes, is a gap and not counted as work. Neither is waiting for the internet or a model quota.
