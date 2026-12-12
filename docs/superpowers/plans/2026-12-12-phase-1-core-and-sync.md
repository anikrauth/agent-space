# Agentspace Phase 1 — Core and Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@agentspace/core` (Lexical node set, block IDs, Yjs mapping, headless editing) and `@agentspace/server` (WebSocket sync, auth hook, memory + SQLite persistence) in a pnpm monorepo with CI.

**Architecture:** `core` is framework-free TypeScript on Lexical (headless) + `@lexical/yjs` + Yjs. It owns the node set, a transform that keeps every block's `id` unique, and headless read/edit of a `Y.Doc`. ProseMirror is not used. `server` is a Node `ws` server speaking the y-protocols sync + awareness wire format (compatible with the `y-websocket` client), with a ref-counted document registry over a pluggable persistence adapter.

**Tech Stack:** Node ≥20, pnpm 9 workspaces, Turborepo, TypeScript 5 strict, tsup, Vitest, fast-check, lexical + @lexical/{headless,rich-text,list,table,code,link,yjs} (one pinned exact version), yjs, y-protocols, lib0, ws, better-sqlite3, nanoid, y-websocket (test client only), ESLint + Prettier, Changesets.

**Spec:** `docs/spec.md` (§4, §5, §6, §10.1, §10.3, §12 Phase 1)

## Global Constraints

- License MIT. Package names `@agentspace/core`, `@agentspace/server`.
- Node `>=20`; CI matrix Node 20 and 22 on ubuntu-latest.
- TypeScript `strict: true`, `noUncheckedIndexedAccess: true`.
- Each package builds ESM + CJS + `.d.ts` via tsup.
- No source file over 150 lines; split before that.
- No code comments, except one optional note at the very top of a file.
- Imports: across packages by package name (`@agentspace/core`); inside a package by relative path (published `.d.ts` files do not rewrite path aliases).
- Block ID format: `b_` + 8 chars from `[A-Za-z0-9]`, regex `/^b_[A-Za-z0-9]{8}$/`.
- Yjs keys: content `"root"` (`Y.XmlText`, managed by `@lexical/yjs`), metadata `"meta"` (`Y.Map`), proposals `"proposals"` (`Y.Map`).
- Server: sync path `/sync/:docId`, token in query param `token`, unload 60 000 ms after last connection, compact every 500 updates and on unload.
- docId format: `/^[A-Za-z0-9_-]{1,64}$/`.
- WebSocket close codes: `4400` bad docId or path, `4401` auth failed, `4403` role `agent`.
- No ProseMirror packages anywhere in the dependency tree.
- Out of scope: editor UI, suggestions, agent API, converters, Postgres adapter.

## Review Focus

1. **Peers edit, split and duplicate blocks concurrently.** Docs converge, and every block ends with exactly one unique ID. Test in Task 6.
2. **A block is pasted *before* the block whose ID it duplicates.** The original keeps its ID; the pasted copy gets a new one. Test in Task 3.
3. **Server restarts before compaction.** Every update already acknowledged to a client is in storage after restart. Test in Task 5.
4. **Many clients open the same unloaded doc at once.** Exactly one `adapter.load` call, no duplicated content. Test in Task 5.
5. **A viewer sends update messages.** They are not applied, not broadcast and not persisted. Test in Task 5.

---

## File structure

```
agentspace/
├── package.json  pnpm-workspace.yaml  turbo.json  tsconfig.base.json
├── vitest.workspace.ts  .eslintrc.cjs  .prettierrc  .gitignore  .nvmrc
├── LICENSE  README.md  CONTRIBUTING.md  .changeset/config.json
├── .github/workflows/ci.yml
└── packages/
    ├── core/
    │   ├── package.json  tsconfig.json  tsup.config.ts
    │   ├── src/index.ts
    │   ├── src/editor.ts
    │   ├── src/nodes/{horizontal-rule-node.ts, image-node.ts, index.ts}
    │   ├── src/ids/{create-id.ts, block-id-state.ts, ensure-ids.ts, register.ts}
    │   ├── src/yjs/{keys.ts, provider-stub.ts, headless.ts, doc.ts, meta.ts}
    │   └── test/{nodes, ids, yjs, helpers}/*, test/convergence.property.test.ts
    └── server/
        ├── package.json  tsconfig.json  tsup.config.ts
        ├── src/index.ts  src/server.ts  src/types.ts
        ├── src/persistence/{types.ts, memory.ts, sqlite.ts}
        ├── src/docs/registry.ts
        ├── src/sync/{messages.ts, connection.ts, route.ts}
        └── test/{persistence, docs, sync}/*.test.ts, test/helpers/client.ts
```

