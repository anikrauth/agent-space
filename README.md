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

- **Collaborative undo reverts Yjs insertions, not intentions.** A block Ana created that holds only her own text disappears on her undo even if Ben formatted it; a block or text node that Ben typed into is kept, with Ben's text in it. The guard relies on the `@lexical/yjs` v1 document layout and is pinned by unit tests against `@lexical/yjs@0.54.0`.
