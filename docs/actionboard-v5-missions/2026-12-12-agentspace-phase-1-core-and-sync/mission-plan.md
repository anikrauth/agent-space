# Mission Plan — Agentspace Phase 1: Core and Sync

Implementation detail per assignment lives in `docs/superpowers/plans/2026-12-12-phase-1-core-and-sync.md` (task numbers in brackets).

## Agent Assignments

| # | Agent | Task | Files Owned | Depends On | Acceptance |
|---|------|------|-------------|------------|------------|
| 1 | Red | Scaffold monorepo, CI, license, package skeletons [Task 1] | root config files, `.github/workflows/ci.yml`, `LICENSE`, `README.md`, `CONTRIBUTING.md`, `.changeset/config.json`, `packages/{core,server}/{package.json,tsconfig.json,tsup.config.ts}` | — | `pnpm install && pnpm build && pnpm test` exits 0; CI workflow file runs lint/typecheck/test/build on Node 20 and 22 |
| 2 | Red | Lexical node set, headless editor, block IDs [Tasks 2–3] | `packages/core/src/nodes/**`, `packages/core/src/editor.ts`, `packages/core/src/ids/**`, `packages/core/test/nodes/**`, `packages/core/test/ids/**`, `packages/core/test/helpers/**` | assignment:1 | Node and ID tests pass, including paste-before-original and the 200-run property test; built core has no React import |
| 3 | Blue | Yjs mapping via @lexical/yjs, headless editing, core export surface [Task 4] | `packages/core/src/yjs/**`, `packages/core/src/index.ts`, `packages/core/test/yjs/**` | assignment:2 | Block IDs survive a Yjs round trip; `readDoc`/`editDoc`/`getTitle` tests pass; `dist/index.d.ts` exports every name in plan Task 4 |
| 4 | Blue | Persistence adapters, doc registry, sync server [Task 5] | `packages/server/src/**`, `packages/server/test/persistence/**`, `packages/server/test/docs/**`, `packages/server/test/sync/{sync,auth,persistence}.test.ts`, `packages/server/test/helpers/**` | assignment:3 | Adapter contract passes for memory and SQLite; auth close codes 4400/4401/4403 observed; restart test reads acked edit |
| 5 | Yellow | Convergence gate and security review of auth/roles [Task 6] | `packages/core/test/convergence.property.test.ts`, `packages/server/test/sync/multi-client.test.ts` | assignment:2, assignment:3, assignment:4 | Three-peer property test and three-client server test pass; written review lists any trust-boundary issue in `src/sync/**` with severity |

## Skills Gap

| Capability | Status | Notes |
|-----------|--------|-------|
| file-scaffolding | covered | Red Agent |
| code-implementation | covered | Red Agent |
| data-pipeline (sync protocol, update queue) | covered | Blue Agent |
| database-schema (SQLite adapter) | covered | Blue Agent; additive tables only |
| test-authoring (incl. property tests) | covered | Yellow Agent; fast-check added as dev dependency |
| security-review (auth, roles, docId validation) | covered | Yellow Agent |
| web-research (Lexical headless collab / y-protocols APIs) | covered | Green Agent on demand if `createBinding` or sync functions differ in the pinned Lexical version |

## Risk Register

| # | Category | Risk | Severity | Mitigation |
|---|----------|------|----------|------------|
| 1 | technical | Lexical NodeState (block IDs) not synced by `@lexical/yjs` in the pinned version | H | First Task 4 test checks it; fallback is subclassed block nodes with `__blockId`, same public API |
| 2 | technical | Lexical is pre-1.0; headless `@lexical/yjs` APIs shift between versions | M | Pin one exact version for all Lexical packages; changes confined to `src/yjs/headless.ts`; three-peer property test in Task 6 |
| 3 | integration | Custom server drifts from `y-websocket` client wire format | M | Sync tests use the real `y-websocket` provider as client |
| 4 | integration | `better-sqlite3` native build fails in CI | L | Optional peer dependency on a subpath export; CI on ubuntu-latest prebuilt binaries |
| 5 | data-loss | Process crash between applying and persisting an update | H | Per-doc write queue, `flush()` before close; restart test in Task 5 |
| 6 | scope | Editor or agent work leaks into Phase 1 | M | Out-of-scope list in brief; reviewer rejects files outside owned paths |
