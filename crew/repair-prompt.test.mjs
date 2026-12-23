// The repair prompt: a refusal goes to Tirion as the refutation of Omega's unverified handoff, whole, with the crew's rules last.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { refutedPrompt } from './repair-prompt.mjs';
import { tirionFixPrompt } from './sonar-gate.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const LONG = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' '); // about 3,500 characters, far over Omega's 1,200

test('the refusal is the refutation, the context comes before it and the rules after it, the last rule saying they win', () => {
  const p = refutedPrompt({ role: 'Verifier', refusal: ['rejected:', '- tsc: 1 errors'], context: 'Edit only these files: a.ts.', rules: ['Do not run builds or linters.'] });
  assert.ok(p.indexOf('Edit only these files: a.ts.') < p.indexOf('INDEPENDENT VERIFIER REFUTATION'));
  assert.match(p, /An independent Verifier refuted a prior attempt/);
  assert.match(p, /Decisive disagreement: rejected: - tsc: 1 errors\n/);
  assert.ok(p.indexOf('RE-RUNNING the relevant check') < p.indexOf('Do not run builds or linters.'));
  assert.match(p, /the rules above win: run nothing they forbid, give no proof, and leave the checking to the crew, which runs every check itself\.$/);
});

test('a long SonarQube finding reaches the prompt whole', () => {
  const p = tirionFixPrompt([{ rule: 'r', severity: 'LOW', file: 'a.ts', line: 3, message: LONG }], ['a.ts']);
  assert.ok(p.includes(`- a.ts:3 [r, LOW] ${LONG}`), p);
  assert.match(p, /^Edit only these files: a\.ts\.$/m);
});

// The Verifier's path in a real night: the first edit does not compile, and tsc says so at length.
test("a long refusal of the Verifier reaches the repair prompt whole", () => {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-repair-'));
  dirs.push(dir);
  const repo = join(dir, 'repo');
  cpSync(join(here, 'test-fixture'), repo, { recursive: true });
  const g = (...a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' });
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'fixture');
  writeFileSync(join(dir, 'tsc.mjs'), `import { execSync } from 'node:child_process';
if (execSync('git diff HEAD', { encoding: 'utf8' }).includes('broken')) { console.log('src/app.ts(1,1): error TS2322: ${LONG}'); process.exit(1); }
`);
  const prompts = join(dir, 'prompts.jsonl');
  const r = spawnSync(process.execPath, [join(here, 'night.mjs'), '--repo', repo, '--night', 'n1', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', `"${process.execPath}" "${join(dir, 'tsc.mjs')}"`, '--runs', join(dir, 'runs'), '--batch-size', '1', '--guide', join(here, 'test-fixture', 'fakeorm-guide.json'), '--retry-backoff', '0.01'], {
    env: { ...process.env, TIRION_CMD: `${process.execPath}|${join(here, 'test-fixture', 'fake-tirion.mjs')}`, FAKE_TIRION_LOG: join(dir, 'calls.jsonl'), FAKE_TIRION_PROMPTS: prompts, FAKE_TIRION_BAD_FIRST: 'b01', LANDING_CREW_SPEND_FILE: join(dir, 'spend.json'), LANDING_CREW_PING: 'data:,online' },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const [reason] = JSON.parse(readFileSync(join(dir, 'runs', 'n1', 'batches', 'b01.json'), 'utf8')).repairReasons[0];
  assert.ok(reason.length > 1200, `a reason Omega would cut: ${reason.length} characters`);
  const repair = lines(prompts).find((p) => p.batch === 'b01' && p.prompt.includes('repair.'))?.prompt;
  assert.ok(repair?.includes(reason), repair);
  for (const kept of ['The crew checked your change and rejected it:', 'Edit only these files:', 'Undo any change you made outside that scope.', 'Do not run builds or linters']) assert.ok(repair.includes(kept), kept);
  assert.ok(repair.trimEnd().endsWith('which runs every check itself.'), 'the rule that the crew checks comes last');
});
