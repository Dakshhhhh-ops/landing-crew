// runLimitedSync runs each command from a worker thread; the worker must not load what the night was started with --import.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = mkdtempSync(join(tmpdir(), 'landing-crew-limit-'));
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

test('a module given with --import is loaded once, not again in the worker of runLimitedSync', () => {
  const loads = join(root, 'loads.txt');
  const hook = join(root, 'hook.mjs');
  writeFileSync(loads, '');
  writeFileSync(hook, `import { appendFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(loads)}, 'loaded\\n');\n`);
  const limit = pathToFileURL(join(import.meta.dirname, 'limit.mjs')).href;
  const main = join(root, 'main.mjs');
  writeFileSync(main, `import { runLimitedSync } from ${JSON.stringify(limit)};\nprocess.stdout.write(runLimitedSync('echo ran', process.cwd(), 5000).out);\n`);
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(hook).href, main], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ran/);
  assert.equal(readFileSync(loads, 'utf8'), 'loaded\n');
});
