import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { playSuite, preflightLines, recordSuite } from './preflight.mjs';

const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'landing-crew-preflight-')); dirs.push(d); return d; };

test('preflight: the night plays as recorded, and fails once an edge of its workflow is removed', { timeout: 900_000 }, async () => {
  const suite = recordSuite(temp());

  const same = await playSuite(temp(), suite);
  assert.equal(same.passed, true, preflightLines(same).join('\n'));

  const cut = (w) => ({ ...w, edges: w.edges.filter((e) => e.target !== 'verify_b01') });
  const changed = await playSuite(temp(), suite, cut);
  const lines = preflightLines(changed);
  assert.equal(changed.passed, false);
  assert.match(lines.at(-1), /^total: the night does not play the same way, \d+ of the recorded checks failed$/);
});
