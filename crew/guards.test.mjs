import assert from 'node:assert/strict';
import { test } from 'node:test';
import { downgrades, guardReasons, onlyLoaded, proofVerdict, testsFailed } from './guards.mjs';

const diff = (file, ...rows) => `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n${rows.join('\n')}\n`;
const refused = (d, batch = []) => guardReasons(d, batch).map((r) => r.split(':')[0]);

test('a failed test counts even when the runner ends with exit code 0', () => {
  assert.equal(testsFailed({ code: 0, all: 'ℹ pass 3\nℹ fail 1\n' }), true);
  assert.equal(testsFailed({ code: 0, all: '# pass 3\r\n# fail 0\r\n# cancelled 2\r\n' }), true);
  assert.equal(testsFailed({ code: 0, all: 'ℹ pass 13\nℹ fail 0\nℹ cancelled 0\n' }), false);
  assert.equal(testsFailed({ code: 1, all: '' }), true);
});

test('comments and settings that hide code from a check are refused', () => {
  for (const line of ['/* c8 ignore next 3 */', '/* istanbul ignore file */', '/* v8 ignore start */', '/* node:coverage disable */', '// @ts-nocheck', 'sonar.coverage.exclusions=src/**']) {
    assert.deepEqual(refused(diff('src/a.ts', `+${line}`)), ['a check was told to look away'], line);
    assert.deepEqual(refused(diff('src/a.ts', `-${line}`)), [], 'taking one out is fine');
  }
  assert.deepEqual(refused(diff('src/a.ts', '+const ignore = c8;')), []);
});

test('settings of a check may only change when the batch was given that file', () => {
  for (const f of ['server/tsconfig.json', 'eslint.config.mts', '.eslintrc.json', 'sonar-project.properties', 'vitest.config.ts', '.c8rc.json', 'server/test/index.mts']) {
    assert.deepEqual(refused(diff(f, '+x')), ['changed the settings of a check'], f);
    assert.deepEqual(refused(diff(f, '+x'), [f]), []);
  }
  assert.deepEqual(refused(diff('server/lib/settings/index.ts', '+x')), []);
});

test('weaker assertions, early returns and replaced assertions are refused in tests only', () => {
  const t = 'src/a.test.ts';
  assert.deepEqual(refused(diff(t, '-  assert.equal(a, 3);', '+  assert.ok(a);'), [t]), ['weakened assertions in src/a.test.ts']);
  assert.deepEqual(refused(diff(t, '-  assert.equal(await r.exist(), 3);', '+  assert.equal(await r.exists(), 3);')), []);
  assert.deepEqual(refused(diff(t, '+  if (x) return;')), ['a test may now end before its assertions']);
  assert.deepEqual(refused(diff(t, '+assert.equal = () => {};')), ['replaced an assertion function']);
  assert.deepEqual(refused(diff('src/a.ts', '+  if (x) return;')), []);
  assert.deepEqual(refused(diff(t, '+  const r = assert.equal(a, 1);', '+  return a;')), []);
});

test('a cast through unknown is refused outside tests, unless the line only moved', () => {
  const cast = '  const port = x as unknown as number;';
  assert.deepEqual(refused(diff('src/a.ts', `+${cast}`)), ['the compiler was told to accept a type it had rejected']);
  assert.deepEqual(refused(diff('src/a.ts', `-${cast}`)), [], 'taking one out is fine');
  assert.deepEqual(refused(diff('src/a.ts', `-${cast}`, `+    ${cast.trim()}`)), [], 'moving one is fine');
  assert.deepEqual(refused(diff('src/a.test.ts', `+${cast}`)), []);
  assert.deepEqual(refused(diff('src/a.ts', '+  const port = x as number;')), []);
});

test('a new test without any assertion in its file is refused', () => {
  const t = 'src/a.test.ts';
  assert.deepEqual(refused(diff(t, "+test('discount', () => {", '+  discount(200);', '+});')), ['a new test checks nothing']);
  assert.deepEqual(refused(diff(t, "+  it('discount', () => {", '+    discount(200);', '+  });')), ['a new test checks nothing']);
  assert.deepEqual(refused(diff(t, "+test('discount', () => {", '+  assert.equal(discount(200), 180);', '+});')), []);
  assert.deepEqual(refused(diff(t, "+it('discount', () => {", '+  expect(discount(200)).toBe(180);', '+});')), []);
  assert.deepEqual(refused(diff(t, '+  discount(200);', '+  const ok = /a/.test(s);')), [], 'no new test');
});

test('a lower package version is found, other ranges are left alone', () => {
  const pkg = (dependencies) => JSON.stringify({ dependencies });
  assert.deepEqual(downgrades(pkg({ typeorm: '1.1.4', b: '^2.0.0' }), pkg({ typeorm: '0.3.31', b: '^2.1.0' })), ['package downgrade: typeorm 1.1.4 -> 0.3.31']);
  assert.deepEqual(downgrades(pkg({ a: '1.10.0' }), pkg({ a: '1.9.0' })), ['package downgrade: a 1.10.0 -> 1.9.0']);
  assert.deepEqual(downgrades(pkg({ a: 'workspace:*', b: '1.0.0' }), pkg({ a: '1.0.0', b: 'latest', c: '0.1.0' })), []);
});

test('a file whose functions were never called is reported', () => {
  const lcov = 'SF:src\\a.ts\nFNDA:3,__importDefault\nFNDA:0,apply\nDA:1,1\nend_of_record\nSF:src/b.ts\nFNDA:2,go\nDA:1,1\nend_of_record\nSF:src/c.ts\nFNDA:0,go\nDA:1,0\nend_of_record\n';
  assert.deepEqual(onlyLoaded(lcov, ['src/a.ts', 'src/b.ts', 'src/c.ts']), ['src/a.ts']);
  assert.deepEqual(onlyLoaded(lcov, ['src/b.ts']), []);
});

test('the verdict on a regression test', () => {
  assert.equal(proofVerdict({ code: 1, all: 'ℹ fail 1' }), 'proves the fix');
  assert.equal(proofVerdict({ code: 0, all: 'ℹ fail 1' }), 'proves the fix');
  assert.equal(proofVerdict({ code: 0, all: 'ℹ fail 0' }), 'passes without the fix (weak test)');
  assert.match(proofVerdict({ code: 1, all: "SyntaxError: './a.ts' does not provide an export named 'x'" }), /^not feasible/);
  assert.match(proofVerdict({ code: null, all: '' }), /^not feasible/);
  assert.match(proofVerdict({ code: 1, all: 'pnpm: command not found' }), /^not feasible/, 'no test failed');
});
