// Runs every scenario on one variant: node child.cjs <variant> <seerr repo> <out.json>
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');
const { insideProject } = require('../paths.cjs');

const [, , name, repoArg, outArg] = process.argv;
const repo = insideProject(repoArg);
const out = insideProject(outArg);
const GIT = process.env.GIT_EXE ?? 'git'; // set it to pin one git binary
const variant = require('./variants.cjs')[name];
const pnpm = path.join(repo, 'node_modules', '.pnpm');
const typeormDir = path.join(pnpm, fs.readdirSync(pnpm).find((d) => d.startsWith(`typeorm@${variant.typeorm}${variant.ref ? '_' : ''}`)), 'node_modules', 'typeorm');
globalThis.__sqliteDriver = require('better-sqlite3');

const git = (...a) => execFileSync(GIT, ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const show = (rel) => (variant.ref ? git('show', `${variant.ref}:${rel}`) : fs.readFileSync(path.join(repo, rel), 'utf8'));
const files = new Set(git(...(variant.ref ? ['ls-tree', '-r', '--name-only', variant.ref] : ['ls-files']), 'server', 'package.json').split('\n'));
const unusedEdits = new Set(variant.edits);

function source(rel) {
  let text = show(rel);
  for (const edit of variant.edits) {
    if (edit[0] !== rel) continue;
    const before = text;
    text = typeof edit[1] === 'string' ? text.replaceAll(edit[1], () => edit[2]) : text.replace(edit[1], edit[2]);
    if (text !== before) unusedEdits.delete(edit);
  }
  return text;
}

const logged = [];
const logger = {
  error: (message, meta) => logged.push([message, meta?.errorMessage ?? null]),
  warn() {}, info() {}, debug() {}, child: () => logger,
};

const inRepo = (file) => path.relative(repo, file).replaceAll('\\', '/');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  if (request === 'typeorm') return path.join(typeormDir, 'index.js');
  const base = request.startsWith('@server/')
    ? path.join(repo, 'server', request.slice(8))
    : request.startsWith('.') && parent?.filename && path.resolve(path.dirname(parent.filename), request);
  if (base && !base.includes('node_modules')) {
    const rel = inRepo(base);
    const hit = [rel, `${rel}.ts`, `${rel}/index.ts`].find((f) => files.has(f));
    if (hit) return path.join(repo, hit);
  }
  return resolve.call(this, request, parent, ...rest);
};
const load = Module._load;
Module._load = function (request, ...rest) {
  return request === '@server/logger' ? { __esModule: true, default: logger } : load.call(this, request, ...rest);
};
const loadJson = Module._extensions['.json'];
Module._extensions['.json'] = (m, file) => {
  if (files.has(inRepo(file))) m.exports = JSON.parse(source(inRepo(file)));
  else loadJson(m, file);
};
Module._extensions['.ts'] = (m, file) => m._compile(ts.transpileModule(source(inRepo(file)), {
  fileName: file,
  compilerOptions: { target: 'ES2021', module: 'commonjs', esModuleInterop: true, experimentalDecorators: true, emitDecoratorMetadata: true, useDefineForClassFields: false },
}).outputText, file);

const seerr = Module.createRequire(path.join(repo, 'server', 'index.ts'));

(async () => {
  seerr('reflect-metadata');
  // No scenario may reach the network.
  seerr('axios').defaults.adapter = async () => { throw new Error('network disabled'); };
  const dataSource = seerr('@server/datasource').default;
  const { getSettings } = seerr('@server/lib/settings');
  getSettings().main.apiKey = 'test-key';
  await dataSource.initialize();

  const sql = [];
  const noop = () => {};
  dataSource.logger = { logQuery: (q) => sql.push(q), logQueryError: noop, logQuerySlow: noop, logSchemaBuild: noop, logMigration: noop, log: noop };

  const express = seerr('express');
  const apiSpec = seerr('js-yaml').load(show('seerr-api.yml'));
  const app = express();
  app.use(express.json());
  app.use(seerr('express-openapi-validator').middleware({ apiSpec, validateRequests: true }));
  app.use('/api/v1', seerr('@server/routes').default);
  // Same shape as the error handler in seerr's server/index.ts.
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ message: err.message, errors: err.errors }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const call = async (method, url, body, user = 1) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/v1${url}`, {
      method,
      body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'X-API-Key': 'test-key', 'X-API-User': String(user) },
    });
    const text = await res.text();
    return { status: res.status, body: /^[{[]/.test(text) ? JSON.parse(text) : text };
  };
  const insert = (table, row) => dataSource.query(
    `INSERT INTO "${table}" (${Object.keys(row).map((k) => `"${k}"`)}) VALUES (${Object.keys(row).map(() => '?')})`, Object.values(row));
  const dump = async () => {
    const tables = await dataSource.query(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`);
    const state = {};
    for (const { name: t } of tables) state[t] = await dataSource.query(`SELECT * FROM "${t}" ORDER BY 1`);
    return state;
  };

  const { seed, scenarios } = require('./scenarios.cjs');
  const results = {};
  for (const s of scenarios) {
    await dataSource.synchronize(true);
    await seed(insert);
    const ctx = { call, insert, seerr, dataSource, getSettings, files };
    await s.prepare?.(ctx);
    sql.length = logged.length = 0;
    const outcome = {};
    try { outcome.result = await s.run(ctx); } catch (e) { outcome.error = `${e.name}: ${e.message}`; }
    await new Promise((r) => setTimeout(r, 30)); // let un-awaited subscriber work finish
    outcome.sql = sql.filter((q) => /^(SELECT|INSERT|UPDATE|DELETE)/.test(q));
    outcome.logged = [...logged];
    outcome.state = await dump();
    results[s.id] = outcome;
  }
  if (unusedEdits.size) throw new Error(`edits that matched nothing: ${[...unusedEdits].map((e) => `${e[0]} ${e[1]}`).join(' | ')}`);
  fs.writeFileSync(out, JSON.stringify(results));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
