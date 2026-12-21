// Scout for the upgrade phase: every scenario that behaves differently from production is one piece of work.
// Runs the target repo's working tree on its installed TypeORM and compares it with saved production results.
// Usage: node crew/behaviour/scout.mjs <repo> <out.json>   (BEHAVIOUR_BASELINE=<file> compares with other saved answers)
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, differences, frozenBaseline, meetsDecision, normalise } from './compare.mjs';
import paths from '../paths.cjs';
import { scenarios } from './scenarios.cjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const [repo, out] = process.argv.slice(2).map(paths.insideProject);
const own = process.env.BEHAVIOUR_BASELINE;
const production = own ? JSON.parse(readFileSync(own, 'utf8')) : frozenBaseline(readFileSync(join(here, 'baseline.json'), 'utf8'));
const year = new Date().getUTCFullYear();

const tmp = mkdtempSync(join(here, '../../work/behaviour-'));
mkdirSync(join(tmp, 'config'));
const file = join(tmp, 'worktree.json');
const r = spawnSync(process.execPath, ['--no-warnings', join(here, 'child.cjs'), 'worktree', repo, file], {
  encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CONFIG_DIRECTORY: join(tmp, 'config') },
});
if (r.status !== 0) { console.error(`the scenarios could not run: ${r.stderr.slice(-1500)}`); process.exit(1); }
const before = normalise(production, year);
const after = normalise(JSON.parse(readFileSync(file, 'utf8')), year);
rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });

const hits = [];
const needsHuman = [];
for (const { id, seerrSource, needs, constructed, decision, decided, what } of scenarios) {
  const c = classify({ production: before[id], old: before[id], new: after[id], patched: after[id] });
  // Being the same as before is wrong for these scenarios.
  if (decided && meetsDecision(decided, after[id])) continue;
  if (!decided && (c.same || constructed)) continue;
  const d = differences(before[id], after[id]);
  const behaviour = { id, kind: c.kind, seerrSource, old: decided ? `a person decided: answer ${decided.status} (before the upgrade: ${d.old})` : d.old, new: d.new };
  if (decision) { needsHuman.push({ ...behaviour, decision }); continue; }
  const [, source, line] = /^(.+?\.ts)(?::(\d+))?/.exec(seerrSource);
  hits.push({
    id, file: source, line: Number(line ?? 1), symbol: id, group: decided ? `decided:${id}` : d.group, behaviour,
    problem: decided
      ? `${decided.why} A person decided that this must answer ${decided.status}. Now: ${d.new}. Check the input before the database call and answer ${decided.status} with a short message, in the same way the neighbouring routes answer a bad request.${needs ? ` Input: ${needs}.` : ''}`
      : `${what ?? 'The call behaves differently after the upgrade.'} Before the upgrade: ${d.old}. Now: ${d.new}. Make it behave as before.${needs ? ` Input: ${needs}.` : ''}`,
  });
}
writeFileSync(out, JSON.stringify({ unit: 'behaviour change', hits, needsHuman }, null, 2));
console.log(`${scenarios.length} scenarios, ${hits.length} to fix, ${needsHuman.length} for a human -> ${out}`);
