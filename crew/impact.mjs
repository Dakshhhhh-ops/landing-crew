// Impact map, without a model: package -> files that use it -> HTTP routes in those
// files -> behaviour scenarios that send a request to those routes.
// Usage: node crew/impact.mjs <repo> <package> [out.md]
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';

// Files are keyed by their path in the repo; the compiler sees them under this made-up root.
const ROOT = '/repo';
const abs = (file) => `${ROOT}/${file}`;
const rel = (full) => full.slice(ROOT.length + 1);
const METHODS = new Set(['get', 'post', 'put', 'delete', 'patch', 'all', 'options', 'head']);
// crew/behaviour/child.cjs mounts seerr's router here, so scenario urls are relative to it
const SCENARIO_BASE = '/api/v1';
const SKIPPED_ENDINGS = ['.d.ts', '.test.ts', '.test.tsx', '.spec.ts', '.spec.tsx'];

const isSource = (file) =>
  (file.endsWith('.ts') || file.endsWith('.tsx')) && !SKIPPED_ENDINGS.some((end) => file.endsWith(end)) && !file.includes('__tests__/');
const lineOf = (sf, node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
const stringOf = (ts, node) => (node && ts.isStringLiteralLike(node) ? node.text : undefined);
const segments = (path) => path.split('/').filter(Boolean);
const joinPath = (...parts) => `/${parts.flatMap(segments).join('/')}`;
const byText = (a, b) => (a < b ? -1 : Number(a > b));
const byPlace = (a, b) => byText(a.file, b.file) || a.line - b.line;
const forEachNode = (ts, node, fn) => {
  fn(node);
  ts.forEachChild(node, (child) => { forEachNode(ts, child, fn); });
};

function compilerOptions(ts, files) {
  const text = files.get('tsconfig.json');
  if (text === undefined) return {};
  const host = { useCaseSensitiveFileNames: true, readDirectory: () => [], fileExists: (f) => files.has(rel(f)), readFile: (f) => files.get(rel(f)) };
  const { config } = ts.parseConfigFileTextToJson(abs('tsconfig.json'), text);
  return ts.parseJsonConfigFileContent(config ?? {}, host, ROOT).options;
}

// Relative paths and the repo's own tsconfig aliases, resolved the way tsc does.
function resolver(ts, files, options) {
  const host = { fileExists: (f) => files.has(rel(f)), readFile: (f) => files.get(rel(f)) };
  const cache = ts.createModuleResolutionCache(ROOT, (f) => f, options);
  return (spec, from) => {
    const found = ts.resolveModuleName(spec, abs(from), options, host, cache).resolvedModule?.resolvedFileName;
    return found?.startsWith(`${ROOT}/`) && files.has(rel(found)) ? rel(found) : undefined;
  };
}

function specifierOf(ts, st) {
  if (ts.isImportEqualsDeclaration(st)) return ts.isExternalModuleReference(st.moduleReference) ? stringOf(ts, st.moduleReference.expression) : undefined;
  return ts.isImportDeclaration(st) || ts.isExportDeclaration(st) ? stringOf(ts, st.moduleSpecifier) : undefined;
}

const allTypeOnly = (named) => named.elements.length > 0 && named.elements.every((e) => e.isTypeOnly);

function isTypeOnly(ts, st) {
  if (st.isTypeOnly) return true;
  if (ts.isExportDeclaration(st)) return st.exportClause !== undefined && ts.isNamedExports(st.exportClause) && allTypeOnly(st.exportClause);
  const clause = ts.isImportDeclaration(st) ? st.importClause : undefined;
  if (!clause) return false;
  const named = clause.namedBindings;
  return clause.isTypeOnly || (!clause.name && named !== undefined && ts.isNamedImports(named) && allTypeOnly(named));
}

// A file that imports the package twice counts by its value import, if it has one.
function keepUse(direct, file, use) {
  const known = direct.get(file);
  if (!known || (known.typeOnly && !use.typeOnly)) direct.set(file, use);
}

function importGraph(ts, sources, resolveFrom, pkg) {
  const direct = new Map();
  const importers = new Map();
  for (const [file, sf] of sources) {
    for (const st of sf.statements) {
      const spec = specifierOf(ts, st);
      if (spec === undefined) continue;
      const use = { line: lineOf(sf, st), typeOnly: isTypeOnly(ts, st) };
      if (spec === pkg || spec.startsWith(`${pkg}/`)) keepUse(direct, file, use);
      const target = resolveFrom(spec, file);
      if (target) importers.set(target, [...(importers.get(target) ?? []), { from: file, ...use }]);
    }
  }
  return { direct, importers };
}

// Breadth first from the files that import the package, so each file keeps its shortest import path.
function reach(direct, importers, valueOnly) {
  const follows = (use) => !valueOnly || !use.typeOnly;
  const seen = new Map();
  for (const [file, use] of direct) if (follows(use)) seen.set(file, { chain: [file], line: use.line, typeOnly: use.typeOnly });
  const queue = [...seen.keys()];
  for (const file of queue) {
    const to = seen.get(file);
    for (const edge of importers.get(file) ?? []) {
      if (seen.has(edge.from) || !follows(edge)) continue;
      seen.set(edge.from, { chain: [edge.from, ...to.chain], line: edge.line, typeOnly: edge.typeOnly || to.typeOnly });
      queue.push(edge.from);
    }
  }
  return seen;
}

// A path through value imports is the reason when there is one; type-only paths only add what it misses.
function reachedFiles(direct, importers) {
  const byValue = reach(direct, importers, true);
  return new Map([...reach(direct, importers, false)].map(([file, r]) => [file, byValue.get(file) ?? r]));
}

function expressNames(ts, sf) {
  const names = { express: new Set(), router: new Set() };
  for (const st of sf.statements) {
    const clause = ts.isImportDeclaration(st) && stringOf(ts, st.moduleSpecifier) === 'express' ? st.importClause : undefined;
    if (clause?.name) names.express.add(clause.name.text);
    const named = clause?.namedBindings;
    for (const e of named && ts.isNamedImports(named) ? named.elements : []) {
      if ((e.propertyName ?? e.name).text === 'Router') names.router.add(e.name.text);
    }
  }
  return names;
}

// express() makes an app, Router() and express.Router() make a router.
function creatorKind(ts, node, names) {
  if (!node || !ts.isCallExpression(node)) return undefined;
  const callee = node.expression;
  if (ts.isIdentifier(callee) && names.express.has(callee.text)) return 'app';
  if (ts.isIdentifier(callee)) return names.router.has(callee.text) ? 'router' : undefined;
  const expressRouter = ts.isPropertyAccessExpression(callee) && callee.name.text === 'Router' &&
    ts.isIdentifier(callee.expression) && names.express.has(callee.expression.text);
  return expressRouter ? 'router' : undefined;
}

function importBindings(ts, sf, file, resolveFrom) {
  const out = new Map();
  for (const st of sf.statements) {
    const clause = ts.isImportDeclaration(st) ? st.importClause : undefined;
    const target = clause && resolveFrom(stringOf(ts, st.moduleSpecifier), file);
    if (!target) continue;
    if (clause.name) out.set(clause.name.text, { file: target, name: 'default' });
    const named = clause.namedBindings;
    for (const e of named && ts.isNamedImports(named) ? named.elements : []) out.set(e.name.text, { file: target, name: (e.propertyName ?? e.name).text });
  }
  return out;
}

function exportedPairs(ts, st) {
  if (ts.isExportAssignment(st)) return ts.isIdentifier(st.expression) ? [['default', st.expression.text]] : [];
  if (ts.isExportDeclaration(st)) {
    const local = !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause);
    return local ? st.exportClause.elements.map((e) => [e.name.text, (e.propertyName ?? e.name).text]) : [];
  }
  const exported = ts.isVariableStatement(st) && st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  return exported ? st.declarationList.declarations.filter((d) => ts.isIdentifier(d.name)).map((d) => [d.name.text, d.name.text]) : [];
}

