import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { log } from './night.mjs';

const dir = mkdtempSync(join(tmpdir(), 'landing-crew-log-'));
after(() => rmSync(dir, { recursive: true, force: true }));

// Made up here from pieces, so no scanner takes the source for real keys: the shapes Omega knows, of the right length.
const body = (n) => 'x7Kq2Vb9'.repeat(5).slice(0, n);
const githubToken = ['gh', 'p_', body(36)].join('');
const geminiKey = ['AI', 'za', body(35)].join('');
const session = 'sess_d7f3350dd1d51953';
const sha = 'dd341b196a78173bdde358e398fb03bd78432e00';

test('log.jsonl and the text log keep session, commit and batch, and never a token or a key', (t) => {
  const printed = t.mock.method(console, 'log', () => {});
  const cfg = { night: 'night0', runDir: dir };
  log(cfg, 'migrate.done', { batch: 'b07', session, sha, stderr: `401 for ${githubToken}; retry with ${geminiKey}` });
  log(cfg, 'handoff', { from: 'lander', to: 'gate', batch: 'b07', text: `commit ${sha.slice(0, 8)} by ${githubToken}` });

  const jsonl = readFileSync(join(dir, 'log.jsonl'), 'utf8');
  const text = printed.mock.calls.map((c) => c.arguments.join(' ')).join('\n');
  const [line] = jsonl.trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual([line.batch, line.session, line.sha], ['b07', session, sha]);
  for (const out of [jsonl, text]) {
    for (const kept of [session, sha, 'b07', sha.slice(0, 8)]) assert.ok(out.includes(kept), kept);
    assert.equal(out.includes(githubToken), false);
    assert.equal(out.includes(geminiKey), false);
    assert.equal(out.match(/\[redacted\]/g).length, 3);
  }
});
