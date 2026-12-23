// Scout: list every call site that uses a deprecated symbol from one package,
// using the TypeScript language service of the target repo (the same check
// editors show as strikethrough; TS diagnostic 6385/6387).
// Usage: node crew/scout-deprecations.mjs <repoDir> <tsconfig> <package> [out.json]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { findDeprecations } from '../packages/scan/src/deprecations.mjs';

const [repoDir, tsconfigRel, pkg, out] = process.argv.slice(2);
if (!repoDir || !tsconfigRel || !pkg) {
  console.error('usage: scout-deprecations.mjs <repoDir> <tsconfig> <package> [out.json]');
  process.exit(2);
}
const root = resolve(repoDir);
// prefer the target repo's own TypeScript; fall back to the crew's
const ts = (() => {
  try { return createRequire(resolve(root, 'package.json'))('typescript'); }
  catch { return createRequire(import.meta.url)('typescript'); }
})();

const hits = findDeprecations(ts, root, tsconfigRel, pkg);
const bySymbol = {};
for (const h of hits) bySymbol[h.symbol] = (bySymbol[h.symbol] ?? 0) + 1;
const summary = { package: pkg, total: hits.length, inTests: hits.filter((h) => h.test).length, bySymbol };
console.log(JSON.stringify(summary, null, 2));
if (out) writeFileSync(out, JSON.stringify({ ...summary, hits }, null, 2));
