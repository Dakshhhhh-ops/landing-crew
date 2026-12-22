import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { checkRoutes, impactMap, matchesPath, renderImpact, requestsOf } from './impact.mjs';

const ts = createRequire(import.meta.url)('typescript');

const files = {
  'tsconfig.json': '{ "compilerOptions": { "baseUrl": "src", "paths": { "@server/*": ["../server/*"] } } }',
  'server/lib/db.ts': "import { DataSource } from 'fakeorm';\nimport './a';\nexport const db = new DataSource();\n",
  // a and b import each other
  'server/lib/a.ts': "import { db } from './db';\nimport { b } from './b';\nexport const a = () => db && b;\n",
  'server/lib/b.ts': "import { a } from './a';\nexport const b = () => a;\n",
  'server/entity/Issue.ts': "import { db } from '@server/lib/db';\nexport default class Issue { db = db; }\n",
  'server/entity/types.ts': "import type { DataSource } from 'fakeorm/sub';\nexport type Source = DataSource;\n",
  'server/routes/comment.ts': [
    "import { Router } from 'express';",
    "import { b } from '@server/lib/b';",
    'const commentRoutes = Router({ mergeParams: true });',
    "commentRoutes.delete('/:commentId', (_req, res) => res.json(b()));",
    'export default commentRoutes;',
  ].join('\n'),
  'server/routes/issue.ts': [
    "import { Router } from 'express';",
    "import Issue from '@server/entity/Issue';",
    "import commentRoutes from './comment';",
    'const issueRoutes = Router();',
    "issueRoutes.get('/:id', (_req, res) => res.json(new Issue()));",
    "issueRoutes.post('/', (_req, res) => res.json(new Issue()));",
    'issueRoutes.get(`/${Issue.name}`, (_req, res) => res.end());',
    "issueRoutes.use('/:id/comment', commentRoutes);",
    'export default issueRoutes;',
  ].join('\n'),
  'server/routes/status.ts': [
    "import { Router } from 'express';",
    "import { type Source } from '../entity/types';",
    'export const statusRoutes = Router();',
    "statusRoutes.get('/status', (_req, res) => res.json({} as Source));",
  ].join('\n'),
  'server/routes/orphan.ts': "import { Router } from 'express';\nimport Issue from '@server/entity/Issue';\nconst lost = Router();\nlost.get('/lost', (_req, res) => res.json(new Issue()));\n",
  'server/routes/index.ts': [
    "import { Router } from 'express';",
    "import issueRoutes from './issue';",
    "import { statusRoutes } from './status';",
    "import { checkUser } from '@server/lib/a';",
    'const router = Router();',
    'router.use(checkUser);',
    "router.use('/issue', checkUser(), issueRoutes);",
    'router.use(statusRoutes);',
    'export default router;',
  ].join('\n'),
  'server/index.ts': "import express from 'express';\nimport routes from '@server/routes';\nconst app = express();\napp.use('/api/v1', routes);\napp.get('/health', (_req, res) => res.end());\napp.get('*path', (_req, res) => res.end());\n",
};

const map = impactMap(ts, files, 'fakeorm');
const routeNames = (routes) => routes.map((r) => `${r.method.toUpperCase()} ${r.path}`);

test('files reach the package through relative imports, aliases and cycles, by their shortest path', () => {
  assert.deepEqual(map.files.get('server/lib/db.ts'), { chain: ['server/lib/db.ts'], line: 1, typeOnly: false });
  assert.deepEqual(map.files.get('server/entity/Issue.ts').chain, ['server/entity/Issue.ts', 'server/lib/db.ts']);
  assert.deepEqual(map.files.get('server/lib/b.ts').chain, ['server/lib/b.ts', 'server/lib/a.ts', 'server/lib/db.ts']);
  assert.deepEqual(map.files.get('server/routes/comment.ts').chain, ['server/routes/comment.ts', 'server/lib/b.ts', 'server/lib/a.ts', 'server/lib/db.ts']);
  assert.equal(map.files.has('server/routes/status.ts'), true);
  assert.equal(map.files.get('server/routes/status.ts').typeOnly, true);
  assert.equal(map.files.get('server/routes/index.ts').typeOnly, false);
  assert.equal(map.direct, 2);
});

test('routes get their full path through nested routers; what cannot be resolved is listed', () => {
  assert.deepEqual(routeNames(map.routes).sort(), [
    'DELETE /api/v1/issue/:id/comment/:commentId',
    'GET /*path',
    'GET /api/v1/issue/:id',
    'GET /api/v1/status',
    'GET /health',
    'POST /api/v1/issue',
  ]);
  assert.deepEqual(map.unresolved.map((u) => `${u.file}:${u.line}`), ['server/routes/issue.ts:7', 'server/routes/orphan.ts:4']);
});

test('a scenario request checks the route whose pattern it matches; the closest unchecked routes come first', () => {
  const scenarios = [
    { id: 'issue-get', requests: [{ method: 'GET', url: '/issue/1?x=2' }] },
    { id: 'gone', requests: [{ method: 'POST', url: '/nothing' }] },
    { id: 'by-hand', requests: null },
  ];
  const result = checkRoutes(map, scenarios);
  assert.deepEqual(result.reached.find((r) => r.path === '/api/v1/issue/:id').checkedBy, ['issue-get']);
  assert.deepEqual(routeNames(result.reached.filter((r) => !r.checkedBy.length)), [
    'POST /api/v1/issue',
    'GET /health',
    'GET /*path',
    'DELETE /api/v1/issue/:id/comment/:commentId',
    'GET /api/v1/status',
  ]);
  assert.deepEqual(result.direct, ['by-hand']);
  assert.deepEqual(result.unmatched, ['gone: POST /nothing']);
  const page = renderImpact('fakeorm', map, result);
  assert.match(page, /^- `POST \/api\/v1\/issue` server\/routes\/issue\.ts:6/m);
  assert.match(page, /^- server\/routes\/orphan\.ts:4 /m);
  assert.match(page, /Dynamic imports \(`import\(\)`\) and `require\(\)` are not followed/);
});

test('a route pattern matches a path segment by segment', () => {
  assert.equal(matchesPath('/issue/:id', '/issue/1'), true);
  assert.equal(matchesPath('/issue/:id', '/issue'), false);
  assert.equal(matchesPath('/issue/:id', '/issue/1/comment'), false);
  assert.equal(matchesPath('/issue/count', '/issue/1'), false);
  assert.equal(matchesPath('*path', '/any/thing'), true);
});

test('a scenario is a plain request only when it does nothing but send requests', async () => {
  const plain = { run: ({ call }) => call('GET', '/issue/1', undefined, 2) };
  const direct = { run: async ({ call, seerr }) => { seerr('x'); return call('GET', '/issue/1'); } };
  const settings = { run: async ({ call, getSettings }) => { try { return await call('GET', '/user'); } finally { getSettings(); } } };
  assert.deepEqual(await requestsOf(plain), [{ method: 'GET', url: '/issue/1' }]);
  assert.equal(await requestsOf(direct), null);
  assert.equal(await requestsOf(settings), null);
});
