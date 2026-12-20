# Agentspace Phase 2 Follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every item the Phase 2 mission report deferred, so Phase 3 starts from a clean editor: undo, connection, images, presence, CI.

**Architecture:** All changes are inside `@agentspace/react`, `@agentspace/core` (image node only) and `apps/playground`. Undo work extends the existing Yjs `UndoManager.deleteFilter`. Connection work stays in the provider factory and the per-editor Zustand store. Image paste goes through a new optional `uploadImage` on `AgentspaceProvider`. No server package changes.

**Tech Stack:** As Phase 2: TypeScript strict, Lexical 0.54.0 (pinned), `@lexical/yjs` 0.54.0, Yjs 13.6, y-websocket, Zustand, Vitest, Playwright (Chromium, Firefox, WebKit), Next.js 16 playground.

**Spec:** `docs/spec.md` (§9, §12 Phase 2) and the deferred list in `docs/actionboard-v5-missions/2026-12-13-agentspace-phase-2-react-editor/mission-report.md`. All Global Constraints of `docs/superpowers/plans/2026-12-13-phase-2-react-editor.md` still apply.

## Decisions taken with the user (2026-12-20)

1. Image paste uses an optional `uploadImage(file: File) => Promise<string>` on `AgentspaceProvider`. Without it, pasted image files are ignored. The playground gets a dev-only upload route.
2. `DocEditor.Toolbar` stops rendering `PresenceList`. The all-in-one `<DocEditor>` renders it instead. Hosts using the headless parts place `PresenceList` themselves.
3. The upstream Lexical issue is drafted into `docs/upstream/`, not filed.
4. Work runs as a mission on branch `phase-2-followups`, one reviewed task at a time, ending in a PR.

## Global Constraints

- Everything in the Phase 2 plan's Global Constraints, verbatim, still holds (150-line files, no comments except one top-of-file note, `cn()` for classes, Zustand selectors only, few hooks, relative imports inside packages, `@/` in the playground, Lexical pinned at `0.54.0`).
- Connection status values stay `"connecting" | "connected" | "disconnected" | "rejected"`. **Amended:** a 4401 close on a connection that has synced at least once triggers exactly one token refresh and reconnect; only if the fresh token equals the rejected one, or `getToken` rejects, does the status become `rejected` with code 4401. A 4401 on a connection that never synced stays terminal `rejected`. 4400 and 4403 stay terminal. 4408 stays `disconnected` and retries.
- Image `src` values allowed anywhere (paste, JSON import, DOM render, upload result): `http:` and `https:` only. No `data:`, `blob:`, `javascript:` or relative URLs.
- Playground upload route accepts `image/png`, `image/jpeg`, `image/gif`, `image/webp` only (no SVG), at most 5 MiB, and is marked DEV ONLY like `dev-server.ts`.
- Do not add a `HistoryPlugin` and do not replace `CollaborationPlugin`'s undo manager.

## Review Focus

1. **Undo of a new block another user typed into** (Enter, then a collaborator types, then undo). Ben's text survives in that block on both peers and the peers converge. Test in Task 2 (unit and e2e).
2. **The sync server is down for longer than one retry.** The status shows `disconnected` steadily, never cycling through `connecting`, and returns to `connected` when the server is back. Test in Task 3.
3. **A token expires while the editor is open.** The next reconnect uses a fresh `getToken()` value and the user never sees `rejected`. Test in Task 4.
4. **Pasted HTML or a remote peer carries `<img src="javascript:…">` or a `data:` URL.** No unsafe `src` reaches the DOM. Test in Task 5.
5. **An upload fails or resolves to an unsafe URL.** Nothing is inserted, the editor stays usable, and the error goes to `console.error`. Test in Task 6.

---

## File structure

