import test from 'node:test';
import assert from 'node:assert';
import { rmSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { applyBug, bugLines, renderResults, clearOld } from './planted-bugs.mjs';

test('applyBug finds and replaces uniquely, handling CRLF', () => {
  const sample = 'line 1\r\nline 2\r\nline 3\r\n';
  const bug = { id: 'test-bug', find: 'line 2', replace: 'replaced' };
  const res = applyBug(sample, bug);
  assert.strictEqual(res, 'line 1\nreplaced\nline 3\n');
});

test('applyBug throws if not found', () => {
  const sample = 'line 1\nline 2\n';
  const bug = { id: 'test-bug', find: 'missing', replace: 'x' };
  assert.throws(() => applyBug(sample, bug), /Bug find string not found/);
});

test('applyBug throws if multiple matches', () => {
  const sample = 'repeat\nrepeat\n';
  const bug = { id: 'test-bug', find: 'repeat', replace: 'x' };
  assert.throws(() => applyBug(sample, bug), /occurs multiple times/);
});

test('bugLines calculates correct line range for single-line and multi-line replacement', () => {
  const text = 'line 1\nline 2 target\nline 3\n';
  const bug1 = { id: 'b1', find: 'target', replace: 'replaced' };
  const applied1 = applyBug(text, bug1);
  const [s1, e1] = bugLines(applied1, bug1);
  assert.strictEqual(s1, 2);
  assert.strictEqual(e1, 2);

  const textMulti = 'line 1\nline 2 target\nline 3\nline 4\n';
  const bug2 = { id: 'b2', find: 'target\nline 3', replace: 'multi\nline\nreplace\n' };
  const applied2 = applyBug(textMulti, bug2);
  const [s2, e2] = bugLines(applied2, bug2);
  assert.strictEqual(s2, 2);
  assert.strictEqual(e2, 4);
});

test('renderResults shows missed bugs as missed and correct total', () => {
  const bugs = [
    { id: 'bug1', file: 'a.ts', bug: 'breaks A' },
    { id: 'bug2', file: 'b.ts', bug: 'breaks B' }
  ];
  const results = {
    bug1: { checks: { types: { caught: false }, lint: { caught: false }, tests: { caught: 'no tests' }, behaviour: { caught: false } } },
    bug2: { checks: { types: { caught: true }, lint: { caught: false }, tests: { caught: false }, behaviour: { caught: false } } }
  };
  const rendered = renderResults(bugs, results, '.', '2025-01-01', 'abcdef');
  assert.ok(rendered.includes('1 of 2 caught'));
  assert.ok(rendered.includes('bug1'));
  assert.ok(rendered.includes('| bug1 | a.ts | missed | missed | no tests | missed | not run |'));
});

test('a rerun starts without the old output', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'planted-bugs-test-'));
  try {
    const outFile = join(tmp, 'old-hits.json');
    writeFileSync(outFile, 'some content');
    assert.ok(existsSync(outFile));
    clearOld(outFile);
    assert.strictEqual(existsSync(outFile), false);
    // call clearOld again and assert it does not throw
    clearOld(outFile);
    assert.strictEqual(existsSync(outFile), false);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
