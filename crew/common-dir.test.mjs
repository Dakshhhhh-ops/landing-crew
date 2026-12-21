import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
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
