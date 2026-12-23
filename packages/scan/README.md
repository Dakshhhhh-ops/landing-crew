# landing-crew

Shows what a Landing Crew night would do with a TypeScript repo, without changing it.

```
npx landing-crew scan [folder] --pkg <name>
```

It reads the repo and reports:

- `tsconfig`: the tsconfig it read, and how many of the project's own files (outside node_modules) it covers.
- `not scanned`: other tsconfig*.json files in the folder or one level down. Scan one with `--tsconfig`.
- `TypeScript`: the version that measured. The folder's own when it loads, else the one that came with this package; the output says which.
- `package`: the package you named, as installed.
- `type errors`: every error `tsc --noEmit` reports, in how many files, and how many batches a night would make of them.
- `deprecated uses`: uses of the package's deprecated symbols, and in how many files.
- `batches`: how many batches a night would make of the deprecated uses, grouped by file (a file is never split, so a batch can hold more than 5), about 5 uses each; then each batch with its uses and files.
- The last line says this is the most a night would plan: a real night only takes the uses its migration guide has an entry for.

A number that could not be measured says `not measured` with the reason, never 0. That includes a tsc run that was stopped or crashed, and a configuration error, after which tsc checks no types.

Start the scan in the repo, or in a folder above it and name the repo as `folder`: a path outside the folder you start in is refused.

## Options

- `folder`: the repo to scan, by default the current folder.
- `--pkg <name>`: the package whose deprecated uses to count. Required.
- `--tsconfig <file>`: relative to the folder, by default `tsconfig.json`.
- `--json`: the same as JSON, with the file paths of each batch; a value not measured is `null`, with the reason under `notMeasured`.
- `--help`, `--version`.

## What it does not do

It only reads. It needs no key and no model, sends nothing anywhere, and writes nothing into the scanned folder (tsc's build info for an incremental project goes to a temporary folder, removed afterwards).

The night itself (Tirion editing, SonarQube judging, Omega resuming) runs from the GitHub repo: https://github.com/Dakshhhhh-ops/landing-crew
