// Compares a TypeORM 0.3 database after reopening it with TypeORM 1.1.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { insideProject } from '../paths.cjs';

const [, , oldRepoArg, newRepoArg, outArg] = process.argv;
if (!oldRepoArg || !newRepoArg || !outArg) {
  throw new Error('usage: node database-check.mjs <repo for 0.3> <repo for 1.1> <out.json>');
}
const root = process.cwd();
const oldRepo = insideProject(oldRepoArg);
const newRepo = insideProject(newRepoArg);
const out = insideProject(outArg);
const script = fileURLToPath(new URL('./database-child.cjs', import.meta.url));
const work = path.join(root, 'work');
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(path.dirname(out), { recursive: true });
const temporary = fs.mkdtempSync(path.join(work, 'database-check-'));

function run(variant, repo, action, config, childOut) {
  execFileSync(process.execPath, [script, variant, repo, action, childOut], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production', CONFIG_DIRECTORY: config },
  });
  return JSON.parse(fs.readFileSync(childOut, 'utf8'));
}

function firstDifference(left, right, key = '$') {
  if (isDeepStrictEqual(left, right)) return null;
  if (Array.isArray(left) && Array.isArray(right)) {
    const n = Math.min(left.length, right.length);
    for (let i = 0; i < n; i++) {
      const difference = firstDifference(left[i], right[i], `${key}[${i}]`);
      if (difference) return difference;
    }
    return { path: `${key}.length`, production: left.length, worktree: right.length };
  }
  if (left && right && typeof left === 'object' && typeof right === 'object') {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort((a, b) => a.localeCompare(b));
    for (const property of keys) {
      if (!(property in left) || !(property in right)) {
        return { path: `${key}.${property}`, production: left[property], worktree: right[property] };
      }
      const difference = firstDifference(left[property], right[property], `${key}.${property}`);
      if (difference) return difference;
    }
  }
  return { path: key, production: left, worktree: right };
}

try {
  const sourceConfig = path.join(temporary, 'source');
  run('production', oldRepo, 'create', sourceConfig, path.join(temporary, 'created.json'));
  const productionConfig = path.join(temporary, 'production');
  const worktreeConfig = path.join(temporary, 'worktree');
  fs.cpSync(sourceConfig, productionConfig, { recursive: true });
  fs.cpSync(sourceConfig, worktreeConfig, { recursive: true });
  const production = run('production', oldRepo, 'read', productionConfig, path.join(temporary, 'production.json'));
  const worktree = run('worktree', newRepo, 'read', worktreeConfig, path.join(temporary, 'worktree.json'));

  const tables = [...new Set([...production.tables, ...worktree.tables])].sort((a, b) => a.localeCompare(b));
  const tableComparisons = {};
  const rowsPerTable = {};
  for (const table of tables) {
    const left = production.rows[table];
    const right = worktree.rows[table];
    rowsPerTable[table] = { production: left?.length ?? 0, worktree: right?.length ?? 0 };
    tableComparisons[table] = firstDifference(left, right) ?? 'same';
  }
  const queryNames = [...new Set([...Object.keys(production.queries), ...Object.keys(worktree.queries)])].sort((a, b) => a.localeCompare(b));
  const queryComparisons = {};
  for (const query of queryNames) {
    queryComparisons[query] = firstDifference(production.queries[query], worktree.queries[query]) ?? 'same';
  }
  const integrityResults = {
    production: { integrityCheck: production.integrityCheck, foreignKeyCheck: production.foreignKeyCheck },
    worktree: { integrityCheck: worktree.integrityCheck, foreignKeyCheck: worktree.foreignKeyCheck },
  };
  const integrityDifference = firstDifference(integrityResults.production, integrityResults.worktree);
  const differences = [...Object.values(tableComparisons), ...Object.values(queryComparisons)]
    .some((entry) => entry !== 'same') || Boolean(integrityDifference) ||
    !isDeepStrictEqual(production.tables, worktree.tables) ||
    production.integrityCheck.some((row) => Object.values(row)[0] !== 'ok') ||
    production.foreignKeyCheck.length > 0 ||
    worktree.integrityCheck.some((row) => Object.values(row)[0] !== 'ok') ||
    worktree.foreignKeyCheck.length > 0;
  const report = {
    tables,
    rowsPerTable,
    pendingMigrationsRunBy11: worktree.migrationsRun,
    integrityResults,
    comparisons: { tables: tableComparisons, queries: queryComparisons },
    ...(integrityDifference ? { integrityDifference } : {}),
  };
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  const sameTables = Object.values(tableComparisons).filter((entry) => entry === 'same').length;
  const sameQueries = Object.values(queryComparisons).filter((entry) => entry === 'same').length;
  console.log(`Database compatibility: ${sameTables}/${tables.length} tables and ${sameQueries}/${queryNames.length} queries same; TypeORM 1.1 ran ${worktree.migrationsRun} pending migrations${differences ? ' (differences found)' : ''}.`);
  if (differences) process.exitCode = 1;
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
