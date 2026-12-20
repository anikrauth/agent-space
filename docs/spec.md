# Agentspace — Specification v0.1

Open-source, plug-and-play workspace where humans and AI agents co-edit documents.
Version 1 ships **Docs**. Sheets and Slides follow on the same core.

- License: MIT
- Status: Draft
- Date: 2026-12-12

---

## 1. Goals

1. A developer with an existing agent and React/Next.js app can add a collaborative document editor in under an hour.
2. Humans and agents edit the same live document at the same time.
3. Agent changes arrive as **suggestions**; the human accepts or rejects them.
4. Works with any agent framework: native MCP server plus adapters for Claude, OpenAI and the Vercel AI SDK.
5. Self-hostable end to end. No required SaaS.

## 2. Non-goals (v1)

- Sheets and Slides (planned, see §12).
- Pixel-perfect `.docx` fidelity (headers/footers, sections, tracked changes from Word).
- Hosted cloud offering.
- Non-React frameworks (Vue, Svelte). Core stays framework-free so these remain possible.
- Partial-document context for agents (agents read the whole document in v1).

## 3. Decisions

| Topic | Decision |
|---|---|
| Editor | Built in-house: node set, UI, toolbar, suggestions, agent layer, server, converters |
| Engines reused | Lexical (editing engine) and Yjs (CRDT sync), both MIT. ProseMirror is not used. |
| Agent context | Whole document, serialized as Markdown with block IDs |
| Agent writes | Always suggestions, never direct edits |
| First doc type | Docs |
| Frontend | React 18/19 and Next.js App Router |
| License | MIT |

## 4. Architecture

```
┌──────────────────── Host app (React / Next.js) ────────────────────┐
│                                                                    │
│  <DocEditor/>  ◄─── @agentspace/react                              │
│      │  Lexical editor + @lexical/yjs binding                      │
│      │                                                             │
│      │ WebSocket (Yjs sync + awareness)    Agent route / MCP host  │
└──────┼──────────────────────────────────────────────┬──────────────┘
       │                                              │ HTTP (tool calls)
       ▼                                              ▼
┌──────────────────── @agentspace/server ────────────────────────────┐
│  Sync (y-protocols)   Auth hook   Agent API   Persistence adapter  │
│                          │                                         │
│                          ▼                                         │
│               @agentspace/core: applyOps(mode: "suggest")          │
└────────────────────────────────────────────────────────────────────┘
       │
       ▼
  Storage: memory | SQLite | Postgres | S3
```

Key rule: **agents never get a raw Yjs connection.** They call the Agent API, which turns their operations into suggestion-marked changes on the server. This is how "suggestions only" is enforced, not just encouraged.

## 5. Packages

Monorepo, all published under `@agentspace/*` (npm scope availability to be confirmed).

| Package | Depends on | Responsibility |
|---|---|---|
| `@agentspace/core` | lexical, @lexical/{headless,rich-text,list,table,code,link,markdown,yjs}, yjs | Node set, block IDs, headless editing, agent serialization, op parsing, `applyOps`, suggestion accept/reject |
| `@agentspace/react` | core, @lexical/react, y-websocket | `<DocEditor/>`, toolbar, suggestion review panel, presence, hooks |
| `@agentspace/server` | core, ws, y-protocols | WebSocket sync, Agent HTTP API, auth hook, persistence adapters |
| `@agentspace/agent` | core (types only) | Tool definitions, HTTP client, MCP server, framework adapters |
| `@agentspace/convert` | core, @lexical/markdown, @lexical/html, happy-dom, docx, mammoth | Import/export `.docx`, Markdown, HTML |

Repo layout:

```
agentspace/
├── packages/
│   ├── core/
│   ├── react/
│   ├── server/
│   ├── agent/
│   └── convert/
├── apps/
│   └── playground/        Next.js demo: editor + chat agent side by side
├── examples/
│   ├── nextjs-app-router/
│   └── vite-react/
├── docs/
└── LICENSE (MIT)
```

Tooling: pnpm workspaces, Turborepo, TypeScript strict, tsup (ESM + CJS + d.ts), Vitest, Playwright, Changesets, ESLint + Prettier.

## 6. Document model (`@agentspace/core`)

### 6.1 Node set

Lexical node classes registered by `core` (`DOC_NODES`). Lexical's `RootNode` is the document root.