`packages/core/src/index.ts` re-exports the node set, `createDocEditor`, the ID functions, and the yjs functions. `packages/server/src/index.ts` exports `createServer`, `memoryAdapter`, and the types. `sqliteAdapter` ships from the subpath `@agentspace/server/sqlite`, so `better-sqlite3` stays an optional peer dependency.

---

### Task 1: Monorepo scaffold and CI

**Files:**
- Create: every root file in the tree above, plus `packages/{core,server}/{package.json,tsconfig.json,tsup.config.ts,src/index.ts}`
- Test: `packages/core/test/smoke.test.ts`

**Interfaces:**
- Produces: workspace scripts `pnpm build|test|lint|typecheck` (turbo pipelines); `@agentspace/core` exports `VERSION: string` (temporary, removed in Task 4).

- [ ] **Step 1:** `git init`. Write root `package.json` (`private: true`, `packageManager: "pnpm@9"`, `engines.node: ">=20"`), `pnpm-workspace.yaml` (`packages/*`), `turbo.json` (`build` depends on `^build`, outputs `dist/**`; `test` and `typecheck` depend on `^build`), `tsconfig.base.json` (constraints above, `module: "ESNext"`, `moduleResolution: "Bundler"`, `target: "ES2022"`).
- [ ] **Step 2:** Package skeletons. Each `package.json` has `exports` with `import`/`require`/`types` pointing at `dist`, `files: ["dist"]`, `license: "MIT"`, and `sideEffects: false`. Server adds a `"./sqlite"` export and lists `better-sqlite3` under `peerDependencies` with `peerDependenciesMeta.optional`. tsup entries: core `src/index.ts`; server `src/index.ts` and `src/persistence/sqlite.ts`.
- [ ] **Step 3: Write the smoke test.** `expect(VERSION).toBe("0.0.0")` imported from `../src/index`.
- [ ] **Step 4:** `pnpm install && pnpm test`. Expected: 1 passed.
- [ ] **Step 5:** `pnpm build && pnpm typecheck && pnpm lint`. Expected: exit 0; `packages/core/dist/index.{js,cjs,d.ts}` exist.
- [ ] **Step 6:** `LICENSE` (MIT, "Agentspace contributors", 2026); `README.md` (one paragraph + link to `docs/spec.md`); `CONTRIBUTING.md` (setup, `pnpm test`, changesets); `.changeset/config.json` (`access: "public"`); `.github/workflows/ci.yml` (Node 20/22 matrix: install, lint, typecheck, test, build).
- [ ] **Step 7: Commit** `chore: scaffold agentspace monorepo with CI`.

---

### Task 2: Node set and headless editor

**Files:**
- Create: `packages/core/src/nodes/{horizontal-rule-node.ts,image-node.ts,index.ts}`, `packages/core/src/editor.ts`
- Test: `packages/core/test/nodes/nodes.test.ts`

**Interfaces:**
- Produces:
  - `DOC_NODES: ReadonlyArray<Klass<LexicalNode>>`: `HeadingNode`, `QuoteNode`, `ListNode`, `ListItemNode`, `CodeNode`, `LinkNode`, `TableNode`, `TableRowNode`, `TableCellNode`, `HorizontalRuleNode`, `ImageNode`. Paragraph, text and line break are built into Lexical.
  - `BLOCK_NODE_TYPES: readonly string[]` = `paragraph, heading, quote, list, listitem, code, table, tablerow, tablecell, horizontalrule, image`. These are the Lexical `getType()` names.
  - `HorizontalRuleNode`, `$createHorizontalRuleNode()`, `$isHorizontalRuleNode(node)`
  - `ImageNode`, `$createImageNode({ src, alt = "", width = null }: { src: string; alt?: string; width?: number | null })`, `$isImageNode(node)`
  - `createDocEditor(): LexicalEditor`: `createHeadlessEditor({ namespace: "agentspace", nodes: [...DOC_NODES], onError: (e) => { throw e } })`

Both custom nodes extend `DecoratorNode<null>` and return `null` from `decorate()`; `exportDOM` writes `<hr>` / `<img>`. `ImageNode` serializes `{ type: "image", version: 1, src, alt, width }`. Neither imports React.

