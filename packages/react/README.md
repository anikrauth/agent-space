# @agentspace/react

A collaborative document editor for React, built on Lexical and Yjs. It connects to an `@agentspace/server` sync server. MIT licensed.

ESM only. Requires Node 20.19 or newer.

## Install

`lexical` and every `@lexical/*` package must be exactly `0.54.0`.

```sh
pnpm add @agentspace/react @agentspace/core \
  react react-dom yjs \
  lexical@0.54.0 \
  @lexical/code@0.54.0 @lexical/link@0.54.0 @lexical/list@0.54.0 \
  @lexical/markdown@0.54.0 @lexical/react@0.54.0 @lexical/rich-text@0.54.0 \
  @lexical/selection@0.54.0 @lexical/table@0.54.0 @lexical/utils@0.54.0 \
  @lexical/yjs@0.54.0 @lexical/headless@0.54.0
```

Peer dependencies:

- `react` and `react-dom` `>=18.3`
- `yjs` `^13.6.0`
- `@agentspace/core`
- `lexical`, `@lexical/code`, `@lexical/link`, `@lexical/list`, `@lexical/markdown`, `@lexical/react`, `@lexical/rich-text`, `@lexical/selection`, `@lexical/table`, `@lexical/utils` and `@lexical/yjs`, all at `0.54.0`

`@lexical/headless@0.54.0` is a peer of `@agentspace/core`, so install it as well.

Import the stylesheet once, for example in your root layout:

```ts
import "@agentspace/react/styles.css";
```

## Example

```tsx
import { AgentspaceProvider, DocEditor } from "@agentspace/react";
import "@agentspace/react/styles.css";

const getToken = async () => (await fetch("/api/agentspace-token")).text();

export function Editor({ docId }: { docId: string }) {
  return (
    <AgentspaceProvider serverUrl="wss://sync.example.com" getToken={getToken}>
      <DocEditor docId={docId} user={{ id: "u_1", name: "Ana", color: "#3b82f6" }} />
    </AgentspaceProvider>
  );
}
```

For a custom layout, compose the parts. Every exported component accepts `className`.

```tsx
<DocEditor.Root docId={docId} user={user}>
  <DocEditor.Toolbar className="my-toolbar" />
  <DocEditor.Content className="my-content" />
</DocEditor.Root>
```

## Next.js

The editor uses the DOM, so it runs on the client only. Load it with `next/dynamic` and `ssr: false` from a client component:

```tsx
"use client";
import dynamic from "next/dynamic";

const Editor = dynamic(() => import("./editor").then((m) => m.Editor), { ssr: false });
```

## Connection status

`useDocument().status.state` is one of:

| State | Meaning |
|---|---|
| `connecting` | Opening the socket or waiting for the first sync. The editor is read-only. |
| `connected` | The first sync has completed. The editor is editable unless `readOnly` is set. |
| `disconnected` | The connection dropped, or the server timed out authentication (close code 4408). The provider retries. |
| `rejected` | The server refused the connection with close code 4400, 4401 or 4403 (available as `status.code`), or `getToken` rejected (4401). The provider does not retry. |

While the state is anything but `connected`, the content is read-only and the toolbar is disabled.

## Known limitations

- **Collaborative undo can remove a collaborator's text when it undoes a new block.** If Ana creates a paragraph (or list item, or any other block) and Ben types into it, Ana's undo of that block removes Ben's text too, for both users. The narrower case of a text run is guarded: when Ana's undo would remove a text node Ben typed into, Ben's text survives with that node's formatting.
- **Tokens are fetched once per mounted document.** A token that expires is not refreshed; the next reconnect is rejected with 4401.
- **Changing `user` or `getToken` for the same `docId` does not reconnect.** Give the editor a `key` that includes the user id to remount it.