function readRoute(ts, call, at, facts) {
  const path = stringOf(ts, call.arguments[0]);
  if (path === undefined) facts.unresolved.push({ file: facts.file, line: at.line, why: `${at.method.toUpperCase()} route: the path is not a plain string` });
  else facts.routes.push({ ...at, path });
}

// use('/prefix', ...handlers) or use(...handlers); handlers that turn out not to be routers are middleware.
function readUse(ts, call, at, facts) {
  const [first, ...rest] = call.arguments;
  const prefix = stringOf(ts, first);
  if (prefix === undefined && first && (ts.isTemplateExpression(first) || ts.isBinaryExpression(first))) {
    facts.unresolved.push({ file: facts.file, line: at.line, why: 'use(): the mount path is not a plain string' });
    return;
  }
  for (const arg of prefix === undefined ? call.arguments : rest) {
    if (ts.isIdentifier(arg)) facts.mounts.push({ router: at.router, child: arg.text, prefix: prefix ?? '' });
  }
}

function readCall(ts, sf, call, facts) {
  const callee = call.expression;
  if (!ts.isPropertyAccessExpression(callee) || !ts.isIdentifier(callee.expression)) return;
  const at = { router: callee.expression.text, method: callee.name.text, line: lineOf(sf, call) };
  if (!facts.routers.has(at.router)) return;
  if (at.method === 'use') readUse(ts, call, at, facts);
  // app.get('name') with one argument reads a setting
  else if (METHODS.has(at.method) && call.arguments.length > 1) readRoute(ts, call, at, facts);
}

