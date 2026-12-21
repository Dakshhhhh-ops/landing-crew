// Each scenario calls seerr's own route or function. `seerrSource` is the call site on the 0.3.31 base commit.
// `decided`: the old behaviour was itself wrong, so a new status was decided.
// `needs` names input the seerr UI never sends.
const at = '2024-01-01 00:00:00.000';
const PENDING = 2, PROCESSING = 3, PARTIAL = 4, AVAILABLE = 5, BLOCKLISTED = 6; // MediaStatus
const CREATE_ISSUES = 4194304; // Permission

async function seed(insert) {
  const user = (id, permissions, extra) => insert('user', { id, email: `u${id}@x.dev`, permissions, avatar: 'a', userType: 2, createdAt: at, updatedAt: at, ...extra });
  await user(1, 2, { username: 'Admin', plexToken: 't', plexId: 7 });
  await user(2, 32, { username: 'bob', movieQuotaLimit: 5, movieQuotaDays: 7, tvQuotaLimit: 5, tvQuotaDays: 7 });
  await user(3, 32, { jellyfinUsername: 'Carol', jellyfinUserId: 'c'.repeat(32) });
  await insert('user_settings', { id: 1, userId: 2, locale: 'en' });
  const media = (id, mediaType, status, extra) => insert('media', { id, mediaType, tmdbId: 100 + id, status, status4k: 1, createdAt: at, updatedAt: at, lastSeasonChange: at, ...extra });
  await media(1, 'movie', PENDING);
  await media(2, 'tv', PROCESSING, { tvdbId: 900 });
  await media(3, 'movie', AVAILABLE, { mediaAddedAt: at });
  await media(4, 'movie', BLOCKLISTED);
  await media(5, 'tv', PARTIAL);
  for (const [id, mediaId, seasonNumber, status] of [[1, 2, 1, PROCESSING], [2, 2, 2, PENDING], [3, 5, 1, AVAILABLE], [4, 5, 2, PENDING]])
    await insert('season', { id, mediaId, seasonNumber, status, status4k: 1, createdAt: at, updatedAt: at });
  const request = (id, mediaId, type, status, requestedById, extra) => insert('media_request', { id, mediaId, type, status, requestedById, is4k: 0, createdAt: at, updatedAt: at, ...extra });
  await request(1, 1, 'movie', 1, 2);
  await request(2, 2, 'tv', 2, 2, { modifiedById: 1 });
  await request(3, 2, 'tv', 1, 3);
  await request(4, 3, 'movie', 5, 3);
  for (const [id, requestId, seasonNumber, status] of [[1, 2, 1, 2], [2, 3, 2, 1]])
    await insert('season_request', { id, requestId, seasonNumber, status, createdAt: at, updatedAt: at });
  await insert('issue', { id: 1, issueType: 1, status: 1, mediaId: 3, createdById: 2, createdAt: at, updatedAt: at });
  await insert('issue_comment', { id: 1, issueId: 1, userId: 2, message: 'm1', createdAt: at, updatedAt: at });
  await insert('issue_comment', { id: 2, issueId: 1, userId: 1, message: 'm2', createdAt: at, updatedAt: at });
  // No user: that is how the tag job adds blocklist rows.
  await insert('blocklist', { id: 1, mediaType: 'movie', tmdbId: 104, title: 'b', mediaId: 4, blocklistedTags: ',1,', createdAt: at });
  await insert('watchlist', { id: 1, ratingKey: '', mediaType: 'movie', title: 'w', tmdbId: 101, requestedById: 2, mediaId: 1, createdAt: at, updatedAt: at });
  await insert('discover_slider', { id: 1, type: 1, order: 0, isBuiltIn: 1, enabled: 1, createdAt: at, updatedAt: at });
  await insert('discover_slider', { id: 2, type: 2, order: 1, isBuiltIn: 1, enabled: 1, createdAt: at, updatedAt: at });
  await insert('user_push_subscription', { id: 1, userId: 2, endpoint: 'e1', p256dh: 'p', auth: 'k', userAgent: 'ua', createdAt: at });
}

