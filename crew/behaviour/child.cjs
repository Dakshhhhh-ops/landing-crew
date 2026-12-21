// Runs every scenario on one variant: node child.cjs <variant> <seerr repo> <out.json>
const fs = require('node:fs');
const path = require('node:path');
const { insideProject } = require('../paths.cjs');
const [, , name, repoArg, outArg] = process.argv;
const repo = insideProject(repoArg);
const out = insideProject(outArg);
const { seerr, show, unusedEdits, logged, files } = require('./loader.cjs')(name, repo);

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

  const { seed, scenarios: written } = require('./scenarios.cjs');
  // The Skeptic's requests replace the written scenarios.
  const asked = process.env.BEHAVIOUR_REQUESTS && JSON.parse(fs.readFileSync(process.env.BEHAVIOUR_REQUESTS, 'utf8'));
  const inOrder = (requests) => async () => {
    const seen = [];
    for (const r of requests) seen.push(await call(r.method, r.url, r.body, r.user));
    return seen;
  };
  // BEHAVIOUR_ONLY=<id> runs one written scenario, for a person checking one difference.
  const only = process.env.BEHAVIOUR_ONLY;
  const scenarios = asked ? asked.map(({ id, requests }) => ({ id, run: inOrder(requests) })) : written.filter((s) => !only || s.id === only);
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
