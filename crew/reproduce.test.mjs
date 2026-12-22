import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { differencesOf, reproduction } from './reproduce.mjs';

const night = new URL('../runs/shift3-behaviour/', import.meta.url);
const plan = JSON.parse(readFileSync(new URL('plan.json', night), 'utf8'));
const journals = ['b01', 'b02', 'b03'].map((id) => JSON.parse(readFileSync(new URL(`batches/${id}.json`, night), 'utf8')));
const file = (id) => reproduction(differencesOf(plan, journals).find((s) => s.id === id));

test('every open or fixed difference of a night is found, the same one never', () => {
  assert.deepEqual(differencesOf(plan, journals).map((s) => [s.id, s.state]),
    [['issue-create-without-mediaId', 'fixed'], ['jellyfin-link-without-username', 'fixed'], ['user-delete', 'fixed'], ['request-approve-without-tvdb-id', 'fixed']]);
  const same = { id: 'b09', behaviour: [{ id: 'issue-get', old: 1, new: 1 }] };
  const open = { id: 'issue-list', old: 1, new: 2 };
  assert.deepEqual(differencesOf({ needsHuman: [open] }, [same]).map((s) => [s.id, s.state]), [['issue-list', 'open']]);
});

test('a plain request is shown as written in the scenarios, with a command that runs only it', () => {
  const text = file('user-delete');
  assert.match(text, /^# `user-delete`\n/);
  assert.match(text, /- method: `DELETE`\n- path: `\/api\/v1\/user\/3`\n- body: none\n- user: 1/);
  assert.match(text, /Before:\n```text\nresult\.body\.requests\.0\.seasons\.0\.id = 2\n```/);
  assert.match(text, /After the upgrade:\n```text\nresult\.body\.requests\.0\.seasons\.0\.id = missing\n```/);
  assert.match(text, /`server\/routes\/user\/index\.ts:658` in seerr/);
  assert.match(text, /Tirion session: `sess_350885c9d1991ec3`/);
  assert.match(text, /\nnode crew\/behaviour\/run\.mjs work\/seerr work\/reproduce\/user-delete user-delete\n/);
  assert.doesNotMatch(text, /Not a plain request/);
});

test('a decided answer asks about the decision and shows the body', () => {
  const text = file('issue-create-without-mediaId');
  assert.match(text, /A person decided that this must answer 400/);
  assert.match(text, /- body: `\{"issueType":1,"message":"no media"\}`/);
});

test('a scenario that is not a plain request says so and points to its place', () => {
  const lines = readFileSync(new URL('behaviour/scenarios.cjs', import.meta.url), 'utf8').split('\n');
  const at = (id) => lines.findIndex((l) => l.includes(`'${id}'`)) + 1;
  assert.match(file('request-approve-without-tvdb-id'), new RegExp(`Not a plain request: .*crew/behaviour/scenarios\\.cjs line ${at('request-approve-without-tvdb-id')}\\b`));
  assert.doesNotMatch(file('request-approve-without-tvdb-id'), /- method:/);
  assert.match(file('jellyfin-link-without-username'), new RegExp(`- method: \`POST\`[^]*Not a plain request: .*line ${at('jellyfin-link-without-username')}\\b`));
});

test('an id built from a template still gets its request, and no line that does not exist', () => {
  const text = reproduction({ id: 'user-list-role', state: 'open', old: 'a', new: 'b' });
  assert.match(text, /- path: `\/api\/v1\/user\?sort=role&take=2&skip=1`/);
  assert.match(text, /is the new answer acceptable/);
  assert.doesNotMatch(text, /line 0/);
});

test('an id without a scenario gets no request and no command', () => {
  const text = reproduction({ id: 'zod-parse', state: 'open', old: 'a', new: 'b', decision: 'Keep the old text?' });
  assert.match(text, /No scenario with the id `zod-parse`/);
  assert.match(text, /Keep the old text\?/);
  assert.doesNotMatch(text, /node crew\/behaviour\/run\.mjs/);
  assert.match(text, /No Tirion session/);
});

test('an id that is not a safe file name is refused', () => {
  assert.throws(() => reproduction({ id: '../x', state: 'open' }), /not a safe file name/);
});