function routerFacts(ts, file, sf, names, resolveFrom) {
  const facts = {
    file, routers: new Map(), routes: [], mounts: [], unresolved: [],
    imports: importBindings(ts, sf, file, resolveFrom),
    exports: new Map(sf.statements.flatMap((st) => exportedPairs(ts, st))),
  };
  forEachNode(ts, sf, (node) => {
    const kind = ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) ? creatorKind(ts, node.initializer, names) : undefined;
    if (kind) facts.routers.set(node.name.text, kind);
  });
  forEachNode(ts, sf, (node) => { if (ts.isCallExpression(node)) readCall(ts, sf, node, facts); });
  return facts;
}

function routerKey(facts, file, name) {
  const here = facts.get(file);
  if (here.routers.has(name)) return `${file}#${name}`;
  const from = here.imports.get(name);
  const there = from && facts.get(from.file);
  const local = there?.exports.get(from.name);
  return local && there.routers.has(local) ? `${from.file}#${local}` : undefined;
}

function linkRouters(facts) {
  const kinds = new Map();
  const parents = new Map();
  for (const [file, f] of facts) for (const [name, kind] of f.routers) kinds.set(`${file}#${name}`, kind);
  for (const [file, f] of facts) {
    for (const m of f.mounts) {
      const child = routerKey(facts, file, m.child);
      if (child) parents.set(child, [...(parents.get(child) ?? []), { parent: `${file}#${m.router}`, prefix: m.prefix }]);
    }
  }
  return { kinds, parents };
}

// Every mount path from an app down to this router; none when no app mounts it.
function prefixesOf(key, links, stack = new Set()) {
  if (links.kinds.get(key) === 'app') return [''];
  if (stack.has(key)) return [];
  const inner = new Set(stack).add(key);
  return (links.parents.get(key) ?? []).flatMap((p) => prefixesOf(p.parent, links, inner).map((pre) => joinPath(pre, p.prefix)));
}

