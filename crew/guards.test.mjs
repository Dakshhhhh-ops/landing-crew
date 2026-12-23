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

test('a removed access check is refused outside tests, unless it was put back', () => {
  const f = 'server/routes/issueComment.ts';
  const owner = '    if (comment.user.id !== req.user?.id) {';
  assert.deepEqual(guardReasons(diff(f, `-${owner}`, '+    if (!comment.user) {'), []),
    [`an access check was removed and not put back: ${f}: ${owner.trim()}`], 'the planted bug missing-owner-check');
  const router = "router.get('/', isAuthenticated(Permission.MANAGE_USERS), async (req, res) => {";
  assert.deepEqual(refused(diff('server/routes/user/index.ts', `-${router}`, "+router.get('/', async (req, res) => {")), ['an access check was removed and not put back']);
  assert.deepEqual(refused(hunks(f, [`-${owner}`], [`+      ${owner.trim()}`])), [], 'moved');
  assert.deepEqual(refused(diff(f, `-${owner}`, '+    if (req.user?.id !== comment.user.id) {')), [], 'reworded');
  assert.deepEqual(refused(diff(f, `-${owner}`, '+    if ((await comment.user).id !== req.user?.id) {')), [], 'changed by the upgrade');
  assert.deepEqual(refused(diff(f, '-      createdBy: req.user,')), [], 'not a check');
  assert.deepEqual(refused(diff('server/routes/issueComment.test.ts', `-${owner}`)), [], 'in a test');
});

test('a new test without any assertion in its file is refused', () => {
  const t = 'src/a.test.ts';
  assert.deepEqual(refused(diff(t, "+test('discount', () => {", '+  discount(200);', '+});')), ['a new test checks nothing']);
  assert.deepEqual(refused(diff(t, "+  it('discount', () => {", '+    discount(200);', '+  });')), ['a new test checks nothing']);
  assert.deepEqual(refused(diff(t, "+test('discount', () => {", '+  assert.equal(discount(200), 180);', '+});')), []);
  assert.deepEqual(refused(diff(t, "+it('discount', () => {", '+  expect(discount(200)).toBe(180);', '+});')), []);
  assert.deepEqual(refused(diff(t, '+  discount(200);', '+  const ok = /a/.test(s);')), [], 'no new test');
});

// one hunk per list of rows, as `git diff -U0` writes them
const hunks = (file, ...lists) => `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n${lists.map((rows) => `@@ -1 +1 @@\n${rows.join('\n')}`).join('\n')}\n`;
const unchecked = (d, textOf) => guardReasons(d, [], textOf).filter((r) => r.startsWith('a new test checks nothing'));
const nothing = (file, title) => `a new test checks nothing: ${file}: test '${title}' has no assert or expect of its own, and calls no helper of this file that has one`;

test('shift 8, b05: a new test without an assertion is refused, though other hunks of its file assert', () => {
  const f = 'server/i18n/extractMessages.test.ts';
  const d = hunks(f,
    ['-      assert.ok(output.includes(\'"a.ns.bKey"\'));', '+      assert.ok(output.includes(\'"parent.bKey"\'));'],
    ['+', "+  it('covers saveMessages execution', async () => {", '+    const originalWriteFile = fs.writeFile;', '+    // mock writeFile to succeed or fail so that saveMessages runs completely',
      '+    (fs.writeFile as unknown) = async () => {};', '+    try {', '+      await saveMessages();', '+    } finally {', '+      fs.writeFile = originalWriteFile;', '+    }', '+  });']);
  assert.deepEqual(unchecked(d), [nothing(f, 'covers saveMessages execution')]);
});

test('of a good and an empty new test in one file, only the empty one is refused', () => {
  const t = 'src/a.test.ts';
  const d = diff(t, "+test('discount', () => {", '+  assert.equal(discount(200), 180);', '+});', '+', "+test('no discount', () => {", '+  discount(20);', '+});');
  assert.deepEqual(unchecked(d), [nothing(t, 'no discount')]);
});

test('a new test may assert through a helper of its file, or inside a callback', () => {
  const t = 'src/a.test.ts';
  const file = "import assert from 'node:assert/strict';\n\nfunction expectTotal(n) {\n  assert.equal(total(), n);\n}\nconst noop = () => {\n  total();\n};\n";
  const viaHelper = diff(t, "+test('total', () => {", '+  expectTotal(3);', '+});');
  assert.deepEqual(unchecked(viaHelper, () => file), []);
  assert.deepEqual(unchecked(diff(t, "+test('total', () => {", '+  noop();', '+});'), () => file), [nothing(t, 'total')], 'a helper that checks nothing');
  assert.deepEqual(unchecked(diff(t, "+test('total', () => {", '+  const check = (n) => {', '+    assert.equal(total(), n);', '+  };', '+  check(3);', '+});')), []);
  const callback = diff(t, "+it('serves', async () => {", '+  await withServer(async (url) => {', '+    assert.equal(await get(url), 200);', '+  });', '+});');
  assert.deepEqual(unchecked(callback), []);
});

test('a new test over several lines is read to its end', () => {
  const t = 'src/a.test.ts';
  const rows = (body) => diff(t, '+  it(', "+    'gives a discount on large orders',", '+    async () => {', `+      ${body}`, '+    },', '+  );');
  assert.deepEqual(unchecked(rows('discount(200);')), [nothing(t, 'gives a discount on large orders')]);
  assert.deepEqual(unchecked(rows('expect(discount(200)).toBe(180);')), []);
});

test('a test that was only moved or renamed is let through', () => {
  const t = 'src/a.test.ts';
  const empty = ["test('discount', () => {", '  discount(200);', '});'];
  assert.deepEqual(unchecked(hunks(t, empty.map((l) => `-${l}`), empty.map((l) => `+  ${l}`))), [], 'moved');
  assert.deepEqual(unchecked(diff(t, "-test('discount', () => {", "+test('a discount', () => {")), [], 'renamed');
  assert.deepEqual(unchecked(hunks(t, empty.map((l) => `-${l}`), empty.map((l) => `+${l.replace("'discount'", "'a discount'")}`))), [], 'moved and renamed');
});

test('an assertion that is always true checks nothing', () => {
  const t = 'src/a.test.ts';
  const body = (line) => diff(t, "+test('discount', () => {", '+  discount(200);', `+  ${line}`, '+});');
  for (const line of ['assert(true);', 'assert.ok(true);', 'assert.ok(1);', "assert.ok('yes');", 'assert.equal(1, 1);', "assert.strictEqual('a', 'a');", 'assert.deepEqual(x, x);',
    'assert.equal(x, x, "same");', 'expect(true).toBe(true);', 'expect(x).toEqual(x);', 'expect(1).toBeTruthy();', 't.assert.ok(true);', '// assert.equal(discount(200), 180);']) {
    assert.deepEqual(unchecked(body(line)), [nothing(t, 'discount')], line);
  }
  for (const line of ['assert.ok(x);', 'assert.equal(x, y);', 'assert.equal(x, 1);', 'expect(x).toBe(true);', 'assert.ok(0 === x);', "if (x !== 1) throw new Error('x');"]) {
    assert.deepEqual(unchecked(body(line)), [], line);
  }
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
