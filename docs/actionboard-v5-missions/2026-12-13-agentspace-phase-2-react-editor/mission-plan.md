# Mission Plan — Agentspace Phase 2: React Editor

Detail per assignment lives in the plan (task numbers in brackets). Each task gets a fresh implementer and a separate task review before the next starts.

## Agent Assignments

| # | Agent | Task | Files Owned | Depends On | Acceptance |
|---|------|------|-------------|------------|------------|
| 1 | Blue | Server-side document seeding [Task 1] | `packages/server/src/types.ts`, `packages/server/src/docs`, `packages/server/test/docs/initial-state.test.ts` | — | 20 parallel acquires seed once; server dist has no lexical import |
| 2 | Red | React package, provider, status, store [Task 2] | `packages/react/package.json`, `packages/react/tsup.config.ts`, `packages/react/src/provider`, `packages/react/src/store`, `packages/react/src/lib`, `packages/react/test/provider`, `packages/react/test/store`, `packages/react/test/helpers/server.ts`, `scripts/check-packaging.mjs` | assignment:1 | Bad token yields rejected 4401 with no reconnect; dist starts with "use client" |
| 3 | Red | DocEditor with sync, block IDs, styles [Task 3] | `packages/react/src/editor`, `packages/react/src/styles.css`, `packages/core/src/nodes/image-node.ts`, `packages/react/test/editor`, `packages/react/test/helpers/render.tsx` | assignment:2 | Server edits appear in the DOM; switching docId shows no content from the old doc |
| 4 | Red | Toolbar, shortcuts, link popover, presence [Task 4] | `packages/react/src/toolbar`, `packages/react/src/presence`, `packages/react/test/toolbar`, `packages/react/test/presence` | assignment:3 | Toolbar is data-driven; javascript: links rejected; presence shows remote user |
| 5 | Red | Hooks, composable parts, public API [Task 5] | `packages/react/src/hooks`, `packages/react/src/index.ts`, `packages/react/test/hooks` | assignment:4 | Export list test passes; build, typecheck, lint, packaging all pass |
| 6 | Red | Next.js playground [Task 6] | `apps/playground/app`, `apps/playground/components`, `apps/playground/lib`, `apps/playground/server`, `apps/playground/package.json`, `docs/spec.md` | assignment:5 | `next build` succeeds; manual two-tab co-edit recorded |
| 7 | Yellow | Playwright suite and CI job [Task 7] | `apps/playground/e2e`, `apps/playground/playwright.config.ts`, `.github/workflows/ci.yml` | assignment:6 | All specs pass in 3 browsers, 3 runs; CI e2e job green |

## Skills Gap

| Capability | Status | Notes |
|-----------|--------|-------|
| code-implementation (React, Lexical) | covered | Red Agent |
| api-integration (y-websocket provider) | covered | Red/Blue Agent |
| test-authoring (Vitest, Playwright) | covered | Yellow Agent; browsers installed via Playwright |
| web-research (Lexical 0.54 React APIs) | covered | APIs checked from the published 0.54.0 package before planning |
| live-browser-action | use-existing-skill:webapp-testing | Optional manual check of the playground in Task 6 |

## Risk Register

| # | Category | Risk | Severity | Mitigation |
|---|----------|------|----------|------------|
| 1 | technical | Two clients bootstrap an empty doc and duplicate the first block | H | `shouldBootstrap=false` plus server `initialState`; bootstrap e2e test |
| 2 | technical | Lexical collab behaves differently in Firefox or WebKit | M | E2E runs in all 3 browsers; Lexical-only bugs become `fixme` with an upstream link |
| 3 | integration | Next.js SSR imports the DOM-only editor | M | `"use client"` banner plus `dynamic(..., { ssr: false })`; `next build` gate |
| 4 | scope | Phase 3 features (suggestions, markdown export) leak in | M | Out-of-scope list; task reviews check for extras |
| 5 | technical | E2E tests are flaky on timing | M | 3 local runs; 1 CI retry with traces |
| 6 | data-loss | Switching docs writes old content into the new doc | H | Root keyed by docId; unit and e2e navigation tests |