function findRoutes(ts, sources, resolveFrom) {
  const facts = new Map();
  for (const [file, sf] of sources) {
    const names = expressNames(ts, sf);
    if (names.express.size + names.router.size > 0) facts.set(file, routerFacts(ts, file, sf, names, resolveFrom));
  }
  const links = linkRouters(facts);
  const routes = [];
  const unresolved = [...facts.values()].flatMap((f) => f.unresolved);
  for (const [file, f] of facts) {
    for (const r of f.routes) {
      const prefixes = new Set(prefixesOf(`${file}#${r.router}`, links));
      if (prefixes.size === 0) unresolved.push({ file, line: r.line, why: `${r.method.toUpperCase()} ${r.path}: no Express app mounts its router` });
      for (const prefix of prefixes) routes.push({ file, line: r.line, method: r.method, path: joinPath(prefix, r.path) });
    }
  }
  return { routes, unresolved: unresolved.sort(byPlace) };
}

// files: { 'path/in/repo.ts': contents, 'tsconfig.json': contents }
export function impactMap(ts, contents, pkg) {
  const files = new Map(Object.entries(contents));
  const options = compilerOptions(ts, files);
  const sources = new Map([...files].filter(([file]) => isSource(file))
    .map(([file, text]) => [file, ts.createSourceFile(abs(file), text, ts.ScriptTarget.Latest, true)]));
  const resolveFrom = resolver(ts, files, options);
  const { direct, importers } = importGraph(ts, sources, resolveFrom, pkg);
  return { direct: direct.size, files: reachedFiles(direct, importers), ...findRoutes(ts, sources, resolveFrom) };
}

export function matchesPath(pattern, path) {
  const want = segments(pattern);
  const got = segments(path);
  for (const [i, part] of want.entries()) {
    if (part.startsWith('*')) return true;
    if (i >= got.length || (!part.startsWith(':') && part !== got[i])) return false;
  }
  return want.length === got.length;
}

const matchesRequest = (route, request) =>
  (route.method === 'all' || route.method === request.method.toLowerCase()) &&
  matchesPath(route.path, joinPath(SCENARIO_BASE, request.url.split('?')[0]));

const isCatchAll = (route) => segments(route.path).some((part) => part.startsWith('*'));

// a catch-all such as '*path' only serves what no other route matches
function routesFor(routes, request) {
  const matched = routes.filter((r) => matchesRequest(r, request));
  const plain = matched.filter((r) => !isCatchAll(r));
  return plain.length ? plain : matched;
}

const closestFirst = (a, b) =>
  Number(a.reach.typeOnly) - Number(b.reach.typeOnly) || a.reach.chain.length - b.reach.chain.length ||
  byPlace(a, b) || byText(a.path, b.path);

// scenarios: [{ id, requests: [{ method, url }] }], requests null when the scenario calls code directly
export function checkRoutes(map, scenarios) {
  const checkedBy = new Map(map.routes.map((r) => [r, []]));
  const unmatched = [];
  for (const s of scenarios) {
    for (const request of s.requests ?? []) {
      const hits = routesFor(map.routes, request);
      if (hits.length === 0) unmatched.push(`${s.id}: ${request.method} ${request.url}`);
      for (const r of hits) if (!checkedBy.get(r).includes(s.id)) checkedBy.get(r).push(s.id);
    }
  }
  const reached = map.routes.filter((r) => map.files.has(r.file)).map((r) => ({ ...r, reach: map.files.get(r.file), checkedBy: checkedBy.get(r) }));
  return { reached: reached.sort(closestFirst), direct: scenarios.filter((s) => !s.requests).map((s) => s.id), unmatched, scenarios: scenarios.length };
}

// Runs a scenario against a stand-in that only records requests; touching anything else means it calls code directly.
export async function requestsOf(scenario) {
  const sent = [];
  let other = false;
  const ctx = new Proxy({}, {
    get(_, key) {
      if (key === 'call') return async (method, url) => { sent.push({ method, url }); return { status: 200, body: null }; };
      other = true;
      return undefined;
    },
  });
  try { await scenario.run(ctx); } catch { other = true; }
  return other || sent.length === 0 ? null : sent;
}

const section = (title, lines) => (lines.length ? ['', `## ${title}`, '', ...lines] : []);

