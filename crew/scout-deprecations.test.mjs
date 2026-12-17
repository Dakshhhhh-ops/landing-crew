import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
test('scout finds deprecated calls and deprecated type-alias values, nothing else', () => {
  // shortcut: borrows typescript from the seerr checkout; add typescript as a devDependency once the crew has a package.json
  const out = execFileSync(process.execPath, [`${here}scout-deprecations.mjs`, `${here}test-fixture`, 'tsconfig.json', 'fakeorm'], {
    env: { ...process.env, NODE_PATH: `${here}../work/seerr/node_modules` },
  });
  const s = JSON.parse(out);
  assert.equal(s.total, 2);
  assert.deepEqual(s.bySymbol, { exist: 1, 'RelByString (type alias)': 1 });
});