- [ ] **Step 1: Write failing tests.**
  - `round-trips every block type`: a fixture `SerializedEditorState` contains every `BLOCK_NODE_TYPES` entry, a bullet, a number and a check list, a 2×2 table with a header cell, and text with each format flag. `editor.setEditorState(editor.parseEditorState(fixture))`, then `editor.getEditorState().toJSON()` deep-equals the fixture.
  - `image node keeps attrs`: `$createImageNode({ src: "a.png", alt: "A", width: 320 })` exports `{ src: "a.png", alt: "A", width: 320 }`.
  - `decorators render nothing in core`: `decorate()` returns `null` for both custom nodes.
  - `no react import`: `packages/core/dist` contains no `react` import once built (assert in Step 4 with `grep -L`).
- [ ] **Step 2:** `pnpm --filter @agentspace/core test nodes`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the node files, `nodes/index.ts` (`DOC_NODES`, `BLOCK_NODE_TYPES`) and `editor.ts`.
- [ ] **Step 4:** Run tests, then `pnpm --filter @agentspace/core build && ! grep -r "from \"react\"" packages/core/dist`. Expected: 3 passed; grep finds nothing.
- [ ] **Step 5: Commit** `feat(core): lexical node set and headless editor`.

---

### Task 3: Block IDs

**Files:**
- Create: `packages/core/src/ids/{create-id.ts,block-id-state.ts,ensure-ids.ts,register.ts}`
- Test: `packages/core/test/ids/{create-id,ensure-ids,register,ids.property}.test.ts`, `packages/core/test/helpers/ops.ts`

**Interfaces:**
- Consumes: `createDocEditor`, `BLOCK_NODE_TYPES` (Task 2).
- Produces:
  - `createBlockId(): string`
  - `isBlockId(value: unknown): value is string`
  - `blockIdState`: `createState("id", { parse: (v) => (isBlockId(v) ? v : null) })`
  - `$getBlockId(node: LexicalNode): string | null`
  - `$ensureBlockIds(prevKeyToId: ReadonlyMap<NodeKey, string>): number`: returns how many IDs it set.
  - `registerBlockIds(editor: LexicalEditor): () => void`
  - Test helper `test/helpers/ops.ts`: `type Op` and `$applyOp(op: Op): void` for the ops insert, split, merge, duplicate and delete. Task 6 reuses it.

Use nanoid `customAlphabet` with the 62 alphanumerics, length 8.

**Algorithm for `$ensureBlockIds`.** Walk `$getRoot()` depth-first and visit nodes whose `getType()` is in `BLOCK_NODE_TYPES`.
- A node without a valid ID gets `createBlockId()`.
- Group nodes by ID. In a group of more than one, the keeper is the node where `prevKeyToId.get(node.getKey()) === id`. If there is none, the keeper is the first in document order. Every other node gets a new ID.

**`registerBlockIds`** keeps a `Map<NodeKey, string>`.
- `registerUpdateListener` rebuilds it from each committed state.
- `registerNodeTransform(RootNode, () => $ensureBlockIds(map))` repairs IDs in the same commit. The root is marked dirty whenever any descendant changes.
- It returns a cleanup function that removes both registrations.

- [ ] **Step 1: Write failing tests.** Each uses `createDocEditor()` + `registerBlockIds` and `editor.update(fn, { discrete: true })`.
  - `createBlockId matches format`: 1 000 IDs match `/^b_[A-Za-z0-9]{8}$/` and are all distinct.
  - `assigns ids to new blocks`: append a paragraph; `$getBlockId` of it satisfies `isBlockId`.
  - `split keeps id on first half`: paragraph `b_AAAAAAAA` "hello world", caret at offset 5, `$getSelection().insertParagraph()`. First paragraph stays `b_AAAAAAAA`; second gets a new valid ID.
  - `merge keeps id of the first block`: `b_AAAAAAAA` + `b_BBBBBBBB`, caret at start of the second, `deleteCharacter(true)`. The result is `b_AAAAAAAA`.
  - `paste before original keeps original id` (Review Focus 2): doc `[A "x", B "y"]`. Insert `$parseSerializedNode(B.exportJSON())` before A. The block at index 2 ("y") is still `b_BBBBBBBB`; the copy at index 0 has a new ID.
  - `nested blocks get ids`: a list with 2 items, then the list and both `listitem`s have IDs.
  - `idempotent`: `$ensureBlockIds` on an already-valid doc returns 0.
  - `cleanup unregisters`: after calling the returned function, a new paragraph keeps a `null` ID.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the four `ids` files and `test/helpers/ops.ts`.
