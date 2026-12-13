# Phase 1 security and correctness review

Scope: `packages/server/src/**`, `packages/core/src/yjs/**`, core packaging. Findings only; no source was changed.
Reviewed at the commit after `96d4478`. Paths are relative to `packages/`.

## Gate result

- `three peers converge with unique ids` (core, 100 runs) passes; a throwaway run with 2000 runs also passed.
- `three clients with interleaved edits converge` (server) passes; 25 extra runs with different seeds (`SEED=<n>`) all passed.
- Both tests check ID uniqueness on the raw Yjs state (`core/test/helpers/raw-ids.ts`: a binding with no `registerBlockIds`), not only on `readDoc` output. A negative control confirmed that this reader does report duplicates.

## Summary

| ID | Sev | Area | One line |
|----|-----|------|----------|
| F1 | H | server | Unauthenticated sockets can buffer up to 256 messages of 64 MiB each (16 GiB) |
| F2 | H | persistence | A failed `appendUpdate` is logged and dropped; later appends then sit behind a gap |
| F3 | H | packaging | CJS build bundles its own lexical; `editDoc` callbacks using the consumer's `$` functions break |
| F4 | M | server | 64 MiB `maxPayload` applies to every authenticated peer, including viewers |
| F5 | M | server | Token in the query string (proxy and access logs, history, Referer) |
| F6 | M | server | Awareness: no size cap, unbounded client IDs, identity not bound to the authenticated user, ID squatting |
| F7 | M | server | No auth timeout, connection limit, rate limit or backpressure |
| F8 | M | persistence | Compaction deletes all rows for a doc; two server processes on one SQLite file lose data |
| F9 | M | core | `applyAsLocal` swap: observers that write during apply are authored under a throwaway client ID |
| F10 | M | core | `finally` restores the old `clientID`, defeating Yjs's own conflict rotation for editDoc applies |
| F11 | M | core | `editDoc` throw-on-local-write is a hazard for any doc that also has a live editor binding |
| F12 | M | core/server | Server never validates incoming updates; one bad node type poisons `readDoc`/`editDoc` for that doc |
| F13 | M | packaging | `yjs` and `lexical` are `dependencies`, not `peerDependencies`; ESM also gets duplicate copies |
| F14 | L | server | `authenticate` errors are reported as auth failure (4401) |
| F15 | L | server | `agent` role is in `User` but rejected with 4403 |
| F16 | L | persistence | Doc `title` in `list()` is stale until first compaction |
| F17 | L | persistence | SQLite WAL durability, no busy timeout, no schema version |
| F18 | L | server | `@agentspace/server` imports `@agentspace/core` (and thus lexical) only to read a title |
| F19 | L | core | `Math.random` 32-bit ID; `settle()` flushes by a fixed 3 microtask ticks; O(doc) per call |
| F20 | L | server | No `Origin` check on the WebSocket upgrade |
| F21 | L | registry | `close()` does not await an in-flight `unload`; late `acquire` can race `close` |
| F22 | L | server | Pending (gapped) Yjs structs from a peer are retained and persisted indefinitely |

## Trust boundaries (server)

**F1 (H) Pre-auth buffering is bounded by count, not bytes.** `server/src/sync/connection.ts:9` caps early messages at 256 (`:36`), but `server/src/server.ts:7,19` lets each be 64 MiB. A socket that connects and sends large frames while `authenticate` is pending, or never resolves (F7), can pin up to 16 GiB. No credentials are needed. The upgrade is accepted before auth (`server.ts:19-24`), so even a request with no token reaches the `connection` handler and holds a socket. Recommend: authenticate during the HTTP upgrade (`noServer` plus `handleUpgrade` after the hook resolves), or run with a small `maxPayload` (for example 1 MiB) until auth and a byte cap on the buffer.

**F4 (M) 64 MiB for every message, forever.** `server.ts:7`. An authenticated editor can send a 64 MiB update. It is decoded, applied, broadcast to all peers (`session.ts:82-83`), persisted via `appendUpdate` (`registry.ts:107`) and retained in memory. Viewers' frames are also fully buffered by `ws` before `session.ts:63-65` discards them. A 64 MiB cap is only reasonable for the initial sync step 2. Recommend a per-role limit enforced in `Session.receive` plus a lower socket-level `maxPayload`, and a configurable limit on doc size.

