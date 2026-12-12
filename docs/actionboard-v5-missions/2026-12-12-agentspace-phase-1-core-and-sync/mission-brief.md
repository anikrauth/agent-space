# Mission Brief — Agentspace Phase 1: Core and Sync

**Objective:** Ship the framework-free document core and a self-hostable real-time sync server that the Agentspace editor and agent layer will build on.

Spec: `docs/spec.md`. Implementation plan: `docs/superpowers/plans/2026-12-12-phase-1-core-and-sync.md`.

## Scope
1. pnpm + Turborepo monorepo with CI (Node 20/22), MIT license, contributing guide, changesets.
2. `@agentspace/core` Lexical node set: all v1 block nodes and text formats (spec §6.1), headless editor.
3. Unique block IDs (Lexical NodeState) maintained across insert, split, merge, paste and delete.
4. Yjs mapping via `@lexical/yjs` plus headless `readDoc` / `editDoc` / title metadata.
5. `@agentspace/server`: WebSocket sync (y-protocols), auth hook with viewer/editor/agent roles, doc registry.
6. Persistence adapters: memory and SQLite.

## Out of Scope
1. Editor UI and React package (Phase 2).
2. Suggestions, proposals and agent API/MCP (Phase 3).
3. Import/export converters, comments, Postgres adapter (Phase 4).
4. Publishing to npm.

## Success Criteria
1. Two Node clients connected to the server edit one doc and converge — checked by `packages/server/test/sync/sync.test.ts`.
2. Block IDs stay valid and unique across random split/merge/paste/delete sequences — checked by the fast-check suites in `packages/core/test`.
3. Three peers with concurrent edits converge with unique IDs — checked by `convergence.property.test.ts` and `multi-client.test.ts`.
4. Acked edits survive a server restart without compaction — checked by `test/sync/persistence.test.ts`.
5. CI is green on Node 20 and 22, and `pnpm build` emits ESM + CJS + d.ts for both packages.

## Constraints
1. Lexical and Yjs are the only reused engines; ProseMirror is not used; everything else is built in-house.
2. TypeScript strict; no source file over 150 lines; no code comments beyond a file header.
3. Agents never get a raw WebSocket — role `agent` is rejected with close code 4403.
4. Assumes Node ≥20 and pnpm 9 on the developer machine.
