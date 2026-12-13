# Agentspace

Open-source, plug-and-play workspace where humans and AI agents co-edit documents. Built on Lexical and Yjs, self-hostable, MIT licensed. Version 1 ships Docs.

See the full specification in [docs/spec.md](docs/spec.md).

ESM only, Node 20.19 or newer. Consumers install the peer dependencies themselves: `react` and `react-dom` (18.3 or newer), `yjs`, `lexical@0.54.0` and the `@lexical/*` packages code, headless, link, list, markdown, react, rich-text, selection, table, utils and yjs, all at exactly 0.54.0. See [packages/react/README.md](packages/react/README.md) for the editor's install steps, stylesheet import and Next.js setup.

## Run the playground

`apps/playground` is a Next.js app with a local sync server. Open one document in two tabs and edit it as different users.

```sh
pnpm install
pnpm dev
```

This builds the workspace packages, then starts the sync server on `ws://localhost:4100` (override with `AGENTSPACE_PORT`) and Next.js on `http://localhost:3000`. Documents persist in `apps/playground/.data/dev.sqlite`.

Open `http://localhost:3000/doc/welcome?user=ana` and `http://localhost:3000/doc/welcome?user=ben` in two tabs. Switch users with the links above the editor. `viv` is a viewer and cannot edit.

The playground's auth is for development only: the token is the user id and there is no real authentication, so do not copy it into production.

## Known limitations

- **Collaborative undo can still remove a collaborator's text when it undoes a new block.** Undo is per user, but it reverts Yjs insertions, not intentions. If Ana presses Enter to create a paragraph (or list item, or any other block) and Ben types into it before Ana undoes, Ana's undo removes the block and Ben's text with it, for both users. `@agentspace/react` guards the narrower case of a text run: when Ana's undo would remove a text node that Ben typed into, the node is kept, Ana's characters are removed and Ben's survive with the node's formatting. The guard relies on the `@lexical/yjs` v1 document layout (a `Y.Map` marker embedded before each text node's characters) and is pinned by unit tests against `@lexical/yjs@0.54.0`.
