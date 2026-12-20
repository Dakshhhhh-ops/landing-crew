// Preload (NODE_OPTIONS=--require) that lets a repo's own `node:test` runner work on several test files at once,
// without editing the repo. Set by night.mjs --test-files-at-once.
//   TEST_FILES_AT_ONCE: how many test files run side by side.
//   TEST_PRIVATE_DIR: name of an env variable that points the app at its data folder (seerr: CONFIG_DIRECTORY).
//     Each test file gets its own empty folder, so files running side by side never share settings or logs on disk.
// CommonJS on purpose: with --import, Node would load the repo's test files as ES modules.
const { mkdtempSync, mkdirSync } = require('node:fs');
const { syncBuiltinESMExports } = require('node:module');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

if (process.env.NODE_TEST_CONTEXT) { // a test file, started by the runner
  const name = process.env.TEST_PRIVATE_DIR;
  if (name) {
    const dir = mkdtempSync(join(tmpdir(), 'landing-crew-test-'));
    for (const sub of ['db', 'logs']) mkdirSync(join(dir, sub));
    process.env[name] = dir;
  }
} else { // the runner
  const test = require('node:test');
  const { run } = test;
  test.run = (options = {}) => run({
    concurrency: Number(process.env.TEST_FILES_AT_ONCE) || 4,
    ...options, // an explicit concurrency in the repo's runner still wins
    coverageExcludeGlobs: [...(options.coverageExcludeGlobs ?? []), __filename.replaceAll('\\', '/')],
  });
  syncBuiltinESMExports();
}
