// The four runs. Source is read from git commits, never from the working tree.
const BASE = 'a60e1da63d94d28c417141ce49eeb25faaaf4b5a'; // seerr on typeorm 0.3.31
const CODEMOD = 'c422839e00ec104ac532a7caccb39df7877dc6d2'; // official codemod output on the 1.1.4 bump (stash)

const betterDriver = [
  ['server/datasource.ts', /type: ['"](better-)?sqlite3?['"],/g, "type: 'better-sqlite3', driver: globalThis.__sqliteDriver,"],
  ['server/utils/nestedTransaction.ts', "=== 'sqlite'", "=== 'better-sqlite3'"],
];
const count = (table, column) => () =>
  `@(require('typeorm').VirtualColumn)({ type: 'int', query: (alias: string) => \`SELECT COUNT(*) FROM "${table}" WHERE "${column}" = \${alias}."id"\` })`;
// What the codemod left uncompilable, with the replacements TypeORM documents.
const leftovers = [
  ['server/entity/User.ts', /@RelationCount\(.*\)/, count('media_request', 'requestedById')],
  ['server/entity/MediaRequest.ts', /@RelationCount\(.*\)/, count('season_request', 'requestId')],
  ['server/routes/movie.ts', '.exist(', '.exists('],
  ['server/routes/tv.ts', '.exist(', '.exists('],
  ['server/routes/user/index.ts', /select: \[(.*)\]/g, (_m, list) => `select: { ${list.split(',').map((k) => `${k.trim().slice(1, -1)}: true`).join(', ')} }`],
];
const isConstraint = "String(error.driverError.code).startsWith('SQLITE_CONSTRAINT')";
const patches = [
  ['server/routes/settings/discover.ts', /await sliderRepository\.findOne\(\{\s*where: \{\s*id: slider\.id,\s*\},\s*\}\)/, '(slider.id ? await sliderRepository.findOne({ where: { id: slider.id } }) : null)'],
  ['server/routes/blocklist.ts', /switch \(error\.driverError\.errno\) \{\s*case 19:/, `switch (${isConstraint}) { case true:`],
  ['server/routes/blocklist.ts', 'error.driverError.errno !== 19', `!${isConstraint}`],
  // season_request rows already go with the request through ON DELETE CASCADE, as on 0.3.31.
  ['server/entity/MediaRequest.ts', /(season\.request, \{\s*eager: true,\s*cascade: )true/, "$1['insert', 'update']"],
];

module.exports = {
  production: { typeorm: '0.3.31', ref: BASE, edits: [] },
  old: { typeorm: '0.3.31', ref: BASE, edits: betterDriver },
  new: { typeorm: '1.1.4', ref: CODEMOD, edits: [...betterDriver, ...leftovers] },
  // the target repo as it is on disk, for the upgrade phase; run.mjs skips it
  worktree: { typeorm: '1.', ref: null, edits: [] },
  patched: { typeorm: '1.1.4', ref: CODEMOD, edits: [...betterDriver, ...leftovers, ...patches] },
};