**F5 (M) Token in the query string.** `server/src/sync/route.ts:15`. Query strings appear in reverse-proxy and load-balancer access logs, APM traces and browser history. `y-websocket`'s `params` option is the only built-in channel, so this is a known tradeoff, but it must be documented. Mitigations: short-lived, single-doc, single-use tickets minted by the app; never log `req.url` (the server itself does not, which is good); strip the query in proxy logs. Consider also accepting `Sec-WebSocket-Protocol` for the token. Tokens are not logged anywhere in `server/src`; `route.ts` rejects non-matching paths before use.

**F6 (M) Awareness.** `server/src/sync/session.ts:72-80`, `server/src/sync/messages.ts:34-59`.
- Good: ownership check (`owners`) stops one session from overwriting or removing another session's client IDs; the update is re-encoded from the filtered entries, so unparsed trailing bytes are not forwarded; removals on disconnect are tracked (`:48-53`, `:88-90`).
- Squatting: any unowned client ID can be claimed first (`:76-77`). A hostile viewer or editor can pre-claim IDs (for example by guessing or observing a user's `ydoc.clientID`) so that user's own presence updates are silently dropped.
- Unbounded: every awareness entry is an arbitrary JSON string up to 64 MiB (F4), unlimited entries per session, all held in memory and re-broadcast to everyone on the doc. Viewers are allowed (not role-gated), which is probably intended, but viewers should get a size cap.
- Spoofing: the server never injects the authenticated `User` (`connection.ts:56` passes only `user.role`). The `user` field of presence is whatever the client sends, so one editor can display as another. Recommend merging `{ userId, name }` from the authenticated user into each accepted state and dropping client-supplied identity fields.

**F7 (M) No auth timeout, connection cap, rate limit or backpressure.** `connection.ts:48` awaits the app's `authenticate` with no timeout; a slow IdP holds sockets. There is no per-IP or global connection limit, no message rate limit, and `Session.send` (`session.ts:56-58`) never checks `ws.bufferedAmount`, so a slow reader accumulates unbounded outgoing memory when peers write fast. Recommend a timeout on the hook, `bufferedAmount` check with disconnect, and connection and message-rate limits.

**Viewer write blocking (verified, no finding).** `session.ts:63-65`: for viewers only SyncStep1 is processed; SyncStep2 and Update frames are returned before decoding the payload. Not applied, not broadcast, not persisted (covered by `test/sync/sync.test.ts`). Awareness is the only viewer write path (F6).

**docId and path validation (verified, no finding).** `route.ts:1`: `^/sync/[A-Za-z0-9_-]{1,64}$` on the decoded-but-not-normalised `URL.pathname`. Percent-encoded slashes, dots, traversal and trailing slashes are rejected. docId reaches SQLite only as a bound parameter. Authorization per doc is delegated to `authenticate(token, docId)`; the server does not enforce that a user may *create* a doc, so any valid token for an arbitrary docId makes the registry allocate a doc. Document that the hook must do per-doc authorization.

**F14 (L).** `connection.ts:48` maps any thrown error from `authenticate` to 4401. A backend outage looks like a bad token to clients and the failure is invisible to the operator. Log it and close with 1011.

**F15 (L).** `connection.ts:50`: `User["role"]` includes `agent` (`types.ts:3`), but agents are rejected with 4403. Either remove the role until Phase 2 or document it.

**F20 (L).** No `Origin` check. Because auth is a token in the URL and not a cookie, classic cross-site WebSocket hijacking does not apply unless an app's `authenticate` accepts cookies. Offer an `allowedOrigins` option.

**Error handling (otherwise fine).** `server.ts:22-24` closes with 1011 on a rejected `handleConnection`; `connection.ts:32` swallows socket errors; `session.ts:36-41` converts malformed frames to close 1007. If `registry.acquire` rejects after `closed` the ref accounting is correct (`registry.ts:39-43`).

## Persistence

**F2 (H) Dropped append leaves a gap.** `server/src/docs/registry.ts:114-117`: a failed `appendUpdate` is logged and the queue continues. Later updates are still appended. After a restart, `load` merges updates that depend on the missing one; Yjs keeps those structs as pending and the content is invisible, possibly for a long time (until the next compaction takes a snapshot of the live in-memory doc, which does heal it). A single transient error (`SQLITE_BUSY`, disk full, network blip for a custom adapter) can silently lose an unbounded run of subsequent edits on a crash. Recommend: retry with backoff; on failure mark the entry dirty and force `compact` with a full snapshot next; surface the error to the app (callback/event); consider refusing writes while the adapter is failing.

**Write ordering and the ack window.** Ordering is correct: one serial queue per doc (`registry.ts:114`), `compact` is enqueued after the `appendUpdate` for the same update (`:107-111`), and the snapshot is taken synchronously so it includes exactly the updates enqueued before it. SQLite `replace` is one transaction (`sqlite.ts:43-46`). The y-protocols sync protocol has no application ack, so "acknowledged to a client" means broadcast, which happens before `appendUpdate` runs (`session.ts:82`, `registry.ts:106`). For the SQLite adapter the window is a few microtasks; for a slow async adapter it is the queue depth, and the server does not flush on SIGTERM unless the app calls `close()`. Document a graceful shutdown.

**F8 (M) Single-process assumption.** `sqlite.ts:35`: `deleteUpdates` deletes all rows for the doc. If two server processes (or a second `createServer`) share one file, each holds its own in-memory doc; process A's compaction deletes updates that process B appended and A never saw. Phase 1 should state this explicitly, or `compact` should delete only rows with `id <=` the highest id it merged.

**F17 (L) SQLite durability.** `sqlite.ts:30`: WAL with better-sqlite3's default `synchronous` (NORMAL) can roll back the most recent commits on power loss (an app crash is safe). No `busy_timeout` (feeds F2), no `user_version` for schema migrations, and `updates.doc_id` is not a foreign key. The adapter does synchronous disk I/O on the event loop inside `async` methods, including `Y.mergeUpdates` on load (`:52`) for large docs.

**SQL injection (verified, no finding).** `sqlite.ts:21-38`: every statement is prepared with `?` placeholders; `list` filters in JS (`shared.ts:13-17`), not with `LIKE`. docId is also constrained by `route.ts:1`.

**Concurrent load and unload (reviewed, no finding).** `acquire` waits for `unloading` and retries (`registry.ts:28-31`); a failed unload resets `unloading` and reschedules (`:127-131`); a failed load deletes the entry so waiters re-open it (`:90-94`); `refs` is only decremented for entries that took a ref. The `update` listener is registered after the stored state is applied (`:102`), so loading does not re-persist. One gap: F21.

**F21 (L).** `registry.close` (`:66-77`) does not await an in-progress `unload`, so both may compact and `destroy()` the same doc, and an `acquire` that passed the `closed` check (`:26`) can hand a session a doc that `close` is about to destroy. Harmless with the sync SQLite adapter, not with an async one.

**F16 (L).** `sqlite.ts:21`/`memory.ts:12`: the title stored for `list()` is only written at compaction (`:57-59`, `:32`); until a doc is compacted `list()` shows `Untitled` and a stale title. Compaction happens at 500 updates, unload (60 s idle default) or close.

**F22 (L).** An editor can send a syntactically valid update whose clocks skip ahead. Yjs keeps it as pending structs (`store.pendingStructs`); it is persisted, included in every snapshot, and never integrates. Bounded only by the 64 MiB payload (F4) per message.

**F18 (L).** `server/src/persistence/shared.ts:1` imports `getTitle` from `@agentspace/core`, which loads Lexical and all nodes in the server just to read `ydoc.getMap("meta").get("title")`. Read the key directly (or export `META_KEY`) to keep the server's dependency footprint and the core packaging risk (F3) off the server.

## Correctness (core/src/yjs)

**What `applyAsLocal` is doing.** `core/src/yjs/headless.ts:67-75`. The scratch doc authors structs under `source.clientID` (`:54`), so the diff, applied back through `Y.applyUpdate`, looks like another peer using our own client ID. Yjs responds to that in transaction cleanup by regenerating `doc.clientID`, which would add a state-vector entry per edit. The helper swaps `clientID` to a random value for the duration of the synchronous apply and restores it in `finally`. This works (the `state vector stays one client` test) but is a deliberate bypass of an internal Yjs safeguard.

**F9 (M) Observers writing during the apply.** `Y.applyUpdate` runs `update`, `afterTransaction`, `observe` and `observeDeep` handlers synchronously, inside the swap. Anything they write (`setTitle`, `ydoc.transact`, `Y.Map.set`, a nested `applyUpdate`) is authored under the throwaway ID, so the state vector gains one client per such write, and an `Awareness` or provider constructed inside a handler captures the throwaway ID permanently. Document that handlers for docs passed to `editDoc` must not write to the doc synchronously, or defer those writes (`queueMicrotask`). A cleaner design is to apply the diff as a normal local transaction (`ydoc.transact` + `Y.applyUpdate` into a doc whose clientID is not shared) or to give the scratch a distinct ID and keep it for the doc's lifetime.

**F10 (M) The restore undoes Yjs's conflict rotation.** If two live Y.Docs really share a `clientID` (a manually set or persisted ID, a cloned doc, a restored tab) Yjs rotates one of them to avoid overlapping `(client, clock)` pairs. `editDoc` writes under `source.clientID` through the scratch doc, and the `finally` at `headless.ts:73` unconditionally restores the pre-apply value, which also overwrites a rotation that happened during the call. Both docs then keep authoring clocks from one client, and the CRDT silently drops or diverges the second writer's structs. The guard at `doc.ts:38` compares clocks of the current `clientID` and will throw with a misleading message after a rotation. Mitigation: only restore if `target.clientID` still equals the swapped value; assert in tests that a doc whose ID is shared still rotates.

**Multiple module copies.** If `yjs` (F13) or `lexical` is loaded twice (see F3, F13), `editDoc(ydoc, ...)` receives a Y.Doc from a different `yjs` copy. `Y.getState`, `Y.applyUpdate` and `Y.encodeStateAsUpdate` work on structural fields, so it can appear to work, but item `instanceof` checks inside Yjs fail and Yjs logs "Yjs was already imported". Failures show up as wrong content types or lost deletes, not exceptions. The `clientID` swap is also module-copy-independent, so it does not protect against this.

**F11 (M) editDoc throws on a local write.** `doc.ts:33-40`. The guard is sound for what it protects against: it detects any new struct under the local client ID between the clock read and the apply. There is no await between check and apply, so no time-of-check gap. Deletion-only local transactions do not advance the clock, but CRDT merge makes them safe. The hazard is operational: in a browser, where `@lexical/react` `CollaborationPlugin` writes to the same Y.Doc continuously, any overlapping `editDoc` rejects, and the edit is discarded entirely. `setTitle` while an agent edit is in flight does the same. Document that `editDoc` is for headless docs and give `setTitle` a way to share the queue (`doc.ts:10-15`), or have `editDoc` retry once.

**F12 (M) Incoming updates are not validated.** `session.ts:67`. An editor can write any shared-type structure. I confirmed that a Y.XmlText embed with `__type: "evilnode"` makes both `readDoc` and `editDoc` reject with `Node evilnode is not registered` (`createDocEditor`'s `onError` throws). The server process does not crash, but any future server-side reader (the Phase 2 agent API, exports) is blocked for that doc permanently. Duplicate or invalid block IDs from non-core clients are also accepted, since remote updates skip transforms. Recommend a validation gate before persisting (apply to a scratch, run `readDoc`, reject on error) or at least a repair path.

**F19 (L).** `headless.ts:69` uses `Math.random() * 0xffffffff` (32-bit, not a CSPRNG); a collision with an existing client ID is about N/2^32 per edit, and only matters through F9/F10. `headless.ts:15-21` flushes the Lexical microtask queue with a fixed 3 iterations; if a future Lexical version needs more ticks the reads silently return stale state. Every `readDoc`/`editDoc` builds a full scratch Y.Doc and headless editor and encodes the whole state (`:53`), so cost is O(document) per call; fine for Phase 1.

**Block IDs under concurrency (verified).** Remote updates apply with `skipTransforms`, but the property test shows IDs stay unique across 2000 randomised three-peer runs: the copy produced by a local edit is repaired inside the same Lexical commit before it is written to Yjs, so duplicates never reach the shared state. This depends on every writer running `registerBlockIds` (F12).

## Packaging

**F3 (H) The CJS build bundles lexical.** `core/tsup.config.ts:6` sets `noExternal` for `lexical` and `@lexical/*` (about 2.4 MB, `dist/index.cjs`) because Lexical 0.54 is ESM-only. A consumer that `require`s `@agentspace/core` and also imports `lexical` or `@lexical/react` gets two Lexical instances:
- `editDoc(ydoc, () => { $getRoot()...; })`: the callback is written by the consumer against their `lexical`, but runs inside the bundled editor; `$` functions find no active editor in their copy and throw "Unable to find an active editor". This is the primary API.
- `HorizontalRuleNode`, `ImageNode` and `DOC_NODES` extend the bundled `DecoratorNode`/`ElementNode`; registering them in the consumer's editor fails `instanceof` checks (`$isElementNode`, `$isDecoratorNode`) and node-state keys (`blockIdState`) are different `StateConfig` objects.
- Bundle size and duplicated `@lexical/*` code paths in every Node CJS consumer.
- The ESM build is clean: `dist/index.js` imports `lexical`/`@lexical/*` as externals, and in a pnpm workspace they resolve to one copy.

**Recommendation: ship ESM-only for v1.** Node >= 20.19 and >= 22.12 load ESM from `require()` without a flag, so CJS consumers can still use the package with a single shared lexical. Concretely: drop the CJS tsup target and the `require` export condition, keep `"type": "module"`, and raise `engines.node` to `>=20.19` (the current `>=20` is wrong for `require(esm)` on 20.0 to 20.18). The server's CJS build (`server/package.json` exports) should follow, since it depends on core. If CJS must stay, instead keep `lexical` external and have the CJS entry throw a clear error pointing to ESM or `require(esm)`, because a silently duplicated Lexical is worse than a loud failure.

**F13 (M) Dependency declaration.** `core/package.json` lists `lexical`, every `@lexical/*` (exact `0.54.0`) and `yjs` under `dependencies`. A consumer app on `@lexical/react@0.53` or a different `yjs` gets a nested second copy even with ESM, with the same failure modes as F3 and F9/F10. Move `lexical`, `@lexical/*` that the consumer is likely to share, and `yjs` to `peerDependencies` with a range, keep exact versions in `devDependencies`, and have the server (which already depends on `yjs`) share the same range.

## Resolution

| ID | Commit | Fix |
|----|--------|-----|
| F1 | `7ea9844` | Pre-auth buffer capped at 1 MiB total (`maxPendingBytes`) plus the count cap, close 1009; `authTimeoutMs` (default 10 s), close 4408 |
| F2 | `3af6dba` | A failed `appendUpdate` marks the doc dirty, stops appending, and retries a full-state `compact` with 100 ms doubling backoff capped at 30 s; unload never drops a dirty doc; `close()` rejects if the final compact fails |
| F3 | `da35869` | ESM-only build, no bundled lexical, `require` export conditions removed, `engines.node` `>=20.19`, `check:packaging` in CI |
| F12 | the commit containing this section (`fix(server): validate incoming updates before applying`) | Sync step 2 and update messages are decoded with `Y.decodeUpdate` and rejected (close 1007) if any `__type` entry names a type outside `ALLOWED_NODE_TYPES`; a core test keeps the list in step with `createDocEditor()` |
| F13 | `da35869` | `lexical`, `@lexical/*` (0.54.0) and `yjs` (`^13.6.0`) are peer dependencies of core; `yjs` is a peer of server |
| F18 | `da35869` | Server reads the title from `meta.title` itself and no longer imports `@agentspace/core` at runtime |

Residual: F12 checks node type names only. Duplicate block IDs, structurally wrong but registered types (for example `text` on an `XmlText`) and pending structs (F22) are still accepted.
