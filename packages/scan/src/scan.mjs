// What a night would do with a TypeScript repo, measured without changing it: type errors, deprecated uses, batches.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { BATCH_SIZE, planBatches } from './batches.mjs';
import { findDeprecations, ownFiles, readProject } from './deprecations.mjs';
import { ERROR_LINE, parseErrors } from './tsc-errors.mjs';
import { insideProject } from './inside-project.cjs';

export class ScanError extends Error {}

const TSC_LIMIT = 10 * 60 * 1000;
const TEXT_BATCHES = 10;
const toSlash = (p) => p.replaceAll('\\', '/');

export function scan({ folder = '.', pkg, tsconfig = 'tsconfig.json' }) {
  const root = rootOf(folder);
  if (!existsSync(tsconfigIn(root, tsconfig))) throw new ScanError(`no ${tsconfig} in ${root}: give the right one with --tsconfig`);
  const installed = findPackage(root, pkg);
  const { ts, tsc, folderOwn } = loadTypeScript(root);
  const parsed = readProject(ts, root, tsconfig);
  const own = ownFiles(parsed).length;
  const notMeasured = {};
  const measure = (name, fn) => {
    const r = fn();
    if (r.reason) notMeasured[name] = r.reason;
    return r.reason ? null : r.value;
  };
  const empty = own === 0 && { reason: `${tsconfig} has no files of its own${parsed.projectReferences?.length ? ' (it only lists references)' : ''}, so tsc would report 0 errors without looking at anything` };
  const typeErrors = measure('typeErrors', () => empty || countTypeErrors(tsc, root, tsconfig, parsed.options));
  const hits = measure('deprecatedUses', () => empty || deprecatedHits(ts, root, tsconfig, pkg));
  if (!hits) notMeasured.batches = 'the deprecated uses were not measured';
  return {
    folder: toSlash(root),
    tsconfig: toSlash(tsconfig),
    ownFiles: own,
    notScanned: otherTsconfigs(root, tsconfig),
    typescript: { version: ts.version, folderOwn },
    package: { name: pkg, version: installed.version ?? null },
    typeErrors,
    deprecatedUses: hits && { uses: hits.length, files: new Set(hits.map((h) => h.file)).size },
    batches: hits && planBatches(hits, BATCH_SIZE).map((b) => ({ id: b.id, uses: b.hits.length, files: b.files })),
    notMeasured,
  };
}

// The folder may be the one the scan was started in, or inside it.
function rootOf(folder) {
  if (resolve(folder) === process.cwd()) return process.cwd();
  try {
    return insideProject(folder);
  } catch {
    throw new ScanError(`${resolve(folder)} is outside ${process.cwd()}: start the scan in that folder instead`);
  }
}

function tsconfigIn(root, tsconfig) {
  try {
    return insideProject(join(root, tsconfig));
  } catch {
    throw new ScanError(`${tsconfig} is outside ${process.cwd()}: the tsconfig must be inside the folder you start the scan in`);
  }
}

// Where Node would find the package, also in a parent folder's node_modules. Its package.json is read directly: exports may hide it.
function findPackage(root, pkg) {
  const dirs = createRequire(join(root, 'package.json')).resolve.paths(pkg) ?? [];
  const found = dirs.map((d) => join(d, pkg, 'package.json')).find((f) => existsSync(f));
  if (found) return JSON.parse(readFileSync(found, 'utf8'));
  if (!existsSync(join(root, 'node_modules'))) throw new ScanError(`${root} has no node_modules: run npm install there first`);
  throw new ScanError(`${pkg} is not installed in ${root}: run npm install there, or check --pkg`);
}

// The folder's own TypeScript if it loads, else the one that came with this package.
function loadTypeScript(root) {
  const own = tryTypeScript(createRequire(join(root, 'package.json')));
  if (own) return { ...own, folderOwn: true };
  const mine = tryTypeScript(createRequire(import.meta.url));
  if (!mine) throw new ScanError('no TypeScript found: run npm install in the folder');
  return { ...mine, folderOwn: false };
}

function tryTypeScript(req) {
  try {
    const path = req.resolve('typescript');
    const ts = req(path);
    return typeof ts.createLanguageService === 'function' ? { ts, tsc: join(dirname(path), 'tsc.js') } : null;
  } catch {
    return null;
  }
}

