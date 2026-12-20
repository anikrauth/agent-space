# Mission Brief — Agentspace Phase 2 Follow-ups

**Objective:** Close every item the Phase 2 mission report deferred, so Phase 3 starts from a clean editor.

Spec: `docs/spec.md` §9, §12. Plan: `docs/superpowers/plans/2026-12-20-phase-2-followups.md`. Source: the Deferred list in `../2026-12-13-agentspace-phase-2-react-editor/mission-report.md`.

## Scope
1. Undo filter hardening: compose with a consumer's `deleteFilter`, skip deleted embeds, duck-type the undo manager, redo test.
2. Whole-block undo keeps a collaborator's text typed into the block.
3. Steady `disconnected` status during outages; block menu closes when the editor is not editable.
4. Token refresh on reconnect; `DocEditor.Root` reconnects when `user` changes without a `key`.
5. Image `src` restricted to `http:`/`https:` in the core image node, with `importDOM` for pasted `<img>`.
6. Image paste through an optional `uploadImage` hook, with a dev-only playground upload route.
7. Presence rendered by `<DocEditor>`, not by `DocEditor.Toolbar` (no duplicate list).
8. CI actions off the Node 20 runtime, upstream Lexical issue drafted, changeset, full verification.

## Out of Scope
1. Filing the upstream Lexical issue (drafted only; the user files it).
2. Image resize, selection UI, drag-and-drop upload and production image storage.
3. Suggestions, proposals, agent API and anything else in Phase 3.
4. Server package changes and the npm publish.
5. Merging to `main` (needs the user's approval).

## Success Criteria
1. Undo of Ana's new block keeps Ben's text on both peers and the peers converge — checked by `test/provider/undo-block.test.ts` and `e2e/undo.spec.ts` in 3 browsers.
2. A consumer's own undo filter keeps working and redo after a filtered undo converges — checked by `test/provider/undo-filter-hardening.test.ts`.
3. During a server outage the status stays `disconnected` with no `connecting` flicker — checked by `test/provider/provider-factory.test.ts`.
4. An expired token is replaced on reconnect without a `rejected` state, and a user change reconnects as the new user — checked by `test/provider/token-refresh.test.ts` and `test/editor/navigation.test.tsx`.
5. No unsafe image `src` reaches the DOM and pasted image files upload and insert — checked by `core test/nodes/image-dom.test.ts`, `test/editor/image-paste.test.tsx` and `e2e/paste.spec.ts`.
6. An editor page shows exactly one collaborator list — checked by `test/editor/doc-editor.test.tsx` and `e2e/collab.spec.ts`.
7. lint, typecheck, unit tests, build, packaging and the full e2e suite (default and `CI=1`) pass — checked by the Task 8 verification run and CI on the PR.

## Constraints
1. All Phase 2 Global Constraints hold: Lexical 0.54.0 exactly, no HistoryPlugin, ≤150 lines per file, no comments, `cn()`, per-editor Zustand store with selectors.
2. Amended 4401 rule: one token refresh and retry only after a prior sync; otherwise terminal `rejected`.
3. Image `src`: `http:` and `https:` only; playground uploads PNG/JPEG/GIF/WebP up to 5 MiB, no SVG.
4. Work runs on branch `phase-2-followups`; pushing and the PR need the user's go-ahead.
5. Assumption: one undo press undoes exactly one stack step (ruling in Task 2, flagged to the user).
