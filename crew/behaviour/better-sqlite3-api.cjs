// The slice of better-sqlite3's API that TypeORM uses, on Node's built-in SQLite, so no native install is needed.
// Errors copy better-sqlite3's SqliteError: a string `code` and no `errno`.
const { DatabaseSync } = require('node:sqlite');

const CODES = { 787: 'FOREIGNKEY', 1299: 'NOTNULL', 1555: 'PRIMARYKEY', 2067: 'UNIQUE' };
class SqliteError extends Error {
  name = 'SqliteError';
  constructor(message, code) { super(message); this.code = code; }
}
const guard = (fn) => {
  try { return fn(); } catch (e) {
    if (e.code !== 'ERR_SQLITE_ERROR') throw e;
    throw new SqliteError(e.message, CODES[e.errcode] ? `SQLITE_CONSTRAINT_${CODES[e.errcode]}` : 'SQLITE_ERROR');
  }
};

module.exports = function Database(path) {
  const db = new DatabaseSync(path);
  return {
    prepare: (sql) => guard(() => {
      const s = db.prepare(sql);
      return {
        reader: s.columns().length > 0,
        all: (...p) => guard(() => s.all(...p).map((row) => ({ ...row }))),
        run: (...p) => guard(() => s.run(...p)),
      };
    }),
    pragma: (sql) => guard(() => db.prepare(`PRAGMA ${sql}`).all().map((row) => ({ ...row }))),
    close: () => db.close(),
  };
};
