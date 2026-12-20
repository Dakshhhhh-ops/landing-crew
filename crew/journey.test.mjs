import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderJourney, scrub } from './journey.mjs';

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const at = (min) => new Date(Date.UTC(2026, 11, 20, 20, min)).toISOString();
const ev = (min, event, data = {}) => ({ ts: at(min), event, ...data });
let seq = 0;
const delivery = (batch, step, from, to, text, min, handled = true) => ({
  id: `n/${batch}/${step}`, threadId: batch, sequence: (seq += 1), status: handled ? 'acknowledged' : 'queued', createdAt: at(min), claimedAt: handled ? at(min) : undefined,
  message: { from: { id: from }, to: { id: to }, contentSummary: text },
  ...(handled && { acknowledgement: { status: 'handled', at: at(min + 1) } }),
});
const plan = {
  pkg: 'typeorm', unit: 'SonarQube bug', total: 3,
  batches: [
    { id: 'b01', files: ['src/a.ts'], hits: [{ id: 'AXk1', file: 'src/a.ts', line: 7, symbol: 'typescript:S7727', problem: 'Do not pass f to map; ask ops@example.com' }] },
    { id: 'b02', files: ['src/b.ts'], hits: [{ id: 'src/b.ts TS2322', file: 'src/b.ts', line: 3, symbol: 'TS2322', problem: 'Type x | y' }] },
    { id: 'b03', files: ['src/c.ts'], hits: [{ file: 'src/c.ts', line: 9, symbol: 'exist' }] },
  ],
};
const journals = [
  { id: 'b01', landed: { status: 'committed', sha: SHA }, gateHistory: [{ status: 'ERROR', reason: 'new issues', issues: [{ rule: 'typescript:S1854', file: 'src/a.ts', line: 8 }] }, { status: 'OK', reason: 'quality gate passed', issues: [] }], sonar: { status: 'OK', reason: 'quality gate passed', issues: [], rounds: 1, dashboardUrl: 'https://sonarcloud.io/dashboard?id=o_r&pullRequest=5' } },
  { id: 'b02', landed: { status: 'refused', reasons: ['tsc: 1 errors'] } },
  { id: 'b03' },
];
const events = [
  ev(0, 'night.started'), ev(1, 'handoff', { batch: 'b01' }),
  ev(1, 'migrate.started', { batch: 'b01', attempt: 1, model: 'm1', resume: null }), ev(2, 'migrate.session', { batch: 'b01', session: 'sess_a' }),
  ev(3, 'night.resumed'), ev(3, 'tirion.interrupted', { batch: 'b01', worker: 'w1' }),
  ev(4, 'migrate.started', { batch: 'b01', attempt: 2, model: 'm1', resume: 'sess_a' }), ev(6, 'migrate.done', { batch: 'b01', exit: 0, classification: 'success', session: 'sess_a' }),
  ev(8, 'land.committed', { batch: 'b01', sha: SHA }), ev(9, 'gate.done', { batch: 'b01', status: 'OK', issues: 0 }),
  ev(10, 'migrate.started', { batch: 'b02', attempt: 1, model: 'm1', resume: null }), ev(12, 'repair.done', { batch: 'b02', outcome: 'incomplete', exit: 1 }),
];
const deliveries = [
  delivery('b01', 1, 'scout', 'migrator', '1 SonarQube bug in 1 file', 1), delivery('b01', 2, 'migrator', 'verifier', '1 file changed', 6),
  delivery('b01', 3, 'verifier', 'lander', 'checks passed', 7), delivery('b01', 4, 'lander', 'gate', 'commit a1b2c3d4', 8),
  delivery('b01', 5, 'gate', 'migrator', '1 SonarQube issue: typescript:S1854 src/a.ts:8', 8), delivery('b01', 6, 'migrator', 'verifier', 'repair 1 done', 8),
  delivery('b03', 1, 'scout', 'migrator', '1 deprecated use in 1 file', 1, false),
];
const steps = [
  { recordId: 'r1', status: 'started', input: { nodeId: 'migrate_b01', attempt: 1 }, createdAt: at(1), updatedAt: at(1) },
  { recordId: 'r2', status: 'started', input: { nodeId: 'verify_b01', attempt: 1 }, createdAt: at(6), updatedAt: at(6) },
  { recordId: 'r2', status: 'succeeded', input: { nodeId: 'verify_b01', attempt: 1 }, createdAt: at(6), updatedAt: at(8) },
];

test('a journey follows each batch through Tirion, the mailbox, the commit and SonarQube, honestly', () => {
  const { text, found } = renderJourney({ night: 'n', plan, journals, events, deliveries, steps, repoUrl: 'https://github.com/o/r.git', guide: { exist: 'Call .exists().' } });
  assert.equal(found, 1);
  assert.ok(!text.includes('ops@example.com'));
  assert.equal(text.match(/```mermaid\nsequenceDiagram/g).length, 3);
  assert.match(text, /^## b01: landed; SonarQube gate passed$/m);
  assert.match(text, /^## b02: refused: tsc: 1 errors$/m);
  assert.match(text, /^## b03: still open: the last handoff is scout -> migrator, queued$/m);
  assert.ok(text.includes('[`AXk1`](<https://sonarcloud.io/project/issues?id=o_r&open=AXk1>), rule `typescript:S7727` at `src/a.ts:7`'));
  assert.ok(text.includes('compile error `TS2322` at `src/b.ts:3`: `Type x \\| y`'));
  assert.ok(text.includes('deprecated use `exist` at `src/c.ts:9`: `Call .exists().`'));
  assert.match(text, /`cut off: the night stopped during this call \(next start [^)]+\); on resume Omega's SubagentSupervisor marked worker w1 interrupted`/);
  assert.match(text, /\| 2 \| [^|]+ \| 2 min 0 s \| 2 \| `sess_a` \| `m1` \| resume \| `success, exit 0` \|/);
  assert.match(text, /\| repair \| `incomplete, exit 1` \|/);
  assert.ok(text.includes(`[\`a1b2c3d4\`](<https://github.com/o/r/commit/${SHA}>)`));
  assert.ok(text.includes('  G->>M: 1 SonarQube issue: typescript:S1854 src/a.ts:8'));
  assert.match(text, /round 0: `ERROR`, `new issues`, 1 issue: `typescript:S1854 src\/a.ts:8`/);
  assert.match(text, /\| migrate_b01 \| 1 \| started; no end in the journal: the night stopped here and a resume finished it \|/);
  assert.match(text, /Not reached: nothing was committed\./);
  assert.match(text, /Note over S,H: still open/);
});

test('scrub hides key-shaped strings and e-mail addresses only', () => {
  const { text, found } = scrub(`token ghp_${'a'.repeat(36)} by a@b.io, commit ${SHA}`);
  assert.equal(found, 2);
  assert.equal(text, `token <redacted> by <email>, commit ${SHA}`);
});