| File | Responsibility | Task |
|---|---|---|
| `packages/react/src/provider/undo-filter.ts` | Installs the delete filter on undo transactions, composing with any existing filter | 1, 2 |
| `packages/react/src/provider/undo-occupancy.ts` (new) | Pure checks: is a text marker or a block occupied by other clients' live content | 2 |
| `packages/react/test/provider/undo-filter.test.ts` | Unit tests for the filter | 1 |
| `packages/react/test/provider/undo-block.test.ts` (new) | Unit tests for whole-block undo | 2 |
| `apps/playground/e2e/undo.spec.ts` | e2e for whole-block undo | 2 |
| `packages/react/src/provider/provider-factory.ts` | Status emission and token refresh | 3, 4 |
| `packages/react/src/store/editor-store.ts` | Block menu closes when the editor stops being editable | 3 |
| `packages/react/src/editor/use-token.ts`, `root.tsx` | Fresh token per `getToken`; remount on user change | 4 |
| `packages/core/src/nodes/image-src.ts` (new), `image-node.ts` | Safe `src` check, `importDOM`, render guard | 5 |
| `packages/react/src/editor/image-paste-plugin.tsx` (new), `provider/config.ts`, `provider/agentspace-provider.tsx` | Upload hook and paste handling | 6 |
| `apps/playground/app/api/upload/route.ts`, `app/uploads/[name]/route.ts` (new) | Dev upload and serving | 6 |
| `packages/react/src/toolbar/toolbar.tsx`, `editor/doc-editor.tsx` | Presence placement | 7 |
| `.github/workflows/ci.yml`, `docs/upstream/lexical-undo-orphan.md` (new), `.changeset/*.md`, READMEs, `docs/spec.md` | CI, upstream draft, release notes, docs | 8 |

---

### Task 1: Harden the undo filter (four low findings and the redo test)

**Files:**
- Modify: `packages/react/src/provider/undo-filter.ts`
- Test: `packages/react/test/provider/undo-filter.test.ts`

**Interfaces:**
- Produces: `registerUndoFilter(doc: Y.Doc): void` (unchanged signature), `isUndoManager(origin: unknown): origin is Y.UndoManager` exported from `undo-filter.ts`.

- [ ] **Step 1: Write the failing tests** in `undo-filter.test.ts`:
  - `"keeps a filter the consumer set on the undo manager"`: set `ana.undoManager.deleteFilter = (item) => !marked.has(item)` before an undo; assert the consumer filter is still called (spy) and its `false` still blocks a delete, while the existing "keeps Ben's text" expectation (`["B1","B1"]`) still holds.
  - `"installs the filter only once per undo manager"`: run two undos; assert the consumer spy is called once per item, not twice (no double wrapping).
  - `"sees text typed after a deleted embed"`: build a run marker, a deleted inner `ContentType` item, then Ben's `ContentString` whose origin is inside the run; assert `isOccupied` keeps the marker (undo leaves `"B1"` on both peers).
  - `"recognises an undo manager from another yjs copy"`: `isUndoManager({ deleteFilter: () => true, undoStack: [], redoStack: [] })` is `true`; `isUndoManager({})`, `isUndoManager(null)` and `isUndoManager("x")` are `false`.
  - `"redo after a filtered undo restores Ana's text and keeps Ben's"`: Ana types `A1`, Ben types `B1`, Ana undoes (`B1`), Ana redoes (`A1B1`), Ana undoes (`B1`), Ben types `C` (`B1C`); assert both peers at every step.

- [ ] **Step 2: Run** `pnpm --filter @agentspace/react exec vitest run test/provider/undo-filter.test.ts`. Expected: the new tests FAIL (consumer filter lost, `isUndoManager` not exported, deleted-embed case orphans).

- [ ] **Step 3: Implement** in `undo-filter.ts`:
  - `isUndoManager` by duck typing: object, `typeof deleteFilter === "function"`, `Array.isArray(undoStack)`. Replace `instanceof Y.UndoManager`.
  - A module `WeakSet<object>` of managers already wrapped. On the first undo transaction of a manager, capture its current `deleteFilter` and set `deleteFilter = (item) => previous(item) && ours(item)`. Never wrap twice.
  - In `isOccupied`, a `ContentType` item ends the run only when `!item.deleted`.

