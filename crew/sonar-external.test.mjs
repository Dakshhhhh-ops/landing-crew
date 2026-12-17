import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSonar } from './sonar-external.mjs';

test('every Scout hit becomes one external issue under one rule per symbol', () => {
  const out = toSonar({
    package: 'typeorm',
    hits: [
      { file: 'server/a.ts', line: 3, symbol: 'exist' },
      { file: 'server/b.ts', line: 9, symbol: 'exist' },
      { file: 'server/b.ts', line: 12, symbol: 'FindOptionsRelationByString (type alias)' },
    ],
  });
  assert.deepEqual(out.rules.map((r) => r.id), ['deprecated-exist', 'deprecated-findoptionsrelationbystring']);
  assert.equal(out.issues.length, 3);
  assert.deepEqual(out.issues[2].primaryLocation, { message: 'Deprecated typeorm use: FindOptionsRelationByString (type alias)', filePath: 'server/b.ts', textRange: { startLine: 12 } });
  assert.ok(out.rules.every((r) => r.engineId === 'landing-crew-scout' && r.impacts.length === 1));
});
