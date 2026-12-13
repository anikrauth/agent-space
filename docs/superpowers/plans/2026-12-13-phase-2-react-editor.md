# Agentspace Phase 2 — React Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@agentspace/react`: a collaborative `<DocEditor/>` (all v1 blocks and text formats, toolbar, shortcuts, paste, collaborative undo, live cursors, themes, composable parts). Also ship a Next.js playground where two browsers co-edit, proven by Playwright in Chromium, Firefox and WebKit.

**Architecture:** `@agentspace/react` wraps `@lexical/react`'s `LexicalComposer` with core's `DOC_NODES`, `RichTextPlugin` and `CollaborationPlugin` (v1 binding, root `"root"`, same as core's headless editing). A `y-websocket` provider connects to `@agentspace/server`. Per-editor UI state (connection status, presence, toolbar state, link popover) lives in a Zustand store created per `DocEditor` and shared through React context. Documents are seeded on the server, never by a browser, so two clients opening an empty doc can't both insert a first paragraph.

**Tech Stack:**
- Editor: React ≥18 / 19, `@lexical/react`, `@lexical/markdown` (markdown shortcuts only), `@lexical/utils`, all at exactly `0.54.0`
- State, styling, icons: `zustand@^5`, `clsx@^2`, `lucide-react`
- Sync: `y-websocket@^3`
- Tests: Vitest + `@testing-library/react` + happy-dom; Playwright `^1.66`
- Playground: Next.js 16 (App Router)

**Spec:** `docs/spec.md` (§4, §5, §6.3, §9, §9.1, §12 Phase 2). Phase 1 plan for existing interfaces: `docs/superpowers/plans/2026-12-12-phase-1-core-and-sync.md`.

## Global Constraints

- License MIT. New package `@agentspace/react`; new app `apps/playground` (private, not published).
- ESM only, `"type": "module"`, `engines.node >=20.19`. Every `dist` entry of `@agentspace/react` starts with `"use client";` (tsup `banner`).
- Peer dependencies of `@agentspace/react`:
  - `react` and `react-dom` `>=18.3`
  - `lexical` and every `@lexical/*` at exactly `0.54.0`
  - `yjs ^13.6.0`
  - `@agentspace/core` (workspace)

  Runtime dependencies: `zustand`, `clsx`, `lucide-react`, `y-websocket`.
- No ProseMirror. No `HistoryPlugin`: undo and redo come from `CollaborationPlugin`'s Yjs undo manager.
- `CollaborationPlugin` always gets `shouldBootstrap={false}`. Empty docs are seeded server-side (Task 1).
- Code rules:
  - No source file over 150 lines.
  - No code comments, except one optional note at the top of a file.
  - TypeScript strict.
  - `className` is built with `cn()` (a thin `clsx` wrapper in `src/lib/cn.ts`; no tailwind-merge, because the library ships no Tailwind). Never concatenate class strings.
- Zustand rules:
  - Popover and menu open state and payloads (the link popover and the block-type menu) live in the per-editor Zustand store. Never prop-drill open and close handlers.
  - Read the store with selectors only; never destructure the whole store.
  - The store is created per `DocEditor` with `createStore`, never a module-level global, so two editors on one page stay independent.
- Hooks: few `useState` or `useEffect` calls. Derive during render. `useMemo` and `useCallback` only with a stated reason (a stable reference that a Lexical plugin prop or a memoized child needs).
- Markup:
  - Use semantic elements: `section` for the editor root, `role="toolbar"` on the toolbar, `button` with `aria-pressed` for toggles, and `ul`/`li` for presence.
  - Repeated toolbar and shortcut UI is driven from data arrays (`BLOCK_OPTIONS`, `FORMAT_BUTTONS`, `SHORTCUTS`).
- Imports: in `packages/*`, use relative paths inside a package and package names across packages. In `apps/playground`, use the `@/` alias.
- Styling: one stylesheet, `@agentspace/react/styles.css`, using CSS variables prefixed `--as-` (`--as-bg`, `--as-fg`, `--as-muted`, `--as-border`, `--as-accent`, `--as-radius`, `--as-font`). Light is the default. Dark applies under `[data-as-theme="dark"]`, and under `prefers-color-scheme: dark` when `data-as-theme` is absent. Lexical theme class names are prefixed `as-`.
- Connection status values: `"connecting" | "connected" | "disconnected" | "rejected"`. A 4400, 4401 or 4403 close is `rejected`: it carries the server close code and does not reconnect. A 4408 close (auth timeout) is `disconnected` and retries.
- Out of scope:
  - suggestions, review panel and proposals (Phase 3)
  - `exportMarkdown` (moves to Phase 3, where the agent Markdown dialect is defined)
  - image upload, resize and selection UI
  - code syntax highlighting
  - comments
  - Vue/Svelte bindings

### Spec amendments in this phase (Task 6 updates `docs/spec.md` §9)

1. Hooks read the nearest `<DocEditor.Root>` context, so they take no `docId` argument: `useDocument()`, `usePresence()`, `useEditorHandle()`.
2. `useProposals` and `useProposalEvents` move to Phase 3.
3. `exportMarkdown` moves to Phase 3.
4. `DocEditor` has no `reviewPanel` prop until Phase 3.
5. `ServerOptions.initialState` is added (Task 1).

## Review Focus

1. **Two browsers open a brand-new doc at the same moment.** Exactly one empty paragraph and no duplicate leading block. Test in Task 7.
2. **Bad token, or the server is down.** The editor shows `rejected` (with its code) or `disconnected`, stays usable as read-only text, never spins forever and never throws. Tests in Tasks 2 and 7.
3. **Undo after a collaborator's edits.** Undo reverts only the local user's own changes. Test in Task 7.
4. **Copy-paste of blocks inside the same doc.** Every pasted block gets a fresh ID; the original keeps its ID. Test in Task 7.
5. **Navigating from doc A to doc B in the same app.** B shows only B's content, A's websocket closes, and no A content leaks into B. Tests in Tasks 3 and 7.

---

## File structure

```
packages/server/src/{types.ts, docs/registry.ts}          (Task 1: initialState)
packages/core/src/nodes/image-node.ts                     (Task 3: createDOM/updateDOM attrs)
packages/react/
├── package.json  tsconfig.json  tsup.config.ts  vitest.config.ts
├── src/index.ts
├── src/lib/cn.ts
├── src/provider/{agentspace-provider.tsx, context.ts, provider-factory.ts, status.ts}
├── src/store/{create-editor-store.ts, editor-store-context.ts}
├── src/editor/{doc-editor.tsx, root.tsx, content.tsx, theme.ts, plugins.tsx,
│               block-ids-plugin.tsx, editor-state-plugin.tsx, handle.ts}
├── src/toolbar/{toolbar.tsx, toolbar-button.tsx, block-menu.tsx, link-popover.tsx,
│                options.ts, commands.ts, toolbar-state-plugin.tsx, shortcuts-plugin.tsx}
├── src/presence/{presence-list.tsx, use-presence.ts}
├── src/hooks/{use-document.ts, use-editor-handle.ts}
├── src/styles.css
└── test/{provider, store, editor, toolbar, hooks}/*.test.tsx, test/helpers/{server.ts, render.tsx}
apps/playground/
├── package.json  next.config.ts  tsconfig.json  playwright.config.ts
├── app/{layout.tsx, page.tsx, globals.css, doc/[id]/page.tsx}
├── components/{editor-shell.tsx, user-picker.tsx, status-badge.tsx}
├── lib/{users.ts, server-url.ts}
├── server/dev-server.ts
└── e2e/{collab, formatting, paste, undo, access, navigation, bootstrap}.spec.ts
```

---

### Task 1: Server-side document seeding

**Files:**
- Modify: `packages/server/src/types.ts`, `packages/server/src/docs/registry.ts` (or `doc-store.ts`, wherever `load` resolves)
- Test: `packages/server/test/docs/initial-state.test.ts`

**Interfaces:**
- Produces: `ServerOptions.initialState?: (docId: string) => Promise<Uint8Array | null>`.
  - It is called only when `adapter.load(docId)` returns `null`, once per doc load, while the shared load promise is held, so concurrent acquires never seed twice.
  - The returned update is applied to the new `Y.Doc` and immediately `compact`ed, so the seed is persisted exactly once.
  - The server still never imports `lexical`. Callers build the seed with `@agentspace/core`'s `createYDoc` + `Y.encodeStateAsUpdate`.

- [ ] **Step 1: Write failing tests.**
  - `seeds an unknown doc once`: 20 parallel `acquire("new")` calls give one `initialState` call, and the adapter receives exactly one `compact` holding the seed.
  - `does not seed an existing doc`: a doc already in the adapter never calls `initialState`.
  - `null seed leaves doc empty`: `initialState` returning `null` gives an empty doc and no compact.
  - `seed rejects`: `acquire` rejects, the registry entry is removed, and the next `acquire` retries.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `corepack pnpm --filter @agentspace/server test && corepack pnpm check:packaging`. Expected: all pass; server dist still has no `lexical` import.
- [ ] **Step 5: Commit** `feat(server): initialState hook for server-side doc seeding`.

---

### Task 2: React package scaffold, provider and editor store

**Files:**
- Create: `packages/react/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`, `src/index.ts`, `src/lib/cn.ts`, `src/provider/*`, `src/store/*`
- Modify: root `vitest.workspace.ts`; `scripts/check-packaging.mjs` (add a check that `packages/react/dist/index.js` exists, starts with `"use client";`, and has no bundled `lexical`, `react` or `yjs` code, only imports)
- Test: `packages/react/test/provider/{provider-factory,status}.test.ts`, `test/store/store.test.ts`, `test/helpers/server.ts`

**Interfaces:**
- Consumes: `createServer`, `memoryAdapter` (server); `createYDoc` (core).
- Produces:
  - `AgentspaceProvider` props: `{ serverUrl: string; getToken: () => Promise<string>; children: ReactNode }`. `serverUrl` is a `ws(s)://host[:port]` base without a path.
  - `useAgentspaceConfig(): { serverUrl: string; getToken: () => Promise<string> }`. Throws outside the provider.
  - `createProviderFactory({ serverUrl, token, onStatus }): (id: string, docMap: Map<string, Y.Doc>) => Provider`.
    - Builds a new `Y.Doc` and sets `docMap.set(id, doc)`.
    - Returns `new WebsocketProvider(serverUrl + "/sync", id, doc, { connect: false, params: { token }, disableBc: true })`.
    - Maps provider `status` events and websocket close codes to `onStatus`.
  - `type ConnectionStatus = { state: "connecting" | "connected" | "disconnected" | "rejected"; code?: number }`
  - `statusFromClose(code: number): ConnectionStatus`: codes 4400–4499 give `rejected` with the code; anything else gives `disconnected`.
  - `type PresenceUser = { clientId: number; name: string; color: string; isLocal: boolean }`
  - `type EditorStore`, with state and actions:
    - `status: ConnectionStatus`
    - `presence: PresenceUser[]`
    - `title: string`
    - `toolbar: ToolbarState`, where `ToolbarState = { block: BlockKind; formats: TextFormatKey[]; isLink: boolean; canUndo: boolean; canRedo: boolean }`
    - `linkPopover: { open: boolean; url: string }`
    - `blockMenuOpen: boolean`
    - setters for each, plus `openLinkPopover(url)` and `closeLinkPopover()`
  - `createEditorStore(): StoreApi<EditorStore>`
  - `EditorStoreContext`, `useEditorStore<T>(selector: (s: EditorStore) => T): T`. Throws outside a Root.
  - `BlockKind = "paragraph" | "h1" | "h2" | "h3" | "quote" | "code" | "bullet" | "number" | "check"`. `TextFormatKey = "bold" | "italic" | "underline" | "strikethrough" | "code" | "highlight"`.

- [ ] **Step 1: Scaffold.**
  - The package mirrors core's tsup setup (ESM + d.ts, `banner: { js: '"use client";' }`, `external` covering every peer) and `vitest.config.ts` with `environment: "happy-dom"`.
  - Peer and dev dependencies are as in Global Constraints.
  - `test/helpers/server.ts` exports `startTestServer({ seed?: SerializedEditorState }): Promise<{ url: string; close(): Promise<void>; server: AgentspaceServer }>`. It uses the memory adapter, `initialState` via `createYDoc`, and `authenticate` mapping `ed1`/`ed2` to editor, `view` to viewer and anything else to `null`.
- [ ] **Step 2: Write failing tests.**
  - `statusFromClose maps 4401 to rejected`, `maps 1006 to disconnected`.
  - `provider factory registers doc and passes token`: the docMap holds the id, and the provider URL contains `/sync` and `token=ed1`.
  - `provider factory reports connected then rejected`: against the test server, token `ed1` leads to `connected`; token `bad` leads to `{ state: "rejected", code: 4401 }` with no reconnect within 500 ms.
  - `stores are independent`: two `createEditorStore()` instances. `openLinkPopover("x")` on one leaves the other closed.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** `corepack pnpm --filter @agentspace/react test && corepack pnpm build && corepack pnpm check:packaging`. Expected: pass, and `packages/react/dist/index.js` starts with `"use client";`.
- [ ] **Step 6: Commit** `feat(react): provider, connection status and per-editor store`.

---

### Task 3: `DocEditor` with collaboration, block IDs and rendering

**Files:**
- Create: `packages/react/src/editor/*`, `src/styles.css`
- Modify: `packages/core/src/nodes/image-node.ts` (core): `createDOM` sets `src`, `alt` and `width`; `updateDOM` patches changed attrs and returns `false`
- Test: `packages/core/test/nodes/image-dom.test.ts` (happy-dom), `packages/react/test/editor/{doc-editor,navigation}.test.tsx`, `test/helpers/render.tsx`

**Interfaces:**
- Consumes: Task 2 exports; `DOC_NODES`, `registerBlockIds`, `editDoc`, `readDoc` (core).
- Produces:
  - `DocEditor` props: `{ docId: string; user: { id: string; name: string; color: string }; toolbar?: "default" | "none"; readOnly?: boolean; className?: string; onReady?: (handle: EditorHandle) => void }`. Equivalent to `<DocEditor.Root …><DocEditor.Toolbar/><DocEditor.Content/></DocEditor.Root>`.
  - `DocEditor.Root` takes the same props minus `toolbar`, plus `children`. It:
    - creates the store;
    - renders `LexicalComposer` with `initialConfig = { namespace: "agentspace", nodes: [...DOC_NODES], theme, editorState: null, editable: !readOnly, onError }`;
    - renders `<section className={cn("as-editor", className)} data-as-theme?>`.
    - It is keyed by `docId`, so switching docs remounts the composer (required by `CollaborationPlugin`; see Review Focus 5).
  - `DocEditor.Content`: `ContentEditable` (`className="as-content"`, `aria-label="Document"`), plus the cursors container.
  - `EditorPlugins`, mounted inside Root:
    - `RichTextPlugin`, `ListPlugin`, `CheckListPlugin`, `LinkPlugin` (`validateUrl` allows http, https and mailto only), `ClickableLinkPlugin`, `TablePlugin`, `TabIndentationPlugin`, `MarkdownShortcutPlugin` (Lexical `TRANSFORMERS`)
    - `CollaborationPlugin` with `id={docId}`, `providerFactory`, `shouldBootstrap={false}`, `username`, `cursorColor`, `cursorsContainerRef`
    - `BlockIdsPlugin`, which calls `registerBlockIds(editor)` and returns its cleanup
    - `EditorStatePlugin`, which syncs `editor.isEditable` with `readOnly` and with `status.state !== "connected"`. While not connected, the editor stays readable but not editable.
  - `EditorHandle = { focus(): void; scrollToBlock(id: string): boolean; getBlockIds(): string[] }`, built in `handle.ts` with `createEditorHandle(editor)`.
  - `theme.ts`: a Lexical `EditorThemeClasses` object mapping every node and text format to `as-*` classes.
  - `styles.css`: the variables and themes from Global Constraints; styles for every theme class, cursors and selection.

The token comes from `getToken()` before `CollaborationPlugin` mounts. While it is pending, Root renders the content read-only with status `connecting`. If `getToken` rejects, status becomes `{ state: "rejected", code: 4401 }`.

- [ ] **Step 1: Write failing tests.** Use `test/helpers/render.tsx`, which renders `<AgentspaceProvider><DocEditor/></AgentspaceProvider>` against `startTestServer`.
  - `image node renders src/alt/width` (core, happy-dom): `createDOM` returns an `img` with all three attributes. `updateDOM` with a new `src` updates it and returns `false`.
  - `shows seeded content`: seed "Hello" leads to the `ContentEditable` text containing "Hello" within 2 s, and status becomes `connected`.
  - `server edit appears`: an `editDoc` on a separate client `Y.Doc` connected to the same doc appends "From agent", and the DOM shows it within 2 s.
  - `local typing reaches server`: `editor.update` inserts text; a second `connect`ed client's `readDoc` contains it.
  - `blocks get ids`: after inserting 3 paragraphs, `handle.getBlockIds()` has 4 valid, unique IDs.
  - `readOnly is not editable`: `readOnly` makes `contenteditable="false"`.
  - `rejected token`: token `bad` gives status `rejected` with code 4401, and the content is not editable.
  - `switching docId remounts cleanly` (Review Focus 5): render doc A ("A text"), rerender with doc B ("B text"). The DOM shows "B text" and not "A text", A's provider socket is closed, and the server's doc A got no update containing "B text".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the core image fix, then the editor files and `styles.css`.
- [ ] **Step 4:** Run the react and core tests. Expected: pass.
- [ ] **Step 5: Commit** `feat(react): collaborative DocEditor with block ids`.

---

### Task 4: Toolbar, shortcuts, link popover, presence

**Files:**
- Create: `packages/react/src/toolbar/*`, `src/presence/*`
- Test: `packages/react/test/toolbar/{toolbar,shortcuts,link-popover}.test.tsx`, `test/presence/presence.test.tsx`

**Interfaces:**
- Consumes: `useEditorStore` and its actions (Task 2); Root and plugins (Task 3).
- Produces:
  - `BLOCK_OPTIONS: ReadonlyArray<{ kind: BlockKind; label: string; icon: LucideIcon }>`, in the order paragraph, h1, h2, h3, bullet, number, check, quote, code.
  - `FORMAT_BUTTONS: ReadonlyArray<{ format: TextFormatKey; label: string; icon: LucideIcon; shortcut: string }>`.
  - `INSERT_ACTIONS: ReadonlyArray<{ id: "link" | "image" | "hr" | "table"; label: string; icon: LucideIcon }>`.
  - `SHORTCUTS: ReadonlyArray<{ keys: string; run: (editor: LexicalEditor) => void }>` where `keys` is `"mod+k"`, `"mod+alt+1"`, `"mod+alt+2"`, `"mod+alt+3"`, `"mod+alt+0"`, `"mod+shift+7"`, `"mod+shift+8"` or `"mod+shift+9"`:
    - `mod+k` opens the link popover
    - `mod+alt+1`…`3` set headings 1–3
    - `mod+alt+0` sets a paragraph
    - `mod+shift+7`, `8` and `9` toggle numbered, bullet and check lists

    Bold, italic, underline, undo and redo come from Lexical's defaults. `mod` is Meta on macOS and Ctrl elsewhere.
  - `commands.ts`: `$setBlock(kind: BlockKind): void`, `toggleFormat(editor, format)`, `insertImage(editor, { src, alt })`, `insertHorizontalRule(editor)`, `insertTable(editor, { rows: 3, columns: 3 })`, `applyLink(editor, url | null)`.
  - `ToolbarStatePlugin`: on every selection or update it computes the `ToolbarState` and writes it to the store only when it changed. `canUndo` and `canRedo` come from `CAN_UNDO_COMMAND` and `CAN_REDO_COMMAND`.
  - `Toolbar`: `<div role="toolbar" aria-label="Formatting">`, containing:
    - the block menu (a button plus a `ul` listbox; its open state is in the store);
    - format toggles (`aria-pressed`);
    - insert actions (image asks for a URL through the link-popover pattern, with the popover kind in the store payload);
    - undo and redo (disabled when unavailable);
    - `PresenceList`.

    Hidden when `toolbar="none"` or `readOnly`.
  - `LinkPopover`: store-driven. Enter applies the URL, Escape closes, and an empty URL removes the link.
  - `PresenceList`: a `ul` of remote users from awareness (name initial with the user's color), with `title` set to the name. `usePresence(): PresenceUser[]` reads the store, which is fed from `provider.awareness` `change` events.

- [ ] **Step 1: Write failing tests.**
  - `toolbar buttons are data-driven`: the toolbar renders exactly `FORMAT_BUTTONS.length` format toggles with matching `aria-label`s.
  - `bold toggle`: select a word and click Bold. The DOM has `strong` (or `as-text-bold`), and after the selection update the button has `aria-pressed="true"`.
  - `block menu sets h2 and list`: choosing "Heading 2" makes the block an `h2`. Choosing "Numbered list" makes it an `ol > li`.
  - `insert actions`: HR gives an `hr` in the DOM. Image with URL `https://x.test/a.png` gives an `img[src="https://x.test/a.png"]`. Table gives a 3×3 `table`.
  - `link popover via mod+k`: select text and press `mod+k`. The popover opens (store `linkPopover.open === true`); type a URL and press Enter, and `a[href]` exists. `javascript:alert(1)` is rejected and no link is created.
  - `heading shortcut`: `mod+alt+2` makes the block an `h2`.
  - `undo button disabled initially, enabled after typing`.
  - `presence shows remote user`: a second client connects with awareness `{ name: "Ben", color: "#f00" }`, and the list shows one item titled "Ben" within 2 s. When that client disconnects, the list is empty.
  - `toolbar hidden when readOnly`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: pass. Check every `src` file is at most 150 lines.
- [ ] **Step 5: Commit** `feat(react): toolbar, shortcuts, link popover and presence`.

---

### Task 5: Hooks, composable parts and public API

**Files:**
- Create: `packages/react/src/hooks/*`
- Modify: `packages/react/src/index.ts`
- Test: `packages/react/test/hooks/{use-document,use-editor-handle,api}.test.tsx`

**Interfaces:**
- Produces, exported from `@agentspace/react`:
  - `AgentspaceProvider`, `DocEditor` (with static `Root`, `Content`, `Toolbar`), `PresenceList`, `LinkPopover`
  - `useDocument(): { status: ConnectionStatus; title: string; ydoc: Y.Doc | null }`. `title` is read from the doc's `meta` map and stays live.
  - `usePresence()`, `useEditorHandle(): EditorHandle | null`
  - Types: `ConnectionStatus`, `PresenceUser`, `EditorHandle`, `DocEditorProps`, `BlockKind`, `TextFormatKey`
  - `onReady` fires once per mounted doc with the handle after the first `connected` status.

- [ ] **Step 1: Write failing tests.**
  - `useDocument reflects status and title`: a child of Root sees `connecting`, then `connected`. After the server-side client calls `setTitle(doc, "Q3")`, `title === "Q3"` within 2 s.
  - `useEditorHandle scrollToBlock`: it returns `true` for an existing block ID and `false` for `b_00000000`.
  - `onReady fires once`.
  - `custom layout`: `<DocEditor.Root><DocEditor.Content/></DocEditor.Root>` renders no toolbar and still edits.
  - `hooks outside Root throw` with a message naming `DocEditor.Root`.
  - `public API`: `Object.keys(await import("../../src/index"))` equals the exact sorted list above.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `corepack pnpm test && corepack pnpm build && corepack pnpm typecheck && corepack pnpm lint && corepack pnpm check:packaging`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(react): hooks and composable DocEditor parts`.

---

### Task 6: Next.js playground

**Files:**
- Create: everything under `apps/playground/` except `e2e/`
- Modify: root `package.json` (script `dev`: `turbo run dev --filter=playground...`), `pnpm-workspace.yaml` (add `apps/*`), `docs/spec.md` §9 (the spec amendments listed above), `README.md` (a "Run the playground" section)

**Interfaces:**
- Consumes: `@agentspace/react` (Task 5), `createServer`, `sqliteAdapter` (server), `createYDoc` (core).
- Produces:
  - `server/dev-server.ts`, run with `tsx`:
    - `createServer` on port `4100` (env `AGENTSPACE_PORT`), with sqlite at `apps/playground/.data/dev.sqlite`
    - `initialState` seeds a title "Untitled" and one empty paragraph
    - `authenticate` maps tokens from `lib/users.ts` (`ana` and `ben` are editors, `viv` is a viewer); anything else returns `null`
  - `lib/users.ts`: `USERS = [{ id: "ana", name: "Ana", color: "#2563eb", role: "editor" }, { id: "ben", name: "Ben", color: "#db2777", role: "editor" }, { id: "viv", name: "Viv", color: "#16a34a", role: "viewer" }]`.
  - `app/page.tsx`: a `main` with a list of links to `/doc/welcome` and `/doc/<random id>` ("New doc").
  - `app/doc/[id]/page.tsx` (server component) renders `components/editor-shell.tsx`.
    - `editor-shell.tsx` (`"use client"`) loads `DocEditor` via `next/dynamic` with `{ ssr: false }`.
    - The user comes from `?user=` (default `ana`).
    - `getToken` returns the user id.
    - `UserPicker` switches users by link.
    - `StatusBadge` shows `useDocument().status` inside `DocEditor.Root`.
  - In development and test only, `editor-shell` assigns `window.__agentspace = { getBlockIds, getText }` from the `EditorHandle` (for Playwright). Production omits it, guarded by `process.env.NODE_ENV !== "production"` or `NEXT_PUBLIC_AGENTSPACE_TEST === "1"`.
  - Scripts:
    - `dev` runs `dev-server` and `next dev` together (`concurrently`)
    - `build` runs `next build`
    - `start:test` runs `dev-server` with a temp sqlite file and `next start` with `NEXT_PUBLIC_AGENTSPACE_TEST=1`

- [ ] **Step 1:** Implement the app. Use the newest Next.js 16.x and the React version Next requires. The playground styles are plain CSS (`globals.css`) and the editor's own `styles.css`.
- [ ] **Step 2:** Run `corepack pnpm --filter playground build`. Expected: exit 0, with no "window is not defined" or SSR error.
- [ ] **Step 3:** Run `corepack pnpm dev`, then open `http://localhost:3000/doc/welcome?user=ana` and `?user=ben` in two tabs. Typing in one appears in the other with a named cursor. Record this manual check in the commit body.
- [ ] **Step 4:** Update spec §9 with the amendments, and the README.
- [ ] **Step 5: Commit** `feat(playground): next.js playground with dev sync server`.

---

### Task 7: Playwright end-to-end suite (Phase 2 gate)

**Files:**
- Create: `apps/playground/playwright.config.ts`, `apps/playground/e2e/*.spec.ts`
- Modify: `.github/workflows/ci.yml` (new job `e2e`: Node 22, `pnpm build`, `npx playwright install --with-deps chromium firefox webkit`, `pnpm --filter playground exec playwright test`, upload the report artifact on failure)

**Interfaces:**
- Consumes: the playground (Task 6), `window.__agentspace`.
- Config: projects `chromium`, `firefox` and `webkit`. `webServer` runs `start:test` on ports 3100 and 4100. `retries: 0` locally and `1` in CI. `trace: "on-first-retry"`.

Each spec uses a fresh doc ID (`e2e-<test>-<random>`) and two browser contexts where needed.

- [ ] **Step 1: Write specs.**
  - `collab.spec.ts`: Ana types "Hello from Ana". Ben's page shows it within 3 s. Ben's page shows a cursor label "Ana". Ben's presence list includes Ana.
  - `bootstrap.spec.ts` (Review Focus 1): two contexts open a brand-new doc ID at the same moment (`Promise.all`). After both are connected, each has exactly one block (`getBlockIds().length === 1`) and the IDs are equal.
  - `formatting.spec.ts`:
    - Toolbar and shortcuts produce `strong`, `em`, `u`, `s`, `code`, `mark` (or their `as-` classes), plus `h1`, `h2`, `h3`, `ul`, `ol`, a check list, `blockquote`, a code block, `hr`, `img[src]`, a 3×3 `table` and `a[href]`.
    - The other user sees each result.
    - Markdown shortcuts: `# ` gives h1 and `- ` gives a bullet list.
  - `paste.spec.ts`:
    - Paste HTML `<h2>T</h2><ul><li>a</li><li>b</li></ul>`; the result is an h2 plus a 2-item list.
    - Review Focus 4: select two paragraphs, copy, paste at the end. `getBlockIds()` has no duplicates, and the original IDs are unchanged.
  - `undo.spec.ts` (Review Focus 3): Ana types "A1", Ben types "B1", Ana presses undo. Ana's and Ben's docs contain "B1" and not "A1".
  - `access.spec.ts` (Review Focus 2):
    - Viv (viewer) cannot type: content is unchanged after keyboard input, the toolbar is hidden, and Ana's edits still appear live.
    - `?user=nobody` shows the status badge `rejected (4401)` with content not editable.
    - Stopping the sync server mid-session shows `disconnected` with no uncaught page errors (collected with `page.on("pageerror")`). Restarting it brings back `connected`. The test controls the dev server through a test-only fixture that starts its own server on a separate port.
  - `navigation.spec.ts` (Review Focus 5): open doc A ("alpha"), then client-side navigate to doc B ("beta"). B shows "beta" and not "alpha". Re-opening A shows "alpha" only.
  - Persistence: after reload, the content is still there (in `collab.spec.ts`).
- [ ] **Step 2:** Run `corepack pnpm --filter playground exec playwright test`. Expected: every spec passes in all 3 browsers. If a browser-specific bug is found in our code, fix it in `packages/react`. If it's a Lexical bug, mark that single test `test.fixme` for that browser with a link to the upstream issue, and report it.
- [ ] **Step 3:** Run the full suite twice more to check for flakiness, and report the counts.
- [ ] **Step 4:** Push the branch (on the user's go-ahead), and confirm the CI jobs `check (20.19)`, `check (22)` and `e2e` are green.
- [ ] **Step 5: Commit** `test(e2e): phase 2 playwright gate`.

**Phase 2 is done when:** Task 7 passes in CI on all three browsers, and `@agentspace/react` builds with the public API from Task 5.
