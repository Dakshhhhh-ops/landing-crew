import assert from 'node:assert/strict';
import { test } from 'node:test';
import { costTable, nightCost } from './costs.mjs';

test('costs: reserved money stays apart from settled, and nights without a report count their commits', () => {
  const ledger = [
    { night: 'n1', batch: 'b01', usd: 0.5, status: 'settled' },
    { night: 'n1', batch: 'b02', usd: 0.25, status: 'corrected' },
    { night: 'n1', batch: 'b03', usd: 1, status: 'reserved' },
    { night: 'n1', batch: 'b04', usd: 0, status: 'never started' },
    { night: 'n2', batch: 'b01', usd: 0.5, status: 'settled' },
  ];
  assert.deepEqual(nightCost(ledger, 'n1'), { usd: 0.75, usdOpen: 1 });
  const runs = [
    { name: 'dir1', events: [{ night: 'n1', event: 'report.written', committed: 3, fixed: 6, activeMs: 1_800_000 }] },
    { name: 'dir2', events: [{ night: 'n2', event: 'land.committed', batch: 'b01' }, { night: 'n2', event: 'land.committed', batch: 'b01' }] },
  ];
  const out = costTable(ledger, runs);
  assert.match(out, /\| n1 \| 3 \| \$0\.7500 \| \$1\.0000 \| 3 \| 6 \| \$0\.2500 \| \$0\.1250 \| 0\.50 \| \$1\.5000 \|/);
  assert.match(out, /\| n2 \* \| 1 \| \$0\.5000 \| \$0\.0000 \| 1 \| — \| \$0\.5000 \| — \| — \| — \|/);
  // the ratios in the totals use only the nights that have that measure
  assert.match(out, /\| \*\*total\*\* \| 4 \| \$1\.2500 \| \$1\.0000 \| 4 \| 6 \| \$0\.3125 \| \$0\.1250 \| 0\.50 \| \$1\.5000 \|/);
  assert.match(out, /Spend cap \$3\.0000: \$1\.2500 settled \+ \$1\.0000 still reserved = \$2\.2500 counted against it, \$0\.7500 left\./);
});
