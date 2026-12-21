// Compares one scenario's outcomes. `production` is 0.3.31 on sqlite3 (what seerr ships),
// `old` is 0.3.31 and `new` is 1.1.4 on the same better-sqlite3 API, so a driver change is not blamed on TypeORM.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

// The answers from before the upgrade. If they could change during a night, the comparison would prove nothing.
export const BASELINE_SHA256 = 'e663123decd6859f73681886e8883be2d07212096f827ba3c0ded02e0257895f';
export function frozenBaseline(text, expected = BASELINE_SHA256) {
  const answers = JSON.parse(text);
  // hashing the parsed value keeps line endings out of it
  if (createHash('sha256').update(JSON.stringify(answers)).digest('hex') !== expected) throw new Error('the saved answers from before the upgrade were changed; restore crew/behaviour/baseline.json');
  return answers;
}

// Timestamps made during the run differ between runs; seeded ones are in 2024 and stay exact.
export const normalise = (value, runYear) =>
  JSON.parse(JSON.stringify(value ?? null), (_key, v) =>
    typeof v === 'string' && new RegExp(`^${runYear}-\\d\\d-\\d\\d[T ][\\d:.]+Z?$`).test(v) ? '<now>' : v);

// SQL and log lines are evidence, not behaviour: they are reported but do not decide `same`.
const visible = ({ result, error, state }) => ({ result, error, state });
const same = (a, b) => isDeepStrictEqual(visible(a), visible(b));
const loud = (o) => !!o.error || o.result?.status >= 500;
export const meetsDecision = (decided, after) => after?.result?.status === decided.status;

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

// The places where two outcomes differ, as short text for a prompt and the report.
export function differences(before, after) {
  const found = [];
  const walk = (a, b, path) => {
    if (isDeepStrictEqual(a, b)) return;
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], [...path, k]);
    } else found.push({ path, a, b });
  };
  walk(visible(before), visible(after), []);
  const text = (side) => found.slice(0, 6).map((f) => `${f.path.join('.')} = ${f[side] === undefined ? 'missing' : JSON.stringify(f[side]).slice(0, 200)}`).join('; ')
    + (found.length > 6 ? `; and ${found.length - 6} more` : '');
  // Scenarios with the same symptom (same field, same kind of change) most likely share one cause.
  const group = [...new Set(found.map((f) => `${f.path.slice(-3).filter((k) => !/^\d+$/.test(k)).join('.')}:${typeof f.a}>${typeof f.b}`))].sort((a, b) => a.localeCompare(b)).join('|');
  return { old: text('a'), new: text('b'), group };
}
