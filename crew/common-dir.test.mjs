import assert from 'node:assert/strict';
import { join, parse, resolve } from 'node:path';
import { test } from 'node:test';
import { commonDir } from './night.mjs';

const root = resolve('/tmp-common-dir');

test('commonDir returns the shared parent of sibling folders', () => {
  assert.equal(commonDir(join(root, 'a', 'repo'), join(root, 'a', 'runs'), join(root, 'a', 'skeptic')), join(root, 'a'));
});

test('commonDir returns the outer folder when the others are nested in it', () => {
  assert.equal(commonDir(join(root, 'a'), join(root, 'a', 'b'), join(root, 'a', 'b', 'c')), join(root, 'a'));
  assert.equal(commonDir(join(root, 'a', 'b', 'c'), join(root, 'a')), join(root, 'a'));
});

test('commonDir returns the folder itself when all are the same', () => {
  assert.equal(commonDir(join(root, 'a'), join(root, 'a'), join(root, 'a')), join(root, 'a'));
  assert.equal(commonDir(join(root, 'a')), join(root, 'a'));
});

test('commonDir compares whole path segments, not prefixes', () => {
  assert.equal(commonDir(join(root, 'ab'), join(root, 'a')), root);
});

test('commonDir returns the root itself when only the root is shared: / on Linux, C:\\ on Windows', () => {
  const top = parse(root).root;
  assert.equal(commonDir(join(top, 'one', 'repo'), join(top, 'two')), top);
  assert.equal(commonDir(top, join(top, 'one')), top);
});

test('commonDir refuses folders on two Windows drives', { skip: process.platform !== 'win32' }, () => {
  assert.throws(() => commonDir('C:\\a', 'D:\\a'), /C:\\a and D:\\a have no folder in common/);
});
