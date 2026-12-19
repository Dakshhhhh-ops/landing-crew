refactor(typeorm): migrate 5 deprecated uses (b01)

- server/entity/MediaRequest.ts:559 RelationCount
- server/entity/MediaRequest.ts:179 FindOptionsRelationByString (type alias)
- server/entity/User.ts:118 RelationCount
- server/routes/movie.ts:27 exist
- server/routes/tv.ts:35 exist

Tirion-Session: sess_56cdbbd8f49284a8
Landing-Crew-Batch: night2/b01