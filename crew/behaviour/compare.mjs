// Compares one scenario's outcomes. `production` is 0.3.31 on sqlite3 (what seerr ships),
// `old` is 0.3.31 and `new` is 1.1.4 on the same better-sqlite3 API, so a driver change is not blamed on TypeORM.
import { isDeepStrictEqual } from 'node:util';

// Timestamps made during the run differ between runs; seeded ones are in 2024 and stay exact.
export const normalise = (value, runYear) =>
  JSON.parse(JSON.stringify(value ?? null), (_key, v) =>
    typeof v === 'string' && new RegExp(`^${runYear}-\\d\\d-\\d\\d[T ][\\d:.]+Z?$`).test(v) ? '<now>' : v);

// SQL and log lines are evidence, not behaviour: they are reported but do not decide `same`.
const visible = ({ result, error, state }) => ({ result, error, state });
const same = (a, b) => isDeepStrictEqual(visible(a), visible(b));
const loud = (o) => !!o.error || o.result?.status >= 500;

export function classify({ production, old, new: next, patched }) {
  const unchanged = same(production, next);
  return {
    same: unchanged,
    kind: unchanged ? null : loud(next) && !loud(production) ? 'loud' : 'silent',
    causes: [!same(production, old) && 'driver', !same(old, next) && 'typeorm'].filter(Boolean),
    patchRestores: unchanged ? null : same(production, patched),
    sqlSame: isDeepStrictEqual(old.sql, next.sql),
  };
}
