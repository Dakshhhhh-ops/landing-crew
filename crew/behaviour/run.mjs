// Behavioural differential test: seerr's own source, same seed, same requests, TypeORM 0.3.31 vs 1.1.4.
// Usage: node crew/behaviour/run.mjs [seerr repo] [out dir] [scenario id]   (with an id, only that scenario runs)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, normalise } from './compare.mjs';
import { scenarios } from './scenarios.cjs';
import paths from '../paths.cjs';
import variants from './variants.cjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = paths.insideProject(process.argv[2] ?? join(here, '../../work/seerr'));
const out = paths.insideProject(process.argv[3] ?? join(here, '../../work/behaviour'));
const only = process.argv[4];
const chosen = scenarios.filter((s) => !only || s.id === only);
if (!chosen.length) {
  console.error(`no scenario with the id ${only} in crew/behaviour/scenarios.cjs`);
  process.exit(2);
}
mkdirSync(join(out, 'config'), { recursive: true });

const runs = {};
for (const name of Object.keys(variants).filter((v) => variants[v].ref)) {
  const file = join(out, `${name}.json`);
  rmSync(file, { force: true });
  const r = spawnSync(process.execPath, ['--no-warnings', join(here, 'child.cjs'), name, repo, file], {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'test', CONFIG_DIRECTORY: join(out, 'config'), ...(only && { BEHAVIOUR_ONLY: only }) },
  });
  if (r.status !== 0 || !existsSync(file)) {
    console.error(`${name} run failed`);
    process.exit(1);
  }
  runs[name] = normalise(JSON.parse(readFileSync(file, 'utf8')), new Date().getUTCFullYear());
}

const report = chosen.map(({ id, seerrSource, needs }) => {
  const [production, old, next, patched] = ['production', 'old', 'new', 'patched'].map((v) => runs[v][id]);
  return { id, seerrSource, needs, ...classify({ production, old, new: next, patched }), old: production, oldOnNewDriver: old, new: next, patched };
});
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));

const brief = (o) => o.error?.split('\n')[0] ?? (o.result?.status ? `HTTP ${o.result.status}` : 'ok');
for (const r of report) {
  console.log(r.same
    ? `same    ${r.id}${r.sqlSame ? '' : ' (SQL differs)'}`
    : `${r.kind.toUpperCase().padEnd(7)} ${r.id}  ${r.seerrSource}  cause: ${r.causes.join('+')}\n        old ${brief(r.old)} | new ${brief(r.new)} | patched ${brief(r.patched)}, old behaviour restored: ${r.patchRestores}`);
}
console.log(`${report.length} scenarios, ${report.filter((r) => !r.same).length} differ. Details: ${join(out, 'report.json')}`);
