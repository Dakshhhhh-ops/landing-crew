// Creates or reads a file-backed seerr database: node database-child.cjs <variant> <seerr repo> <create|read|time> <out.json>
const fs = require('node:fs');
const path = require('node:path');
const { insideProject } = require('../paths.cjs');
const [, , name, repoArg, action, outArg] = process.argv;
if (!name || !repoArg || !['create', 'read', 'time'].includes(action) || !outArg) {
  throw new Error('usage: node database-child.cjs <variant> <seerr repo> <create|read|time> <out.json>');
}
const repo = insideProject(repoArg);
const out = insideProject(outArg);
const { seerr, files } = require('./loader.cjs')(name, repo);

(async () => {
  process.env.NODE_ENV = 'production';
  if (!process.env.CONFIG_DIRECTORY) throw new Error('CONFIG_DIRECTORY must name the database folder');
  fs.mkdirSync(path.join(process.env.CONFIG_DIRECTORY, 'db'), { recursive: true });
  seerr('reflect-metadata');
  const dataSource = seerr('@server/datasource').default;
  const migrations = [...files]
    .filter((f) => f.startsWith('server/migration/sqlite/') && f.endsWith('.ts'))
    .sort((a, b) => a.localeCompare(b))
    .flatMap((f) => Object.values(seerr(`@server/${f.slice(7, -3)}`)));
  dataSource.setOptions({ migrations, synchronize: false });

  const insert = (table, row) => dataSource.query(
    `INSERT INTO "${table}" (${Object.keys(row).map((k) => `"${k}"`)}) VALUES (${Object.keys(row).map(() => '?')})`, Object.values(row));
  const result = {};
  try {
    await dataSource.initialize();
    const ran = await dataSource.runMigrations();
    result.migrationsRun = ran.length;

    if (action === 'create') {
      const { seed } = require('./scenarios.cjs');
      await seed(insert);
      const at = '2020-01-01 00:00:00.000';
      for (let i = 0; i < 200; i++) {
        const id = 1000 + i;
        const mediaType = i % 2 ? 'tv' : 'movie';
        await insert('media', {
          id, mediaType, tmdbId: 10000 + i, status: i % 6, status4k: 1,
          createdAt: at, updatedAt: at, lastSeasonChange: at,
        });
        await insert('media_request', {
          id, mediaId: id, type: mediaType, status: i % 5, requestedById: 1 + (i % 3),
          is4k: 0, createdAt: at, updatedAt: at,
        });
      }
    } else {
      result.integrityCheck = await dataSource.query('PRAGMA integrity_check');
      result.foreignKeyCheck = await dataSource.query('PRAGMA foreign_key_check');
      const tables = (await dataSource.query(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name <> 'migrations' AND name NOT LIKE 'sqlite_%' ORDER BY name"))
        .map(({ name: table }) => table);
      result.tables = tables;
      result.rows = {};
      for (const table of tables) result.rows[table] = await dataSource.query(`SELECT * FROM "${table}" ORDER BY 1`);

      const entity = (name) => {
        const exports = seerr(`@server/entity/${name}`);
        return exports[name] ?? exports.default;
      };
      const userRepository = dataSource.getRepository(entity('User'));
      const mediaRepository = dataSource.getRepository(entity('Media'));
      const requestRepository = dataSource.getRepository(entity('MediaRequest'));
      const issueRepository = dataSource.getRepository(entity('Issue'));
      const blocklistRepository = dataSource.getRepository(entity('Blocklist'));
      const watchlistRepository = dataSource.getRepository(entity('Watchlist'));
      const statusCounts = (repository, alias) => repository.createQueryBuilder(alias)
        .select(`${alias}.status`, 'status').addSelect('COUNT(*)', 'count')
        .groupBy(`${alias}.status`).orderBy(`${alias}.status`, 'ASC').getRawMany();

      const queries = {
        usersWithSettings: () => userRepository.find({ relations: { settings: true }, order: { id: 'ASC' } }),
        mediaWithRequestsAndSeasons: () => mediaRepository.find({
          relations: { requests: true, seasons: true }, order: { id: 'ASC' }, take: 8,
        }),
        requestsModifiedPage: () => requestRepository.createQueryBuilder('request')
          .leftJoinAndSelect('request.requestedBy', 'requestedBy')
          .leftJoinAndSelect('request.modifiedBy', 'modifiedBy')
          .leftJoinAndSelect('request.media', 'media')
          .leftJoinAndSelect('request.seasons', 'seasons')
          .orderBy('request.updatedAt', 'DESC').addOrderBy('request.id', 'ASC')
          .take(5).skip(1).getManyAndCount(),
        issuesWithComments: () => issueRepository.createQueryBuilder('issue')
          .leftJoinAndSelect('issue.createdBy', 'createdBy')
          .leftJoinAndSelect('issue.media', 'media')
          .leftJoinAndSelect('issue.modifiedBy', 'modifiedBy')
          .leftJoinAndSelect('issue.comments', 'comments')
          .orderBy('issue.updatedAt', 'DESC').take(10).getManyAndCount(),
        blocklistWithNullUser: () => blocklistRepository.createQueryBuilder('blocklist')
          .leftJoinAndSelect('blocklist.user', 'user').where('user.id IS NULL')
          .orderBy('blocklist.createdAt', 'DESC').take(10).getManyAndCount(),
        mediaCountsByStatus: () => statusCounts(mediaRepository, 'media'),
        requestCountsByStatus: () => statusCounts(requestRepository, 'request'),
        watchlistWithRelations: () => watchlistRepository.find({
          relations: { requestedBy: true, media: true }, order: { id: 'ASC' }, take: 10,
        }),
      };
      result.queries = {};
      for (const [name, query] of Object.entries(queries)) result.queries[name] = await query();
      if (action === 'time') {
        result.milliseconds = {};
        for (const [name, query] of Object.entries(queries)) {
          for (let i = 0; i < 20; i++) await query(); // warm-up, not counted
          result.milliseconds[name] = [];
          for (let i = 0; i < 100; i++) {
            const start = performance.now();
            await query();
            result.milliseconds[name].push(performance.now() - start);
          }
        }
      }
    }
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
  fs.writeFileSync(out, JSON.stringify(result));
})().catch((error) => { console.error(error); process.exit(1); });