| Content | Lexical node | Source |
|---|---|---|
| Paragraph | `ParagraphNode` | lexical |
| Heading 1–6 | `HeadingNode` (`tag: h1…h6`) | @lexical/rich-text |
| Quote | `QuoteNode` | @lexical/rich-text |
| Bullet / numbered / task list | `ListNode` (`listType: bullet \| number \| check`), `ListItemNode` (`checked`) | @lexical/list |
| Code block | `CodeNode` (`language`) | @lexical/code |
| Link | `LinkNode` (`url`) | @lexical/link |
| Table | `TableNode`, `TableRowNode`, `TableCellNode` (`headerState`) | @lexical/table |
| Horizontal rule | `HorizontalRuleNode` | core (own `DecoratorNode`) |
| Image | `ImageNode` (`src`, `alt`, `width`) | core (own `DecoratorNode`) |
| Line break | `LineBreakNode` | lexical |

Text formats use Lexical's `TextNode` format flags: bold, italic, underline, strikethrough, code, highlight. Suggestion nodes (§7) and comments (phase 4) are added later.

`core` has no React dependency. Its decorator nodes return `null` from `decorate()`. `@agentspace/react` swaps in rendering versions through Lexical's node replacement API.

### 6.2 Block IDs

- Every block node (paragraph, heading, quote, list, list item, code, table, table row, table cell, horizontal rule, image) carries a stable `id` in Lexical **NodeState**: `b_` + 8 alphanumerics.
- Lexical's internal `__key` is local to one editor instance, so it is never used as an ID.
- Rules, enforced by `$ensureBlockIds` after every update:
  - A block without a valid ID gets a new one.
  - When two blocks share an ID, the one whose `__key` held that ID in the previous editor state keeps it. Any other holder gets a new ID. If neither held it before, the first in document order keeps it.
  - Lexical creates the second half of a split as a new node, so the first half keeps the ID automatically.
- NodeState syncs through `@lexical/yjs`, so every client and the server agree on IDs.
- IDs are the only way agents address content. Positions and offsets are never exposed to agents.

### 6.3 Yjs mapping

- One `Y.Doc` per document. Content lives where `@lexical/yjs` puts it: the `Y.XmlText` at key `"root"`.
- Document metadata (title, created, owner) lives in `ydoc.getMap("meta")`.
- Proposal records (§7.3) live in `ydoc.getMap("proposals")`.
- The browser binds through `@lexical/react`'s `CollaborationPlugin` with a `y-websocket` provider.
- The server edits headlessly, without a DOM:
  1. Create a Lexical headless editor bound to a scratch `Y.Doc`.
  2. Load the real doc's state into it.
  3. Run the update.
  4. Apply the resulting Yjs diff back to the real doc.

## 7. Suggestions

### 7.1 Representation

