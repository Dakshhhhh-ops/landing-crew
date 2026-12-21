// Loads seerr's source through the selected TypeORM version.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

module.exports = function load(name, repo) {
  const GIT = process.env.GIT_EXE ?? 'git'; // set it to pin one git binary
  const variant = require('./variants.cjs')[name];
  const pnpm = path.join(repo, 'node_modules', '.pnpm');
  const typeormDir = path.join(pnpm, fs.readdirSync(pnpm).find((d) => d.startsWith(`typeorm@${variant.typeorm}${variant.ref ? '_' : ''}`)), 'node_modules', 'typeorm');
  globalThis.__sqliteDriver = require('better-sqlite3');

  const git = (...a) => execFileSync(GIT, a, { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28 });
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
  const loadModule = Module._load;
  Module._load = function (request, ...rest) {
    return request === '@server/logger' ? { __esModule: true, default: logger } : loadModule.call(this, request, ...rest);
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
  return { seerr, show, unusedEdits, logged, files };
};