function routeLine(pkg) {
  return (r) => {
    const steps = r.reach.chain.length;
    const mark = r.reach.typeOnly ? ' (type only)' : '';
    return `- \`${r.method.toUpperCase()} ${r.path}\` ${r.file}:${r.line}${mark}, ${steps} import${steps === 1 ? '' : 's'} away: ${[...r.reach.chain, pkg].join(' → ')}`;
  };
}

export function renderImpact(pkg, map, result) {
  const unchecked = result.reached.filter((r) => r.checkedBy.length === 0);
  const files = [...map.files.values()];
  return [
    `# What the ${pkg} upgrade can reach`,
    '',
    'Made by crew/impact.mjs from the source alone (imports, Express routers, the requests in crew/behaviour/scenarios.cjs), without a model.',
    '',
    `- ${map.direct} files import ${pkg}; ${files.length} files reach it through imports, ${files.filter((f) => f.typeOnly).length} of them only through type-only imports.`,
    `- ${map.routes.length} routes found. The upgrade reaches ${result.reached.length}: ${result.reached.length - unchecked.length} checked by a scenario, **${unchecked.length} not checked**.`,
    `- ${map.unresolved.length} route forms not resolved.`,
    `- ${result.scenarios} scenarios: ${result.scenarios - result.direct.length} send plain requests, ${result.direct.length} call code directly.`,
    ...section('Reached routes without a check', [`Closest to ${pkg} first. Routes reached only through type-only imports come last.`, '', ...unchecked.map(routeLine(pkg))]),
    ...section('Not resolved', map.unresolved.map((u) => `- ${u.file}:${u.line} ${u.why}`)),
    ...section('Scenarios that call code directly', [`Not matched to routes: ${result.direct.join(', ')}.`]),
    ...section('Scenario requests that match no route', result.unmatched.map((u) => `- ${u}`)),
    ...section('What this page cannot know', [
      `- A route in the list is not a bug. It means only that the route's file imports, through the chain shown, a file that imports ${pkg}. Whether a request runs that code is not known: every route in a reached file counts.`,
      '- Dynamic imports (`import()`) and `require()` are not followed. Test files are not read.',
      '- Type-only imports are followed but marked: they cannot change behaviour.',
      `- A route counts as checked when a scenario sends a request with its method to a path it matches (scenario urls are under ${SCENARIO_BASE}). A request counts for every route it matches, a catch-all only when nothing else does. What the scenario asserts is not read.`,
    ]),
  ].join('\n');
}

function readRepo(root) {
  const files = {};
  const walk = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const file = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory() && e.name !== 'node_modules' && !e.name.startsWith('.')) walk(file);
      else if (e.isFile() && isSource(file)) files[file] = readFileSync(join(root, file), 'utf8');
    }
  };
  walk('');
  if (existsSync(join(root, 'tsconfig.json'))) files['tsconfig.json'] = readFileSync(join(root, 'tsconfig.json'), 'utf8');
  return files;
}

// The map of a repo on disk, checked against crew/behaviour/scenarios.cjs.
export async function impactOfRepo(repoDir, pkg) {
  const root = resolve(repoDir);
  // prefer the target repo's own TypeScript; fall back to the crew's
  let ts;
  try { ts = createRequire(join(root, 'package.json'))('typescript'); } catch { ts = createRequire(import.meta.url)('typescript'); }
  const map = impactMap(ts, readRepo(root), pkg);
  const probed = [];
  for (const s of createRequire(import.meta.url)('./behaviour/scenarios.cjs').scenarios) probed.push({ id: s.id, requests: await requestsOf(s) });
  return { map, result: checkRoutes(map, probed) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [repoDir, pkg, out] = process.argv.slice(2);
  if (!repoDir || !pkg) { console.error('usage: node crew/impact.mjs <repo> <package> [out.md]'); process.exit(2); }
  const { map, result } = await impactOfRepo(repoDir, pkg);
  const page = renderImpact(pkg, map, result);
  if (out) { writeFileSync(paths.insideProject(out), `${page}\n`); console.error(`wrote ${out}`); } else console.log(page);
}