Inline suggestions are a custom inline element, `SuggestionNode` (modelled on `@lexical/mark`'s `MarkNode`), that wraps the affected text. Block suggestions are NodeState on the block.

| Kind | Stored as | Shown as |
|---|---|---|
| Inserted text | `SuggestionNode { kind: "insert", sid, author, proposalId }` | Green underline |
| Deleted text | `SuggestionNode { kind: "delete", … }`, text stays in doc | Red strikethrough |
| Format change | `SuggestionNode { kind: "format", add[], remove[] }` | Dotted underline + tooltip |
| Inserted block | Block NodeState `suggestion: { kind: "insert", sid }` | Green left bar |
| Deleted block | Block NodeState `suggestion: { kind: "delete", sid }` | Red left bar, faded |

`replace_text` = one delete + one insert sharing the same `sid`, so they accept/reject together.

### 7.2 Resolve

| Action | Insert | Delete | Format |
|---|---|---|---|
| Accept | Unwrap node / clear state | Remove content | Apply formats, unwrap node |
| Reject | Remove content | Unwrap node / clear state | Unwrap node |

Resolve functions live in core (`$acceptSuggestion`, `$rejectSuggestion`, `$acceptProposal`, `$rejectProposal`) and run in the browser as ordinary Lexical updates, so they sync and undo like any edit.

### 7.3 Proposals

One `propose_edits` call creates one **proposal**: a group of suggestions with a summary.

```ts
type Proposal = {
  id: string;
  author: { id: string; name: string; kind: "agent" };
  summary: string;
  createdAt: number;
  suggestionIds: string[];
  status: "pending" | "partial" | "accepted" | "rejected" | "withdrawn";
};
```

The review panel lists proposals; the user can accept or reject a whole proposal or individual suggestions.

### 7.4 Human edits inside a suggestion

If a human types inside suggested-insert text, the typed text lands inside the `SuggestionNode` (it becomes part of the suggestion). If a human deletes suggested text, that removes it from the suggestion. Humans never create suggestions in v1; their edits are direct.

## 8. Agent interface

### 8.1 Agent view (serialization)

The agent reads the whole document as Markdown. Each block starts with its ID in brackets. Pending suggestions use CriticMarkup with suggestion IDs, so the agent knows what is still awaiting review.

```
# Q3 plan
[b_k2Lp9xQa] ## Pricing
[b_7Hn2Wc1z] Our plan costs {--$10--}{++$12++}[s_4f] per month.
[b_Qm81aa0P] - Free trial for 14 days
[b_Zx03nnB1] - Cancel anytime
[b_Tb55pLm2] | Plan | Price |
             |------|-------|
             | Pro  | $12   |
```

Rules:
- The title line has no ID; it comes from `meta.title`.
- Tables are one block. Agents replace them whole in v1.
- Images: `![alt](src)`.
- Each response includes `version`: a hash of the Yjs state vector.
- If the serialized document exceeds a configurable token budget (default 150k), the read still succeeds and adds a `warning`. Partial reads are planned for later.

### 8.2 Tools

| Tool | Input | Output |
|---|---|---|
| `list_documents` | `{ query? }` | `[{ docId, title, updatedAt }]` |
| `read_document` | `{ docId }` | `{ docId, title, version, content, warning? }` |
| `propose_edits` | `{ docId, baseVersion, summary, edits: Edit[] }` | `{ proposalId, suggestionIds, conflicts }` |
| `list_proposals` | `{ docId, status? }` | `Proposal[]` |
| `withdraw_proposal` | `{ docId, proposalId }` | `{ ok }` |
| `create_document` | `{ title, markdown? }` | `{ docId }` |

`create_document` writes content directly. It is a new, empty document, so there is nothing to review.

### 8.3 Edit operations

```ts
type Edit =
  | { op: "insert_blocks"; after: BlockId | "start"; markdown: string; note?: string }
  | { op: "replace_block"; id: BlockId; markdown: string; note?: string }
  | { op: "delete_blocks"; ids: BlockId[]; note?: string }
  | { op: "replace_text"; id: BlockId; find: string; replace: string; occurrence?: number; note?: string }
  | { op: "format_text"; id: BlockId; find: string; add?: TextFormat[]; remove?: TextFormat[]; note?: string };
```

- `note` is shown to the user next to the suggestion ("Updated price to match the new tier").
- `replace_block` is computed as a text diff inside the block, so the user sees a precise change, not a whole-block swap.
- `replace_text`: `find` must match exactly. If it matches more than once and `occurrence` is missing, that edit fails with `ambiguous_match`.

### 8.4 Conflicts

The document can change between `read_document` and `propose_edits`.

- The server compares each referenced block with its state at `baseVersion`.
- An unchanged block → apply the edit.
- A changed or deleted block → skip that edit and return a conflict:
  ```ts
  { editIndex: number; reason: "block_changed" | "block_deleted" | "not_found" | "ambiguous_match"; current?: string }
  ```
- Successful edits still apply. The agent re-reads and retries only what conflicted.

### 8.5 Feedback loop

The agent learns outcomes via:
- `list_proposals` (polling), or
- Server webhook `onProposalResolved({ docId, proposalId, status, accepted[], rejected[] })`, or
- `useProposalEvents` in the browser, when the agent runs client-side.

### 8.6 Delivery

```ts
import { createAgentspaceTools } from "@agentspace/agent";
import { toAnthropicTools, toOpenAITools, toVercelAITools } from "@agentspace/agent/adapters";

const tools = createAgentspaceTools({ serverUrl, token });
```

MCP server for any MCP-capable agent:

```bash
npx @agentspace/agent mcp --server https://sync.example.com --token $AGENTSPACE_AGENT_TOKEN
```

Agent presence: while a proposal is being applied, the server sets an awareness entry for the agent ("Agent is editing", plus the target block), so users see it like a collaborator's cursor.

## 9. React API (`@agentspace/react`)

```tsx
<AgentspaceProvider serverUrl="wss://sync.example.com" getToken={getToken}>
  <DocEditor
    docId="doc_123"
    user={{ id: "u_1", name: "Ana", color: "#3b82f6" }}
    toolbar="default"
    readOnly={false}
    onReady={(handle) => {}}
  />
</AgentspaceProvider>
```

Hooks take no `docId`. They read the nearest `DocEditor.Root` and must be used inside it.

| Hook | Returns |
|---|---|
| `useDocument()` | `{ status, title, ydoc }`. `status.state` is `connecting`, `connected`, `disconnected` or `rejected` (with `code`). `connected` means the first sync has completed. A 4400 or 4403 close is `rejected` and does not reconnect; a 4408 close (auth timeout) is `disconnected` and retries. A 4401 close on a connection that has synced at least once triggers one `getToken()` refresh and a reconnect (also, `getToken` is called after every dropped connection so the next attempt carries a fresh token); it becomes `rejected` only if the fresh token equals the rejected one or `getToken` fails. A 4401 on a connection that never synced is `rejected` immediately. |
| `usePresence()` | Connected users and agents |
| `useEditorHandle()` | Imperative API: `focus`, `scrollToBlock`, `getBlockIds`. Returns `null` until the first sync. |

Phase 3 adds `useProposals()` (proposal list plus `accept`, `reject`, `acceptAll`, `rejectAll`), `useProposalEvents(cb)` (subscribe to proposal create/resolve), `exportMarkdown` on the editor handle and the `reviewPanel` prop.

Styling: plain CSS with CSS variables (`--as-bg`, `--as-accent`, `--as-suggest-insert`…). Light and dark themes. No Tailwind requirement for consumers. A `className` prop on every exported component.

Headless option: `<DocEditor.Root>`, `<DocEditor.Content>`, `<DocEditor.Toolbar>` for custom layouts (`<DocEditor.ReviewPanel>` arrives in Phase 3).

### 9.1 Next.js

The editor uses the DOM, so it runs client-only:

```tsx
"use client";
import dynamic from "next/dynamic";
const DocEditor = dynamic(() => import("@agentspace/react").then((m) => m.DocEditor), { ssr: false });
```

Agent route (`app/api/agent/route.ts`) runs the model with Agentspace tools on the server and streams the reply to the chat UI.

The sync server runs separately (Node, Docker, Fly, Railway, Render). Serverless hosts like Vercel cannot keep WebSockets open. `examples/nextjs-app-router` shows both pieces.

## 10. Server (`@agentspace/server`)

```ts
import { createServer } from "@agentspace/server";
import { postgresAdapter } from "@agentspace/server/postgres";

createServer({
  port: 4100,
  persistence: postgresAdapter({ url: process.env.DATABASE_URL }),
  authenticate: async (token, docId) => ({ id: "u_1", name: "Ana", role: "editor" }),
  initialState: async (docId) => null,
  onProposalResolved: async (event) => {},
}).listen();
```

`initialState(docId)` is optional. It returns an encoded Yjs update used to seed a document the first time it is loaded, or `null` for an empty document.

### 10.1 Sync

- WebSocket at `/sync/:docId`, y-protocols sync + awareness messages.
- Docs are loaded into memory on the first connection and unloaded 60 seconds after the last one leaves.
- `authenticate` runs on connect. Roles:
  - `viewer`: read only
  - `editor`: read and write
  - `agent`: rejected on WebSocket; HTTP API only

### 10.2 Agent HTTP API

| Method | Path | Maps to |
|---|---|---|
| GET | `/api/docs` | `list_documents` |
| POST | `/api/docs` | `create_document` |
| GET | `/api/docs/:id/agent-view` | `read_document` |
| POST | `/api/docs/:id/proposals` | `propose_edits` |
| GET | `/api/docs/:id/proposals` | `list_proposals` |
| DELETE | `/api/docs/:id/proposals/:pid` | `withdraw_proposal` |
| GET | `/api/docs/:id/export?format=docx\|md\|html` | convert |
| POST | `/api/docs/import` | convert |

Errors use HTTP status codes plus `{ error: { code, message } }`. In-band success flags are not used.

### 10.3 Persistence adapter

```ts
interface PersistenceAdapter {
  load(docId: string): Promise<Uint8Array | null>;
  appendUpdate(docId: string, update: Uint8Array): Promise<void>;
  compact(docId: string, snapshot: Uint8Array): Promise<void>;
  list(query?: string): Promise<DocSummary[]>;
}
```

Updates are appended as they arrive and compacted into a snapshot every 500 updates or on unload. Ships with `memory`, `sqlite` and `postgres` adapters.

## 11. Convert (`@agentspace/convert`)

| Format | Import | Export |
|---|---|---|
| Markdown | `@lexical/markdown` with Agentspace transformers | `@lexical/markdown` |
| HTML | `@lexical/html` `$generateNodesFromDOM` (happy-dom on the server) | `$generateHtmlFromNodes` |
| `.docx` | mammoth → HTML → Lexical nodes | `docx` library from Lexical JSON |

The same Markdown transformers power the agent view (§8.1) and `insert_blocks` / `replace_block` parsing, so agents and exports read and write one dialect.

Pending suggestions are excluded from exports by default (`includeSuggestions: false`). With `true`, `.docx` export writes them as Word tracked changes (phase 4 stretch).

## 12. Roadmap

### Phase 1: Core and sync
- Monorepo scaffold, CI, MIT license, contributing guide.
- Schema, block ID plugin, Yjs mapping.
- Server: sync, auth hook, memory + SQLite adapters.
- **Done when:** two Node clients edit the same doc headlessly and converge. Block IDs stay unique across split, merge and paste (property tests).

### Phase 2: Editor
- `<DocEditor/>`: all v1 nodes and text formats, toolbar, keyboard shortcuts, paste, undo, presence cursors.
- Themes, headless parts.
- Playground app.
- **Done when:** two browsers co-edit with cursors. Playwright suite passes in Chromium, Firefox and WebKit.

### Phase 3: Agent and suggestions
- Agent view serializer, op parser, `applyOps` in suggest mode, conflict detection.
- Suggestion nodes, rendering, review panel, accept/reject.
- Agent HTTP API, `@agentspace/agent` tools, adapters, MCP server.
- Playground chat agent.
- **Done when:** an agent reads a doc, proposes edits, a human accepts some and rejects others, and the agent receives the outcome. Edits made concurrently with human typing resolve to correct conflicts.

### Phase 4: Convert and comments (v1.0 release)
- Markdown, HTML and `.docx` import/export.
- Comment threads (humans and agents can comment).
- Postgres adapter, Docker image, docs site.
- **Done when:** a `.docx` with headings, lists, tables and images round-trips with acceptable fidelity. Published to npm.

### Later
- **Sheets:** grid model on the same Yjs + suggestion core, formula engine, agent ops (`set_cells`, `insert_rows`…).
- **Slides:** slide/layout model, canvas renderer, `.pptx` import/export.
- Partial-document reads for large docs.
- Vue/Svelte bindings via a framework-free core.

## 13. Risks

| Risk | Mitigation |
|---|---|
| Suggestion nodes conflict with concurrent edits in Yjs | Phase 3 starts with a fuzz test harness: random human edits + agent proposals across clients, then assert convergence and valid suggestion state |
| Lexical is pre-1.0 and its APIs change between minor versions | Pin one exact version for every `lexical` / `@lexical/*` package; upgrade deliberately with the full test suite |
| NodeState (block IDs) not carried by `@lexical/yjs` in the pinned version | Phase 1 tests a Yjs round trip of block IDs first; fallback is subclassed block nodes storing `__blockId`, which the binding syncs as a node property |
| Headless Lexical + Yjs is less travelled than browser collab | Scratch-doc approach (§6.3) uses only public `@lexical/yjs` APIs; covered by convergence property tests |
| Whole-document reads get expensive on long docs | Token budget warning now; partial reads on the roadmap |
| `.docx` fidelity expectations | Document the supported subset clearly; unsupported content is preserved as plain text, not dropped |
| Agent bypasses suggestions | Agents have no WebSocket access; the server is the only writer for agent changes |
| npm scope `@agentspace` taken | Check before phase 1; fallback names reserved |
| Editor edge cases (IME, mobile, paste) | Lexical handles the engine; Playwright coverage on all three browsers |

## 14. Open questions

1. Auth: ship a default JWT verifier, or only the `authenticate` hook?
2. Multiple agents on one doc: separate identities and colors? (The schema supports it; the UI needs a decision.)
3. Comments: in Phase 4, or pulled into Phase 3 so agents can explain suggestions in threads?
4. Should humans also be able to switch into "suggesting" mode, like Google Docs?
5. Package scope and domain name.
