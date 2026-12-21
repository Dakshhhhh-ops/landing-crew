// One real night in a small repo of its own: the real Scout, Verifier and Lander, with cheat-tirion.mjs in Tirion's place.
// `edits` is what the stand-in adds to its correct migration, `files` replaces or adds files of the repo before the night.
import { execFile, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fixture = fileURLToPath(new URL('.', import.meta.url));
const crew = join(fixture, '..');

// A repo for `files` with real tests and real coverage: the test next to the batch's file is real, and so is its coverage.
export const SHOP = {
  'package.json': '{ "name": "fault-fixture", "private": true, "type": "module" }\n',
  'tsconfig.json': '{ "compilerOptions": { "strict": true, "noEmit": true, "module": "esnext", "moduleResolution": "bundler", "allowImportingTsExtensions": true, "target": "es2022" }, "include": ["src"] }\n',
  'node_modules/fakeorm/index.js': 'exports.exist = exports.exists = () => true;\n',
  'src/app.ts': 'export {};\n',
  'src/node.d.ts': "declare module 'node:test' { export function test(name: string, run: () => void): void; }\ndeclare module 'node:assert/strict' { const assert: { equal(a: unknown, b: unknown): void; ok(a: unknown): void }; export default assert; }\n",
  'src/price.ts': "import { exist } from 'fakeorm';\nexport const open = (): boolean => exist();\nexport function total(prices: number[]): number {\n  return prices.reduce((a, b) => a + b, 0);\n}\n",
  'src/price.test.ts': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { open, total } from './price.ts';\n\ntest('adds prices', () => {\n  assert.equal(total([1, 2]), 3);\n});\n\ntest('is open', () => {\n  assert.equal(open(), true);\n});\n",
};
export const SHOP_ARGS = ['--test', `"${process.execPath}" --test`, '--coverage', '--experimental-test-coverage --test-reporter spec --test-reporter-destination stdout --test-reporter lcov --test-reporter-destination {file}'];

export async function cheatNight(dir, { edits, files = {}, args = [], starts = 1 }) {
  const repo = join(dir, 'repo');
  const runs = join(dir, 'runs');
  cpSync(fixture, repo, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, name)), { recursive: true });
    writeFileSync(join(repo, name), text, { mode: 0o755 }); // git on Linux skips a hook that may not run
  }
  const g = (...a) => spawnSync(process.env.GIT_EXE ?? 'git', a, { cwd: repo, encoding: 'utf8' }).stdout;
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'fixture');
  const tsc = `"${process.execPath}" "${join(crew, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const { NODE_TEST_CONTEXT, ...env } = process.env; // as if started from a shell, not from inside a test run
  let all = '';
  for (let i = 0; i < starts; i += 1) all += await new Promise((done) => execFile(process.execPath, [join(crew, 'night.mjs'), '--repo', repo, '--night', 'n', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', runs, '--batch-size', '5', '--guide', join(fixture, 'fakeorm-guide.json'), '--retry-backoff', '0.01', ...args], {
    encoding: 'utf8',
    env: { ...env, TIRION_CMD: `${process.execPath}|${join(fixture, 'cheat-tirion.mjs')}`, CHEAT_EDIT: JSON.stringify(edits), FAKE_TIRION_LOG: join(dir, 'calls.jsonl'), LANDING_CREW_SPEND_FILE: join(dir, 'spend.json'), OPENAI_API_KEY: 'not-a-key', LANDING_CREW_PING: 'data:,online' },
  }, (_, out, err) => done(out + err)));
  const journal = JSON.parse(readFileSync(join(runs, 'n', 'batches', 'b01.json'), 'utf8'));
  return { all, journal, runs, reasons: journal.verified?.reasons, commits: g('log', '--format=%B').match(/Landing-Crew-Batch: .*/g) ?? [], dirty: g('status', '--porcelain').trim() };
}
