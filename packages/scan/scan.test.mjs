import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planBatches } from './src/batches.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const bin = join(here, 'bin', 'landing-crew.mjs');
const fixture = join(here, '..', '..', 'crew', 'test-fixture');
const run = (cwd, ...args) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', timeout: 120_000 });

// A copy of the fixture's package in a folder of its own, with the given tsconfig and sources.
function tempRepo(t, tsconfig, sources = { 'src/app.ts': 'export const a = 1;\n' }) {
  const dir = mkdtempSync(join(tmpdir(), 'landing-crew-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(join(fixture, 'node_modules', 'fakeorm'), join(dir, 'node_modules', 'fakeorm'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{ "private": true }');
  if (tsconfig) writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify(tsconfig));
  for (const [file, text] of Object.entries(sources)) {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}
const listAll = (dir) => readdirSync(dir, { recursive: true }).map(String).sort();

test('--json gives the numbers of the fixture', () => {
  const r = run(fixture, 'scan', '--pkg', 'fakeorm', '--json');
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(r.stdout);
  assert.equal(s.ownFiles, 1);
  assert.deepEqual(s.typeErrors, { errors: 0, files: 0, batches: 0 });
  assert.deepEqual(s.deprecatedUses, { uses: 2, files: 1 });
  assert.deepEqual(s.batches, [{ id: 'b01', uses: 2, files: ['src/app.ts'] }]);
  assert.deepEqual(s.notMeasured, {});
  assert.equal(s.typescript.folderOwn, true);
});

test('the text output says what was measured and how', () => {
  const r = run(join(fixture, '..'), 'scan', 'test-fixture', '--pkg', 'fakeorm');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^tsconfig +tsconfig\.json, 1 file of the project's own$/m);
  assert.match(r.stdout, /^TypeScript +\d+\.\d+\.\d+, the folder's own$/m);
  assert.match(r.stdout, /^type errors +0 in 0 files, 0 batches$/m);
  assert.match(r.stdout, /^deprecated uses +2 in 1 file$/m);
  assert.match(r.stdout, /^batches +1 for the deprecated uses, grouped by file, about 5 uses each$/m);
  assert.match(r.stdout, /^ {2}b01 +2 uses in 1 file$/m);
  assert.match(r.stdout, /\n {2}This is the most a night would plan: .+\n$/);
});

test('every error says what to do, with its exit code', (t) => {
  const usage = run(fixture, 'scan');
  assert.equal(usage.status, 2);
  assert.match(usage.stderr, /--pkg is missing[\s\S]*usage: landing-crew scan/);
  const unknown = run(fixture, 'scan', '--pkg', 'fakeorm', '--colour');
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /usage: landing-crew scan/);
  const bare = tempRepo(t, null);
  const noConfig = run(bare, 'scan', '.', '--pkg', 'fakeorm', '--json');
  assert.equal(noConfig.status, 1);
  assert.match(noConfig.stderr, /^no tsconfig\.json in .+: give the right one with --tsconfig\n$/);
  const dir = tempRepo(t, { include: ['src'] });
  const notInstalled = run(dir, 'scan', '--pkg', 'nosuchorm');
  assert.equal(notInstalled.status, 1);
  assert.match(notInstalled.stderr, /^nosuchorm is not installed in .+: run npm install there, or check --pkg\n$/);
  rmSync(join(dir, 'node_modules'), { recursive: true });
  const noModules = run(dir, 'scan', '--pkg', 'fakeorm');
  assert.equal(noModules.status, 1);
  assert.match(noModules.stderr, /^.+ has no node_modules: run npm install there first\n$/);
  assert.equal(noModules.stdout, '');
});

test('--version prints the version of the package', () => {
  const r = run(here, '--version');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), JSON.parse(readFileSync(join(here, 'package.json'), 'utf8')).version);
});