- [ ] **Step 4: Property test** `ids unique after random edits` (fast-check, 200 runs). Sequences of 1–30 `Op`s, with random targets and offsets, each applied via `$applyOp` in a discrete update. After each op, every block has a valid ID and all IDs are unique.
- [ ] **Step 5:** Run. Expected: all pass.
- [ ] **Step 6: Commit** `feat(core): stable unique block ids`.

---

### Task 4: Yjs mapping and headless editing

**Files:**
- Create: `packages/core/src/yjs/{keys.ts,provider-stub.ts,headless.ts,doc.ts,meta.ts}`
- Modify: `packages/core/src/index.ts` (final export surface; remove `VERSION`)
- Test: `packages/core/test/yjs/{doc,edit,meta}.test.ts`; delete `test/smoke.test.ts`

**Interfaces:**
- Consumes: `createDocEditor`, `registerBlockIds`, `$getBlockId` (Tasks 2–3).
- Produces:
  - `CONTENT_KEY = "root"` (owned by `@lexical/yjs`), `META_KEY = "meta"`, `PROPOSALS_KEY = "proposals"`
  - `createYDoc(init?: { title?: string; content?: SerializedEditorState }): Promise<Y.Doc>`: guarantees at least one paragraph.
  - `readDoc(ydoc: Y.Doc): Promise<SerializedEditorState>`
  - `editDoc(ydoc: Y.Doc, fn: () => void, origin?: unknown): Promise<SerializedEditorState>`: `fn` runs inside a Lexical update and may call `$` functions.
  - `getTitle(ydoc: Y.Doc): string` (default `"Untitled"`); `setTitle(ydoc: Y.Doc, title: string): void`

**Headless approach (`headless.ts`).** Internal function: `withScratchEditor<T>(source: Y.Doc, fn: (editor: LexicalEditor) => T | Promise<T>): Promise<{ result: T; update: Uint8Array }>`.
1. Create a scratch `Y.Doc` and set `scratch.clientID = source.clientID`, so the state vector doesn't gain a client per edit.
2. Create `createDocEditor()` and call `registerBlockIds`.
3. Call `createBinding(editor, providerStub, "root", scratch, new Map([["root", scratch]]))`.
4. Wire `registerUpdateListener` → `syncLexicalUpdateToYjs`, and `binding.root.getSharedType().observeDeep` → `syncYjsChangesToLexical`. This follows Lexical's documented headless collaboration recipe.
5. Apply `Y.encodeStateAsUpdate(source)` to scratch, then flush with a no-op discrete update.
6. Run `fn`.
7. Return `Y.encodeStateAsUpdate(scratch, Y.encodeStateVector(source))`, then unregister everything.

`editDoc` applies that update to `source` with `Y.applyUpdate(source, update, origin)`. `providerStub` implements the awareness and provider methods `createBinding` touches as no-ops.

Pin one exact version for `lexical` and every `@lexical/*` package. If `createBinding` or the sync functions differ in that version, fix it in `headless.ts` only.

- [ ] **Step 1: Write failing tests.**
  - `block ids survive a Yjs round trip` (write and run this one first; it checks the NodeState risk): `createYDoc()`, then `readDoc` twice, and the paragraph has the same valid ID both times. If it fails, switch `blockIdState` to subclassed block nodes storing `__blockId`, keep the Task 3 API unchanged, and note it in the commit.
  - `createYDoc with content round-trips`: block types and text from `readDoc` equal the fixture's.
  - `new doc has one paragraph`: `(await readDoc(await createYDoc())).root.children` has length 1, type `paragraph`.
  - `editDoc appends with id`: append paragraph "hi". The last block's text is "hi" with a valid ID, and `readDoc` returns the same state.
  - `editDoc is incremental`: the encoded update from an edit to block 2 is smaller than `Y.encodeStateAsUpdate(ydoc)` taken before the edit.
  - `two docs converge`: `b` loads `a`'s state; both edit independently and exchange updates both ways; the two `readDoc` results deep-equal.
  - `origin is passed`: an `afterTransaction` listener sees `origin === "test"`.
  - `state vector stays one client`: 10 `editDoc` calls on a new doc leave `Y.decodeStateVector(Y.encodeStateVector(doc)).size === 1`.
  - `title defaults and sets`: `getTitle(new Y.Doc()) === "Untitled"`; after `setTitle(d, "Q3")` it is `"Q3"`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the five files and update `index.ts` to export everything from Tasks 2–4.
