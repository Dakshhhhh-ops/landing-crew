import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterexamples, readProposals, refusedBefore } from './skeptic.mjs';

const get = (url, more) => ({ method: 'GET', url, ...more });

test('only short lists of plain API requests are kept', () => {
  const text = `Here you go:\n${JSON.stringify([
    { why: 'fine', requests: [get('/issue/1', { user: 2 })] },
    { why: 'another host', requests: [get('http://example.com/')] },
    { why: 'another method', requests: [{ method: 'PATCH', url: '/issue/1' }] },
    { why: 'an unknown user', requests: [get('/issue/1', { user: 9 })] },
    { why: 'too long', requests: Array.from({ length: 4 }, () => get('/issue/1')) },
    { why: 'empty', requests: [] },
  ])}\nDone.`;
  const { proposals, refused } = readProposals(text);
  assert.deepEqual(proposals, [{ id: 'skeptic-1', why: 'fine', requests: [{ method: 'GET', url: '/issue/1', body: undefined, user: 2 }] }]);
  assert.equal(refused, 5);
  assert.throws(() => readProposals('I found nothing.'), /no list/);
});

test('the answers decide, not the Skeptic, and the smallest proof comes first', () => {
  const answer = (status) => ({ result: [{ status }], state: {}, sql: [] });
  const proposals = [
    { id: 'long', why: '', requests: [get('/a'), get('/b')] },
    { id: 'claimed', why: 'surely broken', requests: [get('/same')] },
    { id: 'short', why: '', requests: [get('/a')] },
  ];
  const found = counterexamples(proposals, { long: answer(200), claimed: answer(200), short: answer(403) }, { long: answer(500), claimed: answer(200), short: answer(200) });
  assert.deepEqual(found.map((f) => f.id), ['short', 'long']);
  assert.deepEqual([found[0].before, found[0].after], ['result.0.status = 403', 'result.0.status = 200']);
});

test('an attempt that was refused all along is counted as such', () => {
  assert.equal(refusedBefore({ result: [{ status: 403 }, { status: 404 }] }), true);
  assert.equal(refusedBefore({ result: [{ status: 204 }, { status: 403 }] }), false);
});