const TYPEORM_CASCADE_REASON = "TypeORM 1.x changed what `cascade: true` on a relation means: it now also includes remove. 0.3 did not cascade remove() to children. So removing the parent now removes loaded children one by one and clears their id, where before the database's ON DELETE CASCADE did it.";

const http = (id, seerrSource, method, url, body, user, needs, more) => ({ id, seerrSource, needs, ...more, what: `${method} ${url} changed.`, request: { method, url, body, user }, run: ({ call }) => call(method, url, body, user) });
const repo = (seerr, entity) => {
  const m = seerr(`@server/entity/${entity}`);
  return seerr('@server/datasource').getRepository(m[entity] ?? m.default);
};

const scenarios = [
  // undefined in where
  http('slider-create-without-id', 'server/routes/settings/discover.ts:19', 'POST', '/settings/discover',
    [{ type: 3, title: 'mine', data: '1', enabled: true }], 1, 'a slider without an id (documented for creation in seerr-api.yml)'),
  http('issue-create-without-mediaId', 'server/routes/issue.ts:117', 'POST', '/issue',
    { issueType: 1, message: 'no media' }, 1, 'a body without mediaId (allowed by seerr-api.yml)', { decided: { status: 400, why: 'Before the upgrade, a missing mediaId filed the issue on the first media item.' } }),
  {
    ...http('jellyfin-link-without-username', 'server/routes/user/usersettings.ts:398', 'POST', '/user/3/settings/linked-accounts/jellyfin',
      { password: 'x' }, 3, 'a body without username (allowed by seerr-api.yml)', { decided: { status: 400, why: 'Before the upgrade, a missing username matched another linked user.' } }),
    prepare: ({ getSettings }) => { getSettings().main.mediaServerType = 2; },
  },
  http('slider-update', 'server/routes/settings/discover.ts:19', 'POST', '/settings/discover',
    [{ id: 2, type: 2, title: null, data: null, enabled: false }, { id: 1, type: 1, title: null, data: null, enabled: true }]),
  // driver errors
  http('blocklist-add-duplicate', 'server/routes/blocklist.ts:145', 'POST', '/blocklist', { tmdbId: 104, mediaType: 'movie', title: 'b', user: 1 }),
  http('blocklist-add', 'server/entity/Blocklist.ts:77', 'POST', '/blocklist', { tmdbId: 101, mediaType: 'movie', title: 'b', user: 1 }),
  // joins through nullable relations, including rows whose relation is NULL
  {
    id: 'non-nullable-owning-relations', seerrSource: 'server/entity/*.ts (all @ManyToOne / @JoinColumn)',
    run: ({ dataSource }) => dataSource.entityMetadatas.flatMap((m) => m.relations.filter((r) => r.isWithJoinColumn && !r.isNullable).map((r) => `${m.name}.${r.propertyName}`)),
  },
  http('blocklist-list', 'server/routes/blocklist.ts', 'GET', '/blocklist'),
  http('blocklist-get-null-user', 'server/routes/blocklist.ts:105', 'GET', '/blocklist/104?mediaType=movie'),
  http('request-get', 'server/routes/request.ts:442', 'GET', '/request/2'),
  http('issue-get', 'server/routes/issue.ts', 'GET', '/issue/1'),
  // query builder, paging and ordering
  ...['requests', 'displayname', 'role', 'created'].map((s) => http(`user-list-${s}`, 'server/routes/user/index.ts:35', 'GET', `/user?sort=${s}&take=2&skip=1`)),
  http('request-list', 'server/routes/request.ts:38', 'GET', '/request?take=2&skip=1&sort=modified'),
  http('issue-list', 'server/routes/issue.ts', 'GET', '/issue?take=5'),
  http('media-list', 'server/routes/media.ts:78', 'GET', '/media?filter=allavailable&sort=mediaAdded&take=5'),
  http('user-watchlist', 'server/routes/user/index.ts:991', 'GET', '/user/2/watchlist'),
  {
    ...http('user-quota', 'server/entity/User.ts:306', 'GET', '/user/2/quota'),
    // Inside the 7-day quota window, so the counts are not zero.
    prepare: ({ dataSource }) => dataSource.query('UPDATE media_request SET createdAt = CURRENT_TIMESTAMP WHERE requestedById = 2'),
  },
  {
    id: 'availability-sync-pages', seerrSource: 'server/lib/availabilitySync.ts:525',
    async run({ seerr }) {
      const rows = [];
      for await (const m of seerr('@server/lib/availabilitySync').default.loadAvailableMediaPaginated(1)) rows.push(m);
      return rows;
    },
  },
  {
    id: 'related-media', seerrSource: 'server/entity/Media.ts:52',
    run: async ({ seerr }) => seerr('@server/entity/Media').default.getRelatedMedia(
      await repo(seerr, 'User').findOne({ where: { id: 2 } }),
      [1, 2, 3].map((n) => ({ tmdbId: 100 + n, mediaType: n === 2 ? 'tv' : 'movie' }))),
  },
  // remove(): 1.x deletes loaded one-to-many children itself instead of leaving them to ON DELETE CASCADE
  http('media-delete', 'server/routes/media.ts:185', 'DELETE', '/media/2'),
  http('request-delete', 'server/routes/request.ts:741', 'DELETE', '/request/3'),
  http('issue-delete', 'server/routes/issue.ts:411', 'DELETE', '/issue/1'),
  { ...http('user-delete', 'server/routes/user/index.ts:658', 'DELETE', '/user/3'), what: TYPEORM_CASCADE_REASON },
  http('blocklist-delete', 'server/routes/blocklist.ts:288', 'DELETE', '/blocklist/104?mediaType=movie'),
  {
    id: 'blocklist-tag-cleanup', seerrSource: 'server/job/blocklistedTagsProcessor.ts:247',
    run: ({ seerr, dataSource }) => seerr('@server/job/blocklistedTagsProcessor').default.cleanBlocklist(dataSource.manager),
  },
  {
    id: 'request-approve-without-tvdb-id', seerrSource: 'server/subscriber/MediaRequestSubscriber.ts:663',
    what: TYPEORM_CASCADE_REASON,
    async prepare({ seerr, getSettings, dataSource }) {
      await dataSource.query('UPDATE media SET status = 2, tvdbId = NULL WHERE id = 2');
      getSettings().sonarr = [{ id: 0, name: 's', hostname: 'h', port: 1, apiKey: 'k', isDefault: true, is4k: false, activeProfileId: 1, activeDirectory: '/', tags: [], animeTags: [] }];
      const show = { id: 102, name: 'show', external_ids: {}, keywords: { results: [] }, seasons: [], overview: '', first_air_date: '' };
      Object.defineProperty(seerr('@server/api/themoviedb').default.prototype, 'getTvShow', { get: () => async () => show, set() {}, configurable: true });
    },
    async run({ call, getSettings }) {
      try { return await call('POST', '/request/3/approve'); } finally { getSettings().sonarr = []; }
    },
  },
  {
    id: 'constructed-remove-media-with-requests', constructed: true, seerrSource: 'server/entity/Media.ts:143 (entity only)',
    needs: 'CONSTRUCTED: no seerr code removes a Media that was loaded with its requests',
    async run({ seerr }) {
      const media = await repo(seerr, 'Media').findOne({ where: { id: 1 }, relations: { requests: true } });
      await repo(seerr, 'Media').remove(media);
      return 'removed';
    },
  },
  // save() with loaded relations, and the subscribers behind it
  http('request-decline', 'server/subscriber/MediaRequestSubscriber.ts:922', 'POST', '/request/3/decline'),
  {
    id: 'media-available-completes-requests', seerrSource: 'server/subscriber/MediaSubscriber.ts:28',
    async run({ seerr }) {
      const media = await repo(seerr, 'Media').findOne({ where: { id: 1 }, relations: { requests: true } });
      media.status = AVAILABLE;
      return repo(seerr, 'Media').save(media);
    },
  },
  {
    id: 'season-available-completes-requests', seerrSource: 'server/subscriber/MediaSubscriber.ts:55',
    async run({ seerr }) {
      const media = await repo(seerr, 'Media').findOne({ where: { id: 2 } });
      media.seasons[0].status = AVAILABLE;
      media.status = PARTIAL;
      return repo(seerr, 'Media').save(media);
    },
  },
  http('push-subscription-rotate', 'server/routes/user/index.ts:286', 'POST', '/user/registerPushSubscription', { endpoint: 'e2', auth: 'k', p256dh: 'p2', userAgent: 'ua' }, 2),
  http('user-settings-save', 'server/routes/user/usersettings.ts:110', 'POST', '/user/2/settings/main', { username: 'bobby', email: 'b@x.dev', locale: 'de' }),
  http('slider-reset', 'server/routes/settings/discover.ts:72', 'GET', '/settings/discover/reset'),
  {
    id: 'session-store', seerrSource: 'server/index.ts:230',
    async run({ seerr, insert, dataSource }) {
      await insert('session', { id: 'expired', expiredAt: 1, json: '{}' });
      const { TypeormStore } = seerr('connect-typeorm/out');
      const store = new TypeormStore({ cleanupLimit: 2, ttl: 1000, onError() {} }).connect(repo(seerr, 'Session'));
      const p = (fn, ...a) => new Promise((ok, no) => store[fn](...a, (e, v) => (e ? no(e) : ok(v))));
      const seen = [];
      await p('set', 's1', { cookie: {}, userId: 1 });
      seen.push(await p('get', 's1'));
      await p('set', 's1', { cookie: {}, userId: 2 });
      seen.push(await p('get', 's1'));
      await p('destroy', 's1');
      await new Promise((r) => setTimeout(r, 30)); // destroy() does not wait for its own query
      seen.push((await p('get', 's1')) ?? null);
      await dataSource.query('UPDATE session SET expiredAt = 0');
      return seen;
    },
  },
  {
    id: 'sqlite-migrations', seerrSource: 'server/migration/sqlite/*.ts',
    async run({ seerr, dataSource, files }) {
      const migrations = [...files].filter((f) => f.startsWith('server/migration/sqlite/')).flatMap((f) => Object.values(seerr(`@server/${f.slice(7)}`)));
      const fresh = new (seerr('typeorm').DataSource)({ ...dataSource.options, migrations, synchronize: false, dropSchema: false });
      await fresh.initialize();
      const ran = await fresh.runMigrations();
      const schema = await fresh.query('SELECT name, sql FROM sqlite_master ORDER BY name');
      const drift = (await fresh.driver.createSchemaBuilder().log()).upQueries.map((q) => q.query);
      return { ran: ran.map((m) => m.name), schema, drift };
    },
  },
  // Written after three planted bugs got past every check (docs/evaluation-results.md).
  {
    ...http('issue-comment-edit-by-someone-else', 'server/routes/issueComment.ts:79', 'PUT', '/issueComment/2', { message: 'taken over' }, 2),
    // user 2 may create issues, but comment 2 belongs to user 1
    prepare: ({ dataSource }) => dataSource.query('UPDATE user SET permissions = ? WHERE id = 2', [32 | CREATE_ISSUES]),
  },
  {
    id: 'issue-notification-season', seerrSource: 'server/subscriber/IssueSubscriber.ts:55',
    prepare({ seerr }) {
      const show = { id: 102, name: 'show', first_air_date: '2020-01-01', poster_path: '/p.jpg' };
      Object.defineProperty(seerr('@server/api/themoviedb').default.prototype, 'getTvShow', { get: () => async () => show, set() {}, configurable: true });
    },
    async run({ call, seerr }) {
      const sent = [];
      let open = true; // the agent stays registered, so later scenarios would still add to `sent`
      seerr('@server/lib/notifications').default.registerAgents([{ shouldSend: () => true, send: async (type, { subject, extra }) => { if (open) sent.push({ type, subject, extra }); } }]);
      const { status } = await call('POST', '/issue', { issueType: 1, message: 'm', mediaId: 2, problemSeason: 2, problemEpisode: 5 });
      await new Promise((r) => setTimeout(r, 30)); // the subscriber does not wait for its own notification
      open = false;
      return { status, sent: [...sent] };
    },
  },
  {
    id: 'user-quota-series-default', seerrSource: 'server/entity/User.ts:326',
    // user 3 has no quota of its own
    prepare: ({ dataSource }) => dataSource.query('UPDATE media_request SET createdAt = CURRENT_TIMESTAMP WHERE requestedById = 3'),
    async run({ call, getSettings }) {
      const { main } = getSettings();
      const before = main.defaultQuotas;
      main.defaultQuotas = { movie: {}, tv: { quotaLimit: 5, quotaDays: 30 } };
      try { return await call('GET', '/user/3/quota'); } finally { main.defaultQuotas = before; }
    },
  },
  // Written after faults of the second list (evaluation/faults.json) got past every check.
  http('request-count', 'server/routes/request.ts:346', 'GET', '/request/count'),
  http('user-search-by-email', 'server/routes/user/index.ts:73', 'GET', '/user?q=u3%40x.dev'),
  {
    ...http('user-quota-used-up', 'server/entity/User.ts:373', 'GET', '/user/2/quota'),
    async prepare({ dataSource }) {
      await dataSource.query('UPDATE media_request SET createdAt = CURRENT_TIMESTAMP WHERE requestedById = 2');
      await dataSource.query('UPDATE user SET movieQuotaLimit = 1 WHERE id = 2');
    },
  },
  {
    ...http('user-watchlist-of-two', 'server/routes/user/index.ts:1003', 'GET', '/user/2/watchlist'),
    prepare: ({ insert }) => insert('watchlist', { id: 2, ratingKey: '', mediaType: 'movie', title: 'x', tmdbId: 103, requestedById: 3, mediaId: 3, createdAt: at, updatedAt: at }),
  },
  { id: 'media-with-issues', seerrSource: 'server/entity/Media.ts:102', run: ({ seerr }) => seerr('@server/entity/Media').default.getMedia(103, 'movie') },
  {
    id: 'media-available-keeps-4k-request', seerrSource: 'server/subscriber/MediaSubscriber.ts:27',
    prepare: ({ insert }) => insert('media_request', { id: 5, mediaId: 1, type: 'movie', status: 1, requestedById: 3, is4k: 1, createdAt: at, updatedAt: at }),
    async run({ seerr }) {
      const media = await repo(seerr, 'Media').findOne({ where: { id: 1 } });
      media.status = AVAILABLE;
      return repo(seerr, 'Media').save(media);
    },
  },
  {
    ...http('admin-edited-by-manager', 'server/routes/user/index.ts:518', 'PUT', '/user/3', { username: 'x', permissions: 2 }, 2),
    async prepare({ dataSource }) {
      await dataSource.query('UPDATE user SET permissions = 2 WHERE id = 3'); // ADMIN
      await dataSource.query('UPDATE user SET permissions = 8 WHERE id = 2'); // MANAGE_USERS
    },
  },
  http('request-of-someone-else', 'server/routes/request.ts:442', 'GET', '/request/3', undefined, 2),
  http('media-delete-without-permission', 'server/routes/media.ts:176', 'DELETE', '/media/1', undefined, 2),
  http('request-retry-not-failed', 'server/routes/request.ts:745', 'POST', '/request/3/retry'),
];

module.exports = { seed, scenarios };
