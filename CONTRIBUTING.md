# Contributing

## Setup

Requires Node 20 or newer and pnpm 9 (`corepack enable` picks the right version from `package.json`).

```bash
pnpm install
```

## Checks

```bash
pnpm test
pnpm build
pnpm typecheck
pnpm lint
```

Source files stay under 150 lines. Code carries no comments except one optional note at the top of a file.

## Changesets

Every change that affects a published package needs a changeset:

```bash
pnpm changeset
```

Commit the generated file in `.changeset/` with your change.