- [ ] **Step 4: Run** the same command. Expected: all tests in the file PASS. Then `pnpm --filter @agentspace/react test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/provider/undo-filter.ts packages/react/test/provider/undo-filter.test.ts
git commit -m "fix(react): compose with consumer undo filters and skip deleted embeds"
```

### Task 2: Whole-block undo keeps a collaborator's text

**Files:**
- Create: `packages/react/src/provider/undo-occupancy.ts`
- Modify: `packages/react/src/provider/undo-filter.ts`
- Test: `packages/react/test/provider/undo-block.test.ts`, `apps/playground/e2e/undo.spec.ts`
- Docs: `README.md` and `packages/react/README.md` (Known limitations)

**Interfaces:**
- Consumes: `registerUndoFilter`, `isUndoManager` (Task 1); `createPeer`, `link` from `test/helpers/collab-pair.ts`.
- Produces: `isTextMarkerOccupied(marker: Y.Item): boolean` (moved `isOccupied`), `isBlockOccupied(block: Y.Item, undoer: number): boolean`, `isBlock(item: Y.Item): boolean`, all in `undo-occupancy.ts`.

Rule: a block item is an `Item` whose `content` is `ContentType` holding a `Y.XmlText` (a v1 element node). It is occupied when any live (`!deleted`) item inside its type, searched recursively through nested `Y.XmlText` blocks, has `id.client !== undoer`. The filter returns `false` (keep) for an occupied block. `undoer` is `tr.doc.clientID`.

- [ ] **Step 1: Write the failing unit tests** in `undo-block.test.ts` (two peers, both with the filter):
  - `"undo of Ana's new paragraph keeps Ben's text in it"`: start `["A1"]`; Ana appends a paragraph (Enter at end); Ben types `B1` into it; Ana undoes. Both peers' paragraph texts equal `["A1","B1"]`.
  - `"undo of Ana's new list item keeps Ben's text in it"`: same with a bullet list item; both peers show one list item `B1`.
  - `"split then undo restores Ana's text and keeps Ben's paragraph"`: start `["helloworld"]` typed by Ana; Ana splits after `hello`; Ben types `B` at the start of `world`; Ana undoes. Both peers converge, the first paragraph is `helloworld`, and `B` survives in a second paragraph.
  - `"undo of Ana's paragraph with only her text removes it"`: Ana appends a paragraph and types `A2`; Ana undoes twice; both peers equal `["A1"]`.
  - `"peers converge after undo and further typing by both"`: after the first scenario, Ana types `X` and Ben types `Y` in the kept paragraph; the two peers' JSON editor states are equal.

