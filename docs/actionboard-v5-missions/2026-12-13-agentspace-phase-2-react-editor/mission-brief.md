# Mission Brief — Agentspace Phase 2: React Editor

**Objective:** Ship a collaborative React document editor that apps embed in React or Next.js, with a playground proving two browsers co-edit live.

Spec: `docs/spec.md` §9. Plan: `docs/superpowers/plans/2026-12-13-phase-2-react-editor.md`.

## Scope
1. Server-side seeding of new documents (`initialState`).
2. `@agentspace/react`: provider, connection status, per-editor Zustand store.
3. `<DocEditor/>` on Lexical with real-time sync, block IDs, read-only mode, themes and styles.
4. Toolbar, keyboard shortcuts, link popover, presence list.
5. Hooks and composable editor parts with a locked public API.
6. Next.js playground with a dev sync server and three test users.
7. Playwright end-to-end tests in Chromium, Firefox and WebKit, run in CI.

## Out of Scope
1. Suggestions, review panel and proposals (Phase 3).
2. `exportMarkdown` (Phase 3).
3. Image upload, resizing and selection UI.
4. Code syntax highlighting, comments, Vue/Svelte bindings.

## Success Criteria
1. Two browsers co-edit a doc with live cursors — checked by `e2e/collab.spec.ts` in all 3 browsers.
2. Two browsers opening a new doc at once see exactly one block — checked by `e2e/bootstrap.spec.ts`.
3. Undo reverts only the local user's edits — checked by `e2e/undo.spec.ts`.
4. Viewer, rejected-token and server-down states behave as specified — checked by `e2e/access.spec.ts`.
5. CI jobs `check (20.19)`, `check (22)` and `e2e` are green, and `@agentspace/react` exports exactly the Task 5 API — checked by the CI run and `test/hooks/api.test.tsx`.

## Constraints
1. Lexical 0.54.0 exactly; no ProseMirror; no HistoryPlugin; `shouldBootstrap` always false.
2. ESM only with a `"use client"` banner; React ≥18.3 peer.
3. User React standards: ≤150 lines per file, no comments, `cn()`/clsx, per-editor Zustand store with selectors, semantic HTML, data-driven toolbar.
4. Work happens on branch `phase-2-react-editor` in a separate worktree; merging to main needs the user's approval.
