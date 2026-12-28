# `@gtm-sdk/cli`

Local-first CLI (`gtm`) for the GTM Positioning Engine. Requires Node.js 20+.

## Install

From this monorepo:

```bash
pnpm install --frozen-lockfile
pnpm -r build

# Option A: run directly
node packages/cli/dist/index.js --help

# Option B: link globally with pnpm (run `pnpm setup` once if needed)
pnpm --dir packages/cli link --global
gtm --help
```

Once published to npm:

```bash
npm install -g @gtm-sdk/cli
```

## Commands

```bash
gtm init [-f|--force] [-n|--name <productName>] [--cwd <dir>]
gtm run [goal] [--notes <text>] [--since <ref>] [--cwd <dir>] [--stdout]
gtm sync [--since <ref>] [--cwd <dir>]
gtm hook install [--cwd <dir>]
gtm hook remove [--cwd <dir>]
gtm serve [--cwd <dir>]
```

Valid goals: `positioning-brief`, `landing-page`, `launch-kit`, `outreach`, `release-note`.

When `goal` is omitted in an interactive terminal (`TTY`), `gtm run` prompts you to choose a goal and enter optional founder notes.

## Tests

```bash
pnpm --filter @gtm-sdk/cli test
```

See the root [README.md](../../README.md) for configuration, claim verification, IDE/MCP setup, and troubleshooting.
