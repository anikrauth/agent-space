# Mission Plan — Agentspace Phase 2 Follow-ups

Detail per assignment lives in the plan `docs/superpowers/plans/2026-12-20-phase-2-followups.md` (task numbers in brackets). Each task gets a fresh implementer and a separate task review before the next starts. Execution began on 2026-12-20 after the user's go-ahead; statuses below reflect that.

Files owned: each file has exactly one owner. A few files are edited by more than one task in sequence; they are listed under their final owner: `undo-filter.ts` (Task 1 edits, Task 2 owns), `provider-factory.ts` (Task 3 edits, Task 4 owns), `packages/react/README.md` (Tasks 2 and 6 edit, Task 7 owns), `README.md` (Task 2 edits, Task 8 owns). Edits happen strictly in Depends On order, never in parallel.

## Agent Assignments

| # | Agent | Task | Files Owned | Depends On | Acceptance | Status |
|---|------|------|-------------|------------|------------|--------|
| 1 | Red | Undo filter hardening [Task 1] | `packages/react/test/provider/undo-filter-hardening.test.ts`, `packages/react/test/helpers/undo-scenarios.ts`, `packages/react/test/provider/undo-filter.test.ts` | — | Consumer undo filter still applies; deleted-embed and redo tests pass on both peers | complete |
| 2 | Red | Whole-block undo [Task 2] | `packages/react/src/provider/undo-filter.ts`, `packages/react/src/provider/undo-occupancy.ts`, `packages/react/test/provider/undo-block.test.ts`, `packages/react/test/helpers/block-scenarios.ts`, `apps/playground/e2e/undo.spec.ts` | assignment:1 | Undo of Ana's new block keeps Ben's text on both peers in 3 browsers; dead-step undo still falls through | active |
| 3 | Blue | Steady outage status, block menu close [Task 3] | `packages/react/src/store/editor-store.ts`, `packages/react/test/store/store.test.ts`, `packages/react/test/toolbar/editable.test.tsx`, `packages/react/test/provider/provider-factory.test.ts` | assignment:2 | Statuses during a 1.5 s outage are exactly [disconnected]; block menu stays closed after reconnect | planned |
| 4 | Blue | Token refresh, user change [Task 4] | `packages/react/src/provider/provider-factory.ts`, `packages/react/src/editor/use-provider-factory.ts`, `packages/react/src/editor/use-token.ts`, `packages/react/src/editor/root.tsx`, `packages/react/test/helpers/server.ts`, `packages/react/test/provider/token-refresh.test.ts`, `packages/react/test/editor/navigation.test.tsx`, `apps/playground/components/editor-shell.tsx`, `docs/spec.md` | assignment:3 | Expired token replaced without rejected; one 4401 retry only after a prior sync; user change reconnects as new user | planned |
| 5 | Red | Safe image src in core [Task 5] | `packages/core/src/nodes/image-src.ts`, `packages/core/src/nodes/image-node.ts`, `packages/core/src/nodes/index.ts`, `packages/core/src/index.ts`, `packages/core/test/nodes/image-dom.test.ts`, `packages/react/src/lib/validate-url.ts` | assignment:4 | javascript:, data:, blob: and relative src never reach the DOM; pasted <img> imports | planned |
| 6 | Blue | Image paste via uploadImage [Task 6] | `packages/react/src/editor/image-paste-plugin.tsx`, `packages/react/src/provider/config.ts`, `packages/react/src/provider/agentspace-provider.tsx`, `packages/react/src/editor/plugins.tsx`, `packages/react/src/index.ts`, `packages/react/test/editor/image-paste.test.tsx`, `apps/playground/app/api/upload/route.ts`, `apps/playground/app/uploads/[name]/route.ts`, `apps/playground/components/doc-view.tsx`, `apps/playground/e2e/paste.spec.ts` | assignment:5 | Pasted PNG appears for both users with an http src; failed or unsafe upload inserts nothing | planned |
| 7 | Red | Presence placement [Task 7] | `packages/react/src/toolbar/toolbar.tsx`, `packages/react/src/editor/doc-editor.tsx`, `packages/react/test/toolbar/toolbar.test.tsx`, `packages/react/test/editor/doc-editor.test.tsx`, `apps/playground/e2e/collab.spec.ts`, `packages/react/README.md` | assignment:6 | Exactly one Collaborators list on an editor page, with and without the toolbar | planned |
| 8 | Yellow | CI, upstream draft, changeset, verification [Task 8] | `.github/workflows/ci.yml`, `docs/upstream/lexical-undo-orphan.md`, `.changeset/phase-2-followups.md`, `README.md` | assignment:7 | lint, typecheck, unit, build, packaging and full e2e (default and CI=1) green; CI actions off Node 20 runtime | planned |

## Skills Gap

| Capability | Status | Notes |
|-----------|--------|-------|
| code-implementation (React, Lexical, Yjs internals) | covered | Red Agent; Yjs UndoManager source checked in node_modules |
| api-integration (y-websocket provider, Next.js route handlers) | covered | Blue Agent |
| test-authoring (Vitest, Playwright, 3 browsers) | covered | Yellow Agent; browsers installed |
| security-review (image src, upload route) | covered | Yellow Agent via task reviews; Review Focus items 4-5 |
| web-research (GitHub Actions latest majors) | covered | gh api releases, read-only |
| live-browser-action | use-existing-skill:webapp-testing | Optional manual playground check; Playwright covers the gate |

## Risk Register

| # | Category | Risk | Severity | Mitigation |
|---|----------|------|----------|------------|
| 1 | technical | Undo filter or stack guard makes peers diverge or changes ordinary undo | H | Convergence asserted by full-JSON compare; stack held only when the filter keeps an item; Step 7 fallback keeps the known limitation |
| 2 | technical | Token refresh loops on a permanently bad token | M | At most one retry per rejected token value; getToken call count bounded in tests |
| 3 | integration | Synthetic file paste unsupported in a browser engine | M | DataTransfer via page.evaluate; a browser lacking it is skipped with a stated reason |
| 4 | technical | XSS through image src or uploaded SVG | H | http/https only at import and render; upload route rejects SVG and >5 MiB |
| 5 | scope | Removing presence from Toolbar breaks headless hosts | M | Changeset and README call it out as a behaviour change |
| 6 | integration | Sequential tasks edit shared files (undo-filter.ts, provider-factory.ts, READMEs, server.ts helper) | L | One owner per file below; later tasks edit after hand-off via Depends On, never in parallel |
| 7 | data-loss | Local native-module swap (better-sqlite3) diverges from CI | L | node_modules only, backup kept; CI installs from lockfile |
