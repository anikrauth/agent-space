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

Presence: `DocEditor.Toolbar` does not render the collaborator list. Hosts using the headless parts render `<PresenceList />` themselves wherever they want it; `<DocEditor>` includes it.

## Next.js

The editor uses the DOM, so it runs on the client only. Load it with `next/dynamic` and `ssr: false` from a client component:

```tsx
"use client";
import dynamic from "next/dynamic";

const Editor = dynamic(() => import("./editor").then((m) => m.Editor), { ssr: false });
```

## Pasting images

Pass `uploadImage` to `AgentspaceProvider` to let editors paste image files:

```tsx
<AgentspaceProvider
  serverUrl="wss://sync.example.com"
  getToken={getToken}
  uploadImage={async (file) => (await upload(file)).url}
>
```

Its type is `(file: File) => Promise<string>`. Define it at module level, or memoize it, so its identity stays stable. The promise resolves to the URL of the stored image.

- The editor uploads each pasted `image/*` file in order and inserts an image with the returned URL. This runs only while the editor is editable.
- Without `uploadImage`, pasted image files are ignored. Text and HTML still paste as usual.
- The URL must start with `http:` or `https:`. Any other result (`data:`, `blob:`, `javascript:`, a relative path) is rejected.
- A rejected upload or an unsafe URL inserts nothing and is logged with `console.error`.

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

- **Collaborative undo reverts Yjs insertions, not intentions.** A block Ana created that holds only her own text disappears on her undo even if Ben formatted it; a block or text node Ben typed into is kept, with Ben's text in it.
- **Tokens are fetched once per mounted document.** A token that expires is not refreshed; the next reconnect is rejected with 4401.
- **Changing `user` or `getToken` for the same `docId` does not reconnect.** Give the editor a `key` that includes the user id to remount it.
