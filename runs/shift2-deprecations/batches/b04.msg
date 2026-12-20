refactor(typeorm): migrate 5 deprecated uses (b04)

- server/lib/availabilitySync.ts:90 FindOptionsSelectByString (type alias)
- server/lib/scanners/jellyfin/index.ts:475 FindOptionsSelectByString (type alias)
- server/lib/scanners/jellyfin/jellyfin.test.ts:438 FindOptionsRelationByString (type alias)
- server/lib/scanners/jellyfin/jellyfin.test.ts:516 FindOptionsRelationByString (type alias)
- server/lib/scanners/jellyfin/jellyfin.test.ts:593 FindOptionsRelationByString (type alias)

Tirion-Session: sess_14ae1f524bef4d25
Landing-Crew-Batch: shift2-deprecations/b04
Landing-Crew-Handoff: shift2-deprecations/b04/3