test('an incremental tsconfig leaves nothing behind in the folder', (t) => {
  const dir = tempRepo(t, { compilerOptions: { incremental: true, strict: true }, include: ['src'] });
  const before = listAll(dir);
  const r = run(dir, 'scan', '.', '--pkg', 'fakeorm', '--json');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).typeErrors, { errors: 0, files: 0, batches: 0 });
  assert.deepEqual(listAll(dir), before);
});

test('a type error that occurs twice is counted twice, and another TypeScript is named', (t) => {
  const dir = tempRepo(t, { compilerOptions: { strict: true }, include: ['src'] }, {
    'src/a.ts': "export const a: number = 'x';\nexport const b: number = 'x';\n",
    'src/b.ts': "export const c: number = 'x';\n",
  });
  const s = JSON.parse(run(dir, 'scan', '--pkg', 'fakeorm', '--json').stdout);
  assert.deepEqual(s.typeErrors, { errors: 3, files: 2, batches: 1 });
  assert.deepEqual(s.deprecatedUses, { uses: 0, files: 0 });
  assert.deepEqual(s.batches, []);
  assert.equal(s.typescript.folderOwn, false);
});

test('a configuration error next to a type error is not measured, with its line', (t) => {
  const dir = tempRepo(t, { compilerOptions: { strict: true, types: ['not-there'] }, include: ['src'] }, {
    'src/a.ts': "export const a: number = 'x';\n",
  });
  const s = JSON.parse(run(dir, 'scan', '--pkg', 'fakeorm', '--json').stdout);
  assert.equal(s.typeErrors, null);
  assert.match(s.notMeasured.typeErrors, /configuration error .*error TS2688/);
});

test('a tsconfig with no files of its own is not measured, and the others are listed', (t) => {
  const dir = tempRepo(t, { files: [], references: [{ path: './server' }] }, {
    'server/tsconfig.json': JSON.stringify({ compilerOptions: { composite: true }, include: ['.'] }),
    'server/a.ts': 'export const a = 1;\n',
  });
  const s = JSON.parse(run(dir, 'scan', '--pkg', 'fakeorm', '--json').stdout);
  assert.equal(s.typeErrors, null);
  assert.equal(s.deprecatedUses, null);
  assert.equal(s.batches, null);
  assert.match(s.notMeasured.typeErrors, /no files of its own/);
  assert.deepEqual(s.notScanned, ['server/tsconfig.json']);
  const text = run(dir, 'scan', '--pkg', 'fakeorm').stdout;
  assert.match(text, /^type errors +not measured: .*no files of its own/m);
  assert.match(text, /^not scanned +server\/tsconfig\.json \(--tsconfig server\/tsconfig\.json\)$/m);
});

test('a folder or tsconfig outside the folder the scan was started in is refused', (t) => {
  const dir = tempRepo(t, { include: ['src'] });
  const up = run(dir, 'scan', '..', '--pkg', 'fakeorm');
  assert.equal(up.status, 1);
  assert.match(up.stderr, /^.+ is outside .+: start the scan in that folder instead\n$/);
  assert.equal(up.stdout, '');
  const cfg = run(dir, 'scan', '--pkg', 'fakeorm', '--tsconfig', '../tsconfig.json');
  assert.equal(cfg.status, 1);
  assert.match(cfg.stderr, /^\.\.\/tsconfig\.json is outside .+: the tsconfig must be inside the folder you start the scan in\n$/);
});

test('planBatches never splits a file', () => {
  const hits = (file, n) => Array.from({ length: n }, (_, i) => ({ file, line: i + 1 }));
  const batches = planBatches([...hits('a.ts', 3), ...hits('b.ts', 4), ...hits('c.ts', 7), ...hits('d.ts', 1)], 5);
  assert.deepEqual(batches.map((b) => [b.id, b.files, b.hits.length]), [['b01', ['a.ts'], 3], ['b02', ['b.ts'], 4], ['b03', ['c.ts'], 7], ['b04', ['d.ts'], 1]]);
});