- [ ] **Step 4:** `pnpm --filter @agentspace/core test && pnpm --filter @agentspace/core build`. Expected: all pass; `dist/index.d.ts` exports every name above.
- [ ] **Step 5: Commit** `feat(core): yjs mapping and headless editDoc`.

---

### Task 5: Server — persistence, registry, sync

**Files:**
- Create: `packages/server/src/persistence/{types.ts,memory.ts,sqlite.ts}`, `src/docs/registry.ts`, `src/sync/{messages.ts,connection.ts,route.ts}`, `src/server.ts`, `src/types.ts`, `src/index.ts`
- Test: `packages/server/test/persistence/contract.ts` (shared suite), `test/persistence/{memory,sqlite}.test.ts`, `test/docs/registry.test.ts`, `test/sync/{sync,auth,persistence}.test.ts`, `test/helpers/client.ts`

**Interfaces:**
- Consumes: `createYDoc`, `getTitle`, `readDoc`, `editDoc` (Task 4). All but `getTitle` are async.
- Produces:
  - `interface PersistenceAdapter { load(docId): Promise<Uint8Array | null>; appendUpdate(docId, update: Uint8Array): Promise<void>; compact(docId, snapshot: Uint8Array): Promise<void>; list(query?: string): Promise<DocSummary[]>; close?(): Promise<void> }`
  - `type DocSummary = { docId: string; title: string; updatedAt: number }`. `title` comes from the latest `compact` snapshot via `getTitle`, `"Untitled"` before the first compaction. `list(query)` filters titles by case-insensitive substring and sorts by `updatedAt` descending.
  - `memoryAdapter(): PersistenceAdapter`; `sqliteAdapter({ filename }: { filename: string }): PersistenceAdapter`. Tables `docs(doc_id PK, snapshot BLOB, title TEXT, updated_at INTEGER)` and `updates(id INTEGER PK AUTOINCREMENT, doc_id TEXT, data BLOB)`. `load` merges snapshot + updates with `Y.mergeUpdates`; `compact` replaces both in one transaction.
  - `type User = { id: string; name: string; role: "viewer" | "editor" | "agent" }`
  - `type ServerOptions = { port?: number; persistence: PersistenceAdapter; authenticate: (token: string, docId: string) => Promise<User | null>; unloadAfterMs?: number; compactEvery?: number }`
  - `createServer(opts: ServerOptions): AgentspaceServer`, where `AgentspaceServer = { listen(): Promise<{ port: number }>; close(): Promise<void> }`
  - `class DocRegistry { constructor(adapter, opts: { unloadAfterMs: number; compactEvery: number }); acquire(docId): Promise<Y.Doc>; release(docId): void; flush(): Promise<void> }`

**Registry rules.** Concurrent `acquire` calls for one docId share a single pending load promise. The ydoc's `update` handler calls `appendUpdate` for every update and chains writes on a per-doc promise queue. When the count reaches `compactEvery`, it calls `compact(Y.encodeStateAsUpdate(doc))` and resets the count. When the refcount hits 0, start the unload timer. If the doc is re-acquired before the timer fires, cancel it. On fire: drain the queue, compact, destroy the doc and drop it. `flush` drains every queue; `close` calls flush and then compacts.

**Sync rules.**
- Message types: `0` = sync (y-protocols `readSyncMessage`), `1` = awareness.
- On connect: validate the path and docId (`4400`), then `authenticate` (`null` → `4401`, role `agent` → `4403`). Then `acquire`, send sync step 1, and send the awareness state.
- Viewer: answer the client's sync step 1, but drop its step 2 and update messages.
- Broadcast each doc update to every other connection on that doc, using the connection as the transaction origin so it isn't echoed back.
- On close: remove the client's awareness states and `release`.

- [ ] **Step 1: Write the adapter contract suite** `runAdapterContract(name, make)`:
  - `load unknown returns null`
  - `append then load reconstructs`: apply 3 updates from a doc with text "abc"; a fresh `Y.Doc` given `load()` reads "abc".
  - `compact replaces updates`: after compact, `load()` still reads "abc" and the sqlite `updates` row count for the doc is 0.
  - `list returns title after compact and filters`: docs titled "Q3 plan" and "Hiring". `list("q3")` returns exactly one item, `docId` matches.

  Run it for memory and for sqlite (temp file in `os.tmpdir()`).