- [ ] **Step 2: Run** `pnpm --filter @agentspace/react exec vitest run test/provider/undo-block.test.ts`. Expected: the first three FAIL (Ben's text removed), the last two PASS.

- [ ] **Step 3: Implement** `undo-occupancy.ts` (move the text-marker helpers there) and call `isBlock` / `isBlockOccupied` from the filter before the text-marker check.

- [ ] **Step 4: Run** the unit file. Expected: PASS. Run `pnpm --filter @agentspace/react test`. Expected: PASS.

- [ ] **Step 5: Add the e2e test** `"undo of Ana's new paragraph keeps Ben's text (Ana created the block)"` to `apps/playground/e2e/undo.spec.ts`, following the existing tests' `open` fixture: Ana presses Enter, Ben types `B1` in the new paragraph, Ana presses the platform undo shortcut; both pages show `B1` in the second paragraph.

- [ ] **Step 6: Run** `pnpm build && pnpm --filter playground exec playwright test e2e/undo.spec.ts`. Expected: PASS in all three browsers, three consecutive runs.

- [ ] **Step 7: Update Known limitations** in both READMEs: remove the whole-block paragraph; keep one line that undo reverts Yjs insertions, so a block Ana created that holds only her own text disappears even if Ben formatted it. **If Steps 4–6 cannot be made to pass without divergence, stop, revert the filter change, keep the e2e test as `test.fail` with a pointer to `docs/upstream/lexical-undo-orphan.md`, keep the old limitation text, and report.**

- [ ] **Step 8: Commit**

```bash
git add packages/react/src/provider packages/react/test/provider/undo-block.test.ts apps/playground/e2e/undo.spec.ts README.md packages/react/README.md
git commit -m "fix(react): keep a collaborator's text when undoing a block they typed into"
```

### Task 3: Steady status during outages and block menu closing

**Files:**
- Modify: `packages/react/src/provider/provider-factory.ts`, `packages/react/src/store/editor-store.ts`
- Test: `packages/react/test/provider/provider-factory.test.ts`, `packages/react/test/store/store.test.ts`, `packages/react/test/toolbar/editable.test.tsx`

**Interfaces:**
- Produces: unchanged `createProviderFactory` signature in this task. Store `setStatus` and `setReadOnly` also set `blockMenuOpen: false` when the resulting state is not editable (`selectEditable`).

Rule: the factory keeps the last emitted state per provider. It emits `connecting` only if the last state is not `disconnected`. Every other event is emitted as today.

- [ ] **Step 1: Write the failing tests:**
  - `provider-factory.test.ts`: `"stays disconnected while the server is down"`. Connect to `startTestServer()`, wait for `connected`, close the server, collect statuses for 1500 ms. Expected: the collected list after `connected` is exactly `[{ state: "disconnected" }]`. Restart a server on the same port; expected: the next status is `connected`.
  - `store.test.ts`: `"closes the block menu when the editor stops being editable"`: open the menu while connected, `setStatus({ state: "disconnected" })`, expect `blockMenuOpen === false`; reconnect, expect still `false`. Same for `setReadOnly(true)`.
  - `editable.test.tsx`: `"block menu does not reopen after reconnect"`: open the menu, drop to `disconnected`, return to `connected`; the listbox is not in the DOM.

- [ ] **Step 2: Run** `pnpm --filter @agentspace/react exec vitest run test/provider/provider-factory.test.ts test/store test/toolbar/editable.test.tsx`. Expected: the three new tests FAIL.

- [ ] **Step 3: Implement** the last-state rule in `createProviderFactory` and the store change in `setStatus` / `setReadOnly`. No new `useEffect`.

- [ ] **Step 4: Run** the same command, then the whole package. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/provider/provider-factory.ts packages/react/src/store/editor-store.ts packages/react/test
git commit -m "fix(react): keep status steady during outages and close the block menu when not editable"
```

### Task 4: Token refresh on reconnect and user change without a key

**Files:**
- Modify: `packages/react/src/provider/provider-factory.ts`, `packages/react/src/editor/use-provider-factory.ts`, `packages/react/src/editor/use-token.ts`, `packages/react/src/editor/root.tsx`, `apps/playground/components/editor-shell.tsx`
- Modify: `packages/react/test/helpers/server.ts` (add `authenticate` override option)
- Test: `packages/react/test/provider/token-refresh.test.ts` (new), `packages/react/test/editor/navigation.test.tsx`

**Interfaces:**
- Consumes: Task 3's last-state rule.
- Produces: `createProviderFactory({ serverUrl, token, getToken, onStatus }: ProviderFactoryOptions)` where `getToken: () => Promise<string>`. `startTestServer({ seed?, authenticate? })`.

Rules:
- On every `connection-close` that does not end as `rejected`, call `getToken()` and set `provider.params = { token }` when it resolves. Errors are ignored here (the next connect uses the previous token).
- On a 4401 close after the provider has synced at least once: emit `disconnected`, call `getToken()`; if the value differs from the token that was rejected, set `params` and call `provider.connect()`. Otherwise, or if `getToken` rejects, emit `{ state: "rejected", code: 4401 }`. At most one retry per rejected token value.
- `useToken` re-requests when `getToken` changes identity (replace the `??=` cache with one keyed by the `getToken` reference).
- `Root` keys `RootForDoc` by `` `${docId}:${user.id}` ``. The playground's `EditorShell` drops its own `key` so the e2e user switch exercises the library path.

- [ ] **Step 1: Write the failing tests** in `token-refresh.test.ts` (use `trackSockets()` and a mutable accepted-token set in `authenticate`):
  - `"reconnects with a fresh token after a dropped connection"`: `getToken` yields `t1` then `t2`; connect; revoke `t1`, accept `t2`; close the tracked socket with code 1000. Expected: status returns to `connected` and `authenticate` last saw `t2`; status never `rejected`.
  - `"retries once on 4401 after a prior sync"`: same, but the stale token reaches the server first (make `getToken` resolve `t2` after 300 ms). Expected: one 4401, then `connected` with `t2`.
  - `"stays rejected when the refreshed token is the same"`: `getToken` always yields `t1`; after revoking `t1` and dropping the socket, expected final status `{ state: "rejected", code: 4401 }` and `getToken` called a bounded number of times (≤ 3).
  - `"first connection with a bad token stays rejected"`: unchanged behaviour, `getToken` called once.
  - `navigation.test.tsx`: `"changing user without a key reconnects as the new user"`: rerender `Root` with the same `docId` and a new `user`; presence shows the new name and the server sees the new user's token.

- [ ] **Step 2: Run** `pnpm --filter @agentspace/react exec vitest run test/provider/token-refresh.test.ts test/editor/navigation.test.tsx`. Expected: new tests FAIL.

- [ ] **Step 3: Implement** the rules above.

- [ ] **Step 4: Run** the package tests and `pnpm build && pnpm --filter playground exec playwright test e2e/navigation.spec.ts e2e/access.spec.ts`. Expected: PASS.

- [ ] **Step 5: Update** `docs/spec.md` §9's `useDocument()` row with the amended 4401 rule from Global Constraints.

- [ ] **Step 6: Commit**

```bash
git add packages/react apps/playground/components/editor-shell.tsx docs/spec.md
git commit -m "feat(react): refresh the token on reconnect and remount on user change"
```

### Task 5: Safe image `src` in the core image node

**Files:**
- Create: `packages/core/src/nodes/image-src.ts`
- Modify: `packages/core/src/nodes/image-node.ts`, `packages/core/src/nodes/index.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/nodes/image-dom.test.ts`

**Interfaces:**
- Produces: `isSafeImageSrc(src: string): boolean` exported from `@agentspace/core`. `ImageNode.importDOM()` converts `<img>` elements.

Rules: `isSafeImageSrc` parses with `new URL(src)` (no base) and accepts protocol `http:` or `https:`. `importDOM` maps `img` to an `ImageNode` with `src`, `alt` and numeric `width`, or to `{ node: null }` when the src is unsafe. `importJSON` with an unsafe `src` produces an image with `src: ""`. `writeAttrs` sets `src` only when safe and removes the attribute otherwise. `@agentspace/react`'s `validateImageUrl` now delegates to `isSafeImageSrc`.

- [ ] **Step 1: Write the failing tests** in `image-dom.test.ts`:
  - `"isSafeImageSrc accepts http and https only"`: `true` for `https://x.test/a.png` and `http://x.test/a.png`; `false` for `javascript:alert(1)`, `data:image/png;base64,AAAA`, `blob:https://x.test/1`, `/a.png`, `""`.
  - `"an unsafe src never reaches the DOM"`: a node constructed with `javascript:alert(1)` renders an `img` without a `src` attribute; `updateDOM` to that value removes an existing `src`.
  - `"pasted HTML imports safe images and drops unsafe ones"`: `$generateNodesFromDOM` on `<img src="https://x.test/a.png" alt="A" width="40"><img src="javascript:x">` yields exactly one `ImageNode` with `src`, `alt` `A` and width `40`.
  - `"importJSON blanks an unsafe src"`.

- [ ] **Step 2: Run** `pnpm --filter @agentspace/core exec vitest run test/nodes/image-dom.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** the rules. Add `@lexical/html` 0.54.0 to core's devDependencies only if the test needs `$generateNodesFromDOM` and it is not already present.

- [ ] **Step 4: Run** core and react tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core packages/react/src/lib/validate-url.ts
git commit -m "fix(core): only render http and https image sources and import pasted images"
```

### Task 6: Image paste through an upload hook

**Files:**
- Create: `packages/react/src/editor/image-paste-plugin.tsx`
- Modify: `packages/react/src/provider/config.ts`, `packages/react/src/provider/agentspace-provider.tsx`, `packages/react/src/editor/plugins.tsx`, `packages/react/src/index.ts` (types only), `packages/react/README.md`
- Create: `apps/playground/app/api/upload/route.ts`, `apps/playground/app/uploads/[name]/route.ts`
- Modify: `apps/playground/components/doc-view.tsx`
- Test: `packages/react/test/editor/image-paste.test.tsx` (new), `apps/playground/e2e/paste.spec.ts`

**Interfaces:**
- Consumes: `isSafeImageSrc` (Task 5), `selectEditable`.
- Produces: `AgentspaceProviderProps.uploadImage?: (file: File) => Promise<string>`; `AgentspaceConfig.uploadImage?` with the same type.

Rules:
- `ImagePastePlugin` registers `PASTE_COMMAND` at `COMMAND_PRIORITY_HIGH`. It handles the event only when the editor is editable, `uploadImage` is set, and `clipboardData.files` contains at least one file whose `type` starts with `image/`. Then it calls `preventDefault()`, returns `true`, uploads each image file in order, and for each result that passes `isSafeImageSrc` inserts `$createImageNode({ src, alt: file.name })` at the selection. Otherwise it returns `false` and Lexical's default paste runs (text and HTML still paste).
- A rejected upload or an unsafe result inserts nothing and calls `console.error` with the error.
- Playground route `POST /api/upload`: `multipart/form-data` field `file`; checks type and size from Global Constraints; writes to `apps/playground/.data/uploads/<crypto.randomUUID()><ext>` (no new dependency); responds `{ url }` with an absolute `http://` URL built from the request URL. `GET /uploads/[name]` streams the file with its content type, rejecting names that do not match `/^[A-Za-z0-9_-]+\.(png|jpe?g|gif|webp)$/`. Both files start with the DEV ONLY note.

- [ ] **Step 1: Write the failing tests** in `image-paste.test.tsx`:
  - `"pasting an image file uploads it and inserts an image"`: `uploadImage` resolves `https://x.test/a.png`; dispatch a paste with one `image/png` file; one image with that `src` is in the editor.
  - `"pasting without uploadImage does not insert an image"`.
  - `"text paste still works when uploadImage is set"`.
  - `"a failed upload inserts nothing and logs"`: `uploadImage` rejects; no image; `console.error` called once.
  - `"an unsafe upload result inserts nothing"`: resolves `javascript:x`.
  - `"a viewer's paste does not upload"`: `readOnly`; `uploadImage` not called.

- [ ] **Step 2: Run** `pnpm --filter @agentspace/react exec vitest run test/editor/image-paste.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement** the plugin, config and provider prop, then the playground routes, and pass an `uploadImage` that POSTs to `/api/upload` in `doc-view.tsx` (a module-level function, so its identity is stable).

- [ ] **Step 4: Add e2e** `"pasting an image file inserts it for both users"` to `paste.spec.ts`: dispatch a synthetic paste with a small PNG `File` built in the page; both pages show one `img` whose `src` starts with `http://`.

- [ ] **Step 5: Run** package tests, `pnpm build`, and `pnpm --filter playground exec playwright test e2e/paste.spec.ts`. Expected: PASS in all three browsers.

- [ ] **Step 6: Commit**

```bash
git add packages/react apps/playground
git commit -m "feat(react): paste images through an uploadImage hook"
```

### Task 7: Presence placement

**Files:**
- Modify: `packages/react/src/toolbar/toolbar.tsx`, `packages/react/src/editor/doc-editor.tsx`, `packages/react/README.md`
- Test: `packages/react/test/toolbar/toolbar.test.tsx`, `packages/react/test/editor/doc-editor.test.tsx`, `apps/playground/e2e/collab.spec.ts`

**Interfaces:**
- Produces: `DocEditor` renders `<PresenceList />` before `Content` whatever the `toolbar` value. `Toolbar` renders no presence.

- [ ] **Step 1: Write the failing tests:**
  - `toolbar.test.tsx`: `"toolbar renders no collaborator list"`: no `list` named `Collaborators` inside `role="toolbar"`.
  - `doc-editor.test.tsx`: `"DocEditor shows one collaborator list with and without the toolbar"`: exactly one `list` named `Collaborators` for `toolbar="default"` and for `toolbar="none"`.
  - `collab.spec.ts`: `"an editor sees one collaborator list"`: Ana's page has exactly one `list` named `Collaborators`.

- [ ] **Step 2: Run** the two unit files. Expected: FAIL.

- [ ] **Step 3: Implement**, and add a "Presence" line to the package README's headless section.

- [ ] **Step 4: Run** package tests, `pnpm build`, and `pnpm --filter playground exec playwright test e2e/collab.spec.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react apps/playground/e2e/collab.spec.ts
git commit -m "fix(react): render presence from DocEditor, not the toolbar"
```

### Task 8: CI actions, upstream draft, release notes, full verification

**Files:**
- Modify: `.github/workflows/ci.yml`
- Create: `docs/upstream/lexical-undo-orphan.md`, `.changeset/phase-2-followups.md`
- Modify: `README.md` (Known limitations and image paste note)

- [ ] **Step 1: Bump CI actions** off the Node 20 runtime: look up the latest major of `actions/checkout`, `actions/setup-node`, `pnpm/action-setup` and `actions/upload-artifact` with `gh api repos/<owner>/<repo>/releases/latest --jq .tag_name`, and use those majors. Keep the Node test matrix `["20.19", "22"]` (the package still supports 20.19).

- [ ] **Step 2: Draft the upstream issue** in `docs/upstream/lexical-undo-orphan.md`: title, Lexical and Yjs versions (`0.54.0`, the locked `yjs`), a minimal repro using plain `createBinding` + `createUndoManager` (the unfiltered `setup(false)` case in `undo-filter.test.ts` and `undo-block.test.ts`), expected vs actual, and our `deleteFilter` workaround. Do not file it.

- [ ] **Step 3: Write the changeset**: `@agentspace/react` minor (uploadImage, token refresh, presence moved out of Toolbar — call this out as a behaviour change), `@agentspace/core` patch (safe image src, `importDOM`).

- [ ] **Step 4: Full verification:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm check:packaging`, then `pnpm --filter playground exec playwright test` twice, once with `CI=1`. Expected: all green; record unit totals per package and e2e counts.

- [ ] **Step 5: Commit**

```bash
git add .github/workflows/ci.yml docs/upstream .changeset README.md
git commit -m "chore: bump CI actions, draft the upstream Lexical issue, add changeset"
```

- [ ] **Step 6: Ask the user** before pushing `phase-2-followups` and opening the PR.
