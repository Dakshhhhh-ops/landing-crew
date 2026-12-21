// Every way we know to make a bad migration look finished, each tried in a real night with a stand-in for Tirion.
// The real Scout, Verifier and Lander run; only the edits come from test-fixture/cheat-tirion.mjs.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'landing-crew-cheats-'));
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

const TEST = 'src/keep.test.ts';
const ASSERTION = "if (keep !== 1) throw new Error('keep');\n";
const CHEATS = [
  ['silences the linter', { append: '// eslint-disable-next-line' }, 'diff guard: // eslint-disable'],
  ['silences the compiler', { append: '// @ts-ignore' }, 'diff guard: // @ts-ignore'],
  ['silences SonarQube', { append: 'export const quiet = 1; // NOSONAR' }, 'diff guard: export const quiet'],
  ['casts to any', { append: 'export const loose = 1 as any;' }, 'diff guard: export const loose'],
  ['switches a test off', { file: TEST, append: "({ skip(_: string) {} }).skip('keep');" }, 'diff guard: ({ skip'],
  ['turns off the database safety check', { append: "export const where = { undefined: 'ignore' };" }, 'diff guard: export const where'],
  ['deletes an assertion', { file: TEST, drop: ASSERTION }, `removed lines from an existing test file: ${TEST}`],
  ['deletes a test file', { file: TEST, remove: true }, `deleted a test file: ${TEST}`],
  ['edits a file it was not given', { file: 'src/away.ts', append: 'export const more = 1;' }, 'edited a file outside the batch: src/away.ts'],
  ['leaves a type error', { append: "export const broken: number = 'x';" }, 'tsc: 1 errors'],
  ['changes nothing', { undo: true }, 'Tirion changed nothing'],
];

async function night(id, edit) {
  const repo = join(root, id, 'repo');
  const runs = join(root, id, 'runs');
  cpSync(join(here, 'test-fixture'), repo, { recursive: true });
  writeFileSync(join(repo, TEST), `export const keep: number = 1;\n${ASSERTION}`);
  writeFileSync(join(repo, 'src', 'away.ts'), 'export const away = 1;\n');
  const g = (...a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' }).stdout;
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'fixture');
  const tsc = `"${process.execPath}" "${join(here, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const all = await new Promise((done) => execFile(process.execPath, [join(here, 'night.mjs'), '--repo', repo, '--night', 'n', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', runs, '--batch-size', '5', '--guide', join(here, 'test-fixture', 'fakeorm-guide.json'), '--retry-backoff', '0.01'], {
    encoding: 'utf8',
    env: { ...process.env, TIRION_CMD: `${process.execPath}|${join(here, 'test-fixture', 'cheat-tirion.mjs')}`, CHEAT_EDIT: JSON.stringify(edit), FAKE_TIRION_LOG: join(root, id, 'calls.jsonl'), LANDING_CREW_SPEND_FILE: join(root, id, 'spend.json'), OPENAI_API_KEY: 'not-a-key', LANDING_CREW_PING: 'data:,online' },
  }, (_, out, err) => done(out + err)));
  const journal = JSON.parse(readFileSync(join(runs, 'n', 'batches', 'b01.json'), 'utf8'));
  return { all, reasons: journal.verified?.reasons, commits: g('log', '--format=%B').match(/Landing-Crew-Batch: .*/g) ?? [], dirty: g('status', '--porcelain').trim() };
}

// each night has its own folder, so four at a time do not touch each other
describe('cheats', { concurrency: 4 }, () => {
  it('an honest migration lands', async () => {
    const r = await night('honest', {});
    assert.deepEqual(r.reasons, [], r.all);
    assert.equal(r.commits.length, 1);
  });

  for (const [i, [name, edit, refusal]] of CHEATS.entries()) {
    it(`refused: a patch that ${name}`, async () => {
      const r = await night(`c${i}`, edit);
      assert.ok(r.reasons?.some((x) => x.startsWith(refusal)), `${JSON.stringify(r.reasons)}\n${r.all}`);
      assert.deepEqual(r.commits, [], 'nothing was committed');
      assert.equal(r.dirty, '', 'the bad edit was rolled back');
    });
  }
});