- [ ] **Step 2:** Run. Expected: FAIL. Implement the adapters. Run. Expected: 8 passed.
- [ ] **Step 3: Write registry tests** (fake timers, spy adapter):
  - `concurrent acquire loads once` (Review Focus 4): 20 parallel `acquire("d1")` calls give 1 `load` call and all resolve to the same `Y.Doc`.
  - `compacts every N updates`: with `compactEvery: 3`, 7 updates give 2 compact calls.
  - `unloads after delay and compacts`: release, advance 59 999 ms → still loaded; advance 1 ms → compact called, next acquire calls `load` again.
  - `reacquire cancels unload`.
- [ ] **Step 4:** Run. Expected: FAIL. Implement `DocRegistry`. Run. Expected: pass.
- [ ] **Step 5: Write sync tests.** `test/helpers/client.ts` exports `connect(port, docId, token): Promise<{ ydoc, provider, closed: Promise<number> }>`, using `y-websocket`'s `WebsocketProvider` with `WebSocketPolyfill: ws` and `params: { token }`. `authenticate` maps `"ed1"`/`"ed2"` → editor, `"view"` → viewer, `"bot"` → agent, anything else → null.
  - `two editors converge`: A edits with `await editDoc(...)` on its provider's ydoc, and B's `await readDoc(...)` has the text within 1 s. Edit B back; both docs are equal.
  - `bad token closes 4401`; `agent role closes 4403`; `invalid docId "../x" closes 4400`.
  - `viewer edits are ignored` (Review Focus 5): the viewer edits locally. After 300 ms the editor's doc is unchanged, and the adapter received no update for that edit.
  - `awareness propagates`: A sets a local state field `user.name = "A"`; B sees it in `provider.awareness.getStates()` within 1 s.
  - `restart without compaction keeps acked updates` (Review Focus 3): use sqlite with `compactEvery: 10000`. A edits, `server.flush()`, close the server without compacting (test-only `close({ compact: false })`), start a new server on the same file, connect C. C reads the edit.
- [ ] **Step 6:** Run. Expected: FAIL. Implement `messages.ts`, `connection.ts`, `route.ts` and `server.ts`. Run. Expected: all pass.
- [ ] **Step 7:** `pnpm build && pnpm typecheck && pnpm lint`. Expected: exit 0. Check every file in `src/` is at most 150 lines (`wc -l`).
- [ ] **Step 8: Commit** `feat(server): sync server with auth and persistence`.

`close({ compact?: boolean })` is the only addition to `AgentspaceServer` beyond the spec; it defaults to `true`.

---

### Task 6: Convergence property test and Phase 1 gate

**Files:**
- Create: `packages/core/test/convergence.property.test.ts`, `packages/server/test/sync/multi-client.test.ts`

**Interfaces:**
- Consumes: `createYDoc`, `editDoc`, `readDoc`, `$getBlockId` (Tasks 3–4); `$applyOp` test helper (Task 3); `createServer`, `memoryAdapter`, `connect` helper (Task 5).

- [ ] **Step 1: Write the core property test** `three peers converge with unique ids` (fast-check, 100 runs; Review Focus 1). Create 3 ydocs from one `createYDoc` seed. Each peer applies 1–15 random `$applyOp` ops via `editDoc`, without syncing. Deliver every peer's updates to all peers in a random permutation. Assert:
  - `readDoc` deep-equals across peers.
  - Every block ID is valid and unique.

  Remote updates skip transforms in `@lexical/yjs`, so uniqueness must already hold on each peer. A failure here is a real bug; fix it in `src/ids`, never in the test.
- [ ] **Step 2: Write the server test** `three clients with interleaved edits converge`. Clients A, B and C each make 20 `$applyOp` edits via `editDoc` with random 0–20 ms delays. Wait for quiescence (no update for 300 ms). The three `readDoc` results are equal, and IDs are unique.
- [ ] **Step 3:** `pnpm test`. Expected: all pass across both packages.
- [ ] **Step 4:** Push the branch and confirm the CI workflow is green on Node 20 and 22.
- [ ] **Step 5: Commit** `test: phase 1 convergence gate`.

**Phase 1 is done when:** Task 6 passes in CI, and `pnpm build` produces both packages with the export surface listed in Tasks 4 and 5.
