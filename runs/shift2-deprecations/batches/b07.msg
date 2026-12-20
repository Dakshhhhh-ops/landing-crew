refactor(typeorm): migrate 5 deprecated uses (b07)

- server/lib/settings/migrations/0002_migrate_apitokens.ts:18 FindOptionsSelectByString (type alias)
- server/routes/discover.ts:952 FindOptionsSelectByString (type alias)
- server/routes/settings/index.ts:314 FindOptionsSelectByString (type alias)
- server/routes/settings/index.ts:398 FindOptionsSelectByString (type alias)
- server/routes/settings/index.ts:462 FindOptionsSelectByString (type alias)

Tirion-Session: sess_3d3989e4c02d0ae5
Landing-Crew-Batch: shift2-deprecations/b07
Landing-Crew-Handoff: shift2-deprecations/b07/5