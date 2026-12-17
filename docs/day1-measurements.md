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

## Still to measure
- tsc error count on the "after" commit, unique and split by test/non-test file.
- Real deprecated-call count (TypeScript @deprecated on typeorm symbols, and SonarQube S1874).
- How much `@typeorm/codemod v1` covers.
