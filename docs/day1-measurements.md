# Day 1 measurements (17 Dec 2026)

Target: seerr-team/seerr#3660, typeorm 0.3.31 → 1.1.4.

## Frozen commits
- Before: `a60e1da6`, the parent of the Renovate commit (develop as of 5 Dec 2026).
- After: `6143fc28`, Renovate's "chore(deps): update dependency typeorm to v1" (10 Dec 2026). It changes only `package.json` and `pnpm-lock.yaml`, so every break is in application code.
- PR state on 17 Dec: open, mergeable (no conflict).

## Baseline on typeorm 0.3.31
- `tsc --project server/tsconfig.json --noEmit`: 0 errors (39 s).
- `pnpm test` (node:test): 345 tests, 85 suites, 345 pass, 0 fail. The full run takes 8 min 44 s, so the crew runs only the test files a batch touches.
- seerr requires Node ^22.19 or ^24.22.1 (engine-strict). We use a project-only Node 24.24.0 via pnpm `use-node-version`, without changing the system Node.

## Tirion
- Tirion 0.5.0.983 (Windows x86_64 build, sha256 verified).
- The model is local Ollama `qwen3-8b-12k` (free); it's the only local model Tirion lists as tool-capable.
- Model settings in a checked-in `tirion-settings.toml` are ignored until trusted interactively (`/trust`), so headless runs take them from the user settings file.
- Smoke test (one-line bug fix, headless, `--format result-json`): the fix was correct, but 4 model calls took 15 min, about 10k input tokens each. On a 6 GB RTX 4050 the 8B model runs 46% on the CPU at a 16k context. The run hit `--timeout` (exit 143) with session `sess_…` resumable via `--resume`.
- `vortex` was `null` in the result file (Vortex isn't set up).

## typeorm 1.1.4 ("after" commit)
- `tsc` gives 76 errors (76 unique) in 18 files: 51 in test files and 25 in app code.
- By code: TS2322 ×67 (string-array `relations`/`select`, and `type: 'sqlite'`), TS2551 ×6 (`exist` → `exists`), TS2305 ×2 (`RelationCount` removed), TS2367 ×1.

## Deprecated uses on 0.3.31 (`crew/scout-deprecations.mjs`)
The Scout uses the target repo's TypeScript language service. Import lines don't count as uses.

| Kind | Count | Seen by editors / S1874? |
|---|---|---|
| `exist()` | 6 | yes (TS 6385) |
| `RelationCount` | 2 | yes |
| `relations: [...]` (`FindOptionsRelationByString`, deprecated type alias) | 49 | no |
| `select: [...]` (`FindOptionsSelectByString`, deprecated type alias) | 15 | no |
| **Total** | **72** (51 in test files) | |

The 64 alias uses match an independent grep (`relations: *\[|select: *\[` → 64). SonarQube S1874 is therefore expected to show about 8; the other 64 will be imported as external issues from the Scout's report.

## Still to measure
- The real SonarQube S1874 count (needs a SonarQube Cloud project).

## Official codemod (`npx @typeorm/codemod v1 server/`, codemod 1.0.5)
Run on the typeorm 1.1.4 commit, it edits 16 files (+214 / −73 lines) and takes tsc from **76 → 8** errors. It fixes every test-file error. Left (all app code):
- `RelationCount` ×2: the codemod removes the import but leaves the decorator in place.
- `.exist()` ×2, missed (routes/movie.ts, routes/tv.ts).
- string-array `select` ×3, missed (routes/user/index.ts).
- the `'sqlite'` comparison in utils/nestedTransaction.ts ×1.

So compile errors alone are not a night of work. The crew runs the codemod as step 0 inside a Tirion session, and spends the night on what the codemod can't do: the 8 leftovers, the sqlite → better-sqlite3 driver swap (a new native dependency), the 1.0 behaviour changes (INNER JOIN on non-nullable relations, null in where), and getting the test suite green.

## Model limits
- Groq free tier (checked 17 Dec): every chat model allows 8,000 tokens/min and 100 requests/day. One Tirion request is ≥10k tokens (about 45k with a seerr file), so Groq can't serve Tirion.
- Local qwen3 8B on a 6 GB GPU: a 16k context fits only half on the GPU, and a seerr edit needs ~45k (`context_overflow`).
- So the crew needs a free large-context API (Gemini or Cerebras).