// tsc writes a .tsbuildinfo even with --noEmit when the project is incremental: send it to a folder outside the repo.
function countTypeErrors(tsc, root, tsconfig, options) {
  const tmp = options.incremental || options.composite ? mkdtempSync(join(tmpdir(), 'landing-crew-')) : null;
  try {
    const buildInfo = tmp ? ['--tsBuildInfoFile', join(tmp, 'scan.tsbuildinfo')] : [];
    const r = spawnSync(process.execPath, [tsc, '--noEmit', '--pretty', 'false', '-p', tsconfig, ...buildInfo], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, timeout: TSC_LIMIT });
    return errorsOf(r);
  } finally {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  }
}

function errorsOf(r) {
  const out = r.stdout ?? '';
  const lines = [...out.matchAll(ERROR_LINE)];
  const reason = notMeasuredReason(r, out, lines);
  if (reason) return { reason };
  const batches = planBatches(parseErrors(out), BATCH_SIZE).length;
  return { value: { errors: lines.length, files: new Set(lines.map(([, file]) => toSlash(file.trim()))).size, batches } };
}

// A count is only a measurement when tsc finished and checked types: a configuration error stops it before that.
function notMeasuredReason(r, out, lines) {
  const first = `${out}${r.stderr ?? ''}`.trim().split('\n')[0].trim();
  if (r.error) return `tsc did not finish: ${r.error.message}`;
  if (![0, 1, 2].includes(r.status)) return `tsc was stopped (exit ${r.status ?? r.signal}): ${first}`;
  const config = out.split('\n').map((l) => l.trim()).find((l) => l.startsWith('error TS'))
    ?? lines.find(([, file]) => file.trim().endsWith('.json'))?.[0].trim();
  if (config) return `tsc stopped at a configuration error before it checked types: ${config}`;
  if (!lines.length && r.status !== 0) return `tsc did not run: ${first || `exit ${r.status}`}`;
  return null;
}

function deprecatedHits(ts, root, tsconfig, pkg) {
  try {
    return { value: findDeprecations(ts, root, tsconfig, pkg) };
  } catch (e) {
    return { reason: `the search failed: ${e.message}` };
  }
}

const isTsconfig = (name) => name.startsWith('tsconfig') && name.endsWith('.json');
const isSearched = (entry) => entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.');

function entriesOf(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

// Other tsconfig files in the folder or one level down: a repo can keep its server under server/tsconfig.json.
function otherTsconfigs(root, tsconfig) {
  const top = entriesOf(root);
  const configsIn = (entries, prefix) => entries.filter((e) => e.isFile() && isTsconfig(e.name)).map((e) => `${prefix}${e.name}`);
  const all = [...configsIn(top, ''), ...top.filter(isSearched).flatMap((d) => configsIn(entriesOf(join(root, d.name)), `${d.name}/`))];
  const read = toSlash(relative(root, resolve(root, tsconfig)));
  return all.filter((f) => f !== read).sort((a, b) => a.localeCompare(b));
}

const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const row = (label, text) => `${label.padEnd(17)}${text}`;
const orReason = (value, reason, show) => (value ? show(value) : `not measured: ${reason}`);

function typescriptText({ version, folderOwn }) {
  return folderOwn ? `${version}, the folder's own` : `${version}, not the folder's own: the one that came with landing-crew`;
}

function batchLines(s) {
  if (!s.batches) return [row('batches', `not measured: ${s.notMeasured.batches}`)];
  const shown = s.batches.slice(0, TEXT_BATCHES).map((b) => row(`  ${b.id}`, `${plural(b.uses, 'use')} in ${plural(b.files.length, 'file')}`));
  const more = s.batches.length > TEXT_BATCHES ? [`  and ${s.batches.length - TEXT_BATCHES} more (--json lists all)`] : [];
  const note = '  This is the most a night would plan: a real night only takes the uses its migration guide has an entry for.';
  return [row('batches', `${s.batches.length} for the deprecated uses, grouped by file, about ${BATCH_SIZE} uses each`), ...shown, ...more, note];
}

export function formatText(s) {
  return [
    row('folder', s.folder),
    row('tsconfig', `${s.tsconfig}, ${plural(s.ownFiles, 'file')} of the project's own`),
    ...s.notScanned.map((f) => row('not scanned', `${f} (--tsconfig ${f})`)),
    row('TypeScript', typescriptText(s.typescript)),
    row('package', [s.package.name, s.package.version].filter(Boolean).join(' ')),
    row('type errors', orReason(s.typeErrors, s.notMeasured.typeErrors, (v) => `${v.errors} in ${plural(v.files, 'file')}, ${plural(v.batches, 'batch', 'batches')}`)),
    row('deprecated uses', orReason(s.deprecatedUses, s.notMeasured.deprecatedUses, (v) => `${v.uses} in ${plural(v.files, 'file')}`)),
    ...batchLines(s),
  ].join('\n');
}
