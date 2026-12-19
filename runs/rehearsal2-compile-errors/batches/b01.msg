fix(typeorm): repair 7 TypeScript errors (b01)

- server/datasource.ts:94 TS2322
- server/entity/MediaRequest.ts:561 TS2304
- server/entity/User.ts:118 TS2304
- server/routes/movie.ts:27 TS2551
- server/routes/tv.ts:35 TS2551
- server/routes/user/index.ts:767 TS2322
- server/utils/nestedTransaction.ts:10 TS2367

Tirion-Session: sess_5161c0f773388f7a
Landing-Crew-Batch: rehearsal2-compile-errors/b01