// Does the upgrade cost speed? Counts the database queries of every scenario and times seerr's main reads, before and after.
// Usage: node crew/behaviour/speed.mjs <repo for 0.3> <repo for 1.1> <out.json>
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from '../paths.cjs';

const here = fileURLToPath(new URL('.', import.meta.url));

export const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
export const queryCounts = (before, after) => Object.keys(before).map((id) => ({ id, before: before[id].sql.length, after: after[id].sql.length }));

function child(script, args, out, env) {
  const r = spawnSync(process.execPath, ['--no-warnings', join(here, script), ...args, out], { encoding: 'utf8', env: { ...process.env, ...env } });
  // the children write their result last; on Windows, Node can still abort while it exits
  if (!existsSync(out)) throw new Error(`${script} ${args[0]} failed: ${r.stderr.slice(-1500)}`);
  return JSON.parse(readFileSync(out, 'utf8'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 5) { console.error('usage: speed.mjs <repo for 0.3> <repo for 1.1> <out.json>'); process.exit(2); }
  const [oldRepo, newRepo, out] = process.argv.slice(2).map(paths.insideProject);
  const sides = [['production', oldRepo], ['worktree', newRepo]];
  const tmp = mkdtempSync(join(here, '../../work/speed-'));
  try {
    const [before, after] = sides.map(([variant, repo]) => {
      const config = join(tmp, `${variant}-count`);
      mkdirSync(config);
      return child('child.cjs', [variant, repo], join(tmp, `${variant}-count.json`), { NODE_ENV: 'test', CONFIG_DIRECTORY: config });
    });
    const counts = queryCounts(before, after);
    const source = join(tmp, 'source');
    child('database-child.cjs', ['production', oldRepo, 'create'], join(tmp, 'created.json'), { CONFIG_DIRECTORY: source });
    // Taking turns, so a busy moment on the machine does not hit one side only.
    const times = { production: {}, worktree: {} };
    for (let round = 0; round < 3; round++) for (const [variant, repo] of sides) {
      const config = join(tmp, `${variant}-${round}`);
      cpSync(source, config, { recursive: true });
      const { milliseconds } = child('database-child.cjs', [variant, repo, 'time'], join(tmp, `${variant}-${round}.json`), { CONFIG_DIRECTORY: config });
      for (const [name, values] of Object.entries(milliseconds)) (times[variant][name] ??= []).push(...values);
    }
    const summary = (values) => ({ p50: +percentile(values, 0.5).toFixed(2), p95: +percentile(values, 0.95).toFixed(2) });
    const latency = Object.keys(times.production).map((name) => ({ name, runs: times.production[name].length, before: summary(times.production[name]), after: summary(times.worktree[name]) }));
    const total = (side) => counts.reduce((n, c) => n + c[side], 0);
    writeFileSync(out, JSON.stringify({ machine: `${cpus()[0].model.trim()}, Node ${process.version}`, queries: { before: total('before'), after: total('after'), scenarios: counts }, milliseconds: latency }, null, 2));
    console.log(`${counts.length} scenarios: ${total('before')} database queries before, ${total('after')} after; ${counts.filter((c) => c.after > c.before).length} scenarios send more`);
    for (const l of latency) console.log(`${l.name}: p50 ${l.before.p50} -> ${l.after.p50} ms, p95 ${l.before.p95} -> ${l.after.p95} ms`);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }
}
