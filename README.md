# GTM Positioning Engine (`gtm-sdk`)

A **local-first, black-box Go-To-Market (GTM) positioning engine** for startup founders. Point it at a local repository, choose a goal, and generate grounded, claim-verified positioning briefs, landing-page copy, launch kits, outreach messages, and release notes without sending source code off your machine.

## Core Principles

- **Zero Data Exfiltration:** Source code, docs, package manifests, and git history stay local. `@gtm-sdk/core` never makes outbound network requests.
- **Zero API Key Friction:** Runs locally via CLI or Model Context Protocol (`stdio`) inside your existing editor or assistant (VS Code, Cursor, Claude Code, Antigravity).
- **Black-Box Orchestration:** Select a goal (`positioning-brief`, `landing-page`, `launch-kit`, `outreach`, `release-note`) and let the engine execute the internal 5-stage pipeline (`S1 -> S2 -> S3 -> S4 -> S5`).
- **Grounded Claims Only:** Every product claim emitted in generated assets is checked against real repository files, routes, and exported symbols before final output.
- **Neutral, Plain-English Frameworks:** Rubrics use descriptive terminology covering Task Progress & Switching Forces, Market Framing, Concise Narrative Arc, and Revenue Stages.

## Monorepo Layout

- `packages/core` (`@gtm-sdk/core`): Config schema, ignore enforcement, repository scanner, copyright-safe rubrics, goal-to-stage pipeline, and claim verifier.
- `packages/cli` (`@gtm-sdk/cli`): Local CLI (`gtm init`, `gtm run`, `gtm sync`, `gtm hook install|remove`, `gtm serve`).
- `packages/mcp-server` (`@gtm-sdk/mcp-server`): `stdio` MCP server exposing `gtm_scan_repo`, `gtm_get_config`, `gtm_prepare_goal`, `gtm_verify_claims`, `gtm_write_output` and resources `gtm://brand-config`, `gtm://latest-signals`.
- `packages/vscode-extension` (`gtm-sdk-vscode`): Thin wrapper for VS Code, Cursor, and Antigravity.
- `apps/docs` (`@gtm-sdk/docs`): Static documentation and landing page built with Astro for Cloudflare Pages.

## Quickstart

Requirements: Node.js 20+, pnpm 10+.

```bash
pnpm install
pnpm -r build
pnpm typecheck && pnpm lint && pnpm -r test
```

Run the CLI against a project directory:

```bash
node packages/cli/dist/index.js init
node packages/cli/dist/index.js run positioning-brief
node packages/cli/dist/index.js sync
node packages/cli/dist/index.js hook install
node packages/cli/dist/index.js serve
```

Generated artifacts are written to `.gtm/out/` (added to `.gitignore` by `gtm init`) and never auto-published.

## Goals

| Goal                | Internal Stages              | Output File                      |
| :------------------ | :--------------------------- | :------------------------------- |
| `positioning-brief` | `S1 -> S2 -> S5`             | `.gtm/out/positioning-brief.md`  |
| `landing-page`      | `S1 -> S2 -> S3 -> S5`       | `.gtm/out/landing-page-copy.md`  |
| `launch-kit`        | `S1 -> S2 -> S3 -> S4 -> S5` | `.gtm/out/launch-kit.md`         |
| `outreach`          | `S1 -> S2 -> S4 -> S5`       | `.gtm/out/outreach-messages.md`  |
| `release-note`      | `S1 (diff) -> S4 -> S5`      | `.gtm/out/release-note-<tag>.md` |

## Configuration (`.gtm/brand.yaml`)

```yaml
version: 1
product_name: ""
voice:
  tone: "clear, direct, technical"
  banned_buzzwords:
    - "revolutionary"
    - "game-changing"
    - "next-gen"
    - "seamless"
audience:
  primary_role: ""
  secondary_role: ""
cta:
  primary_label: "Book a Demo"
  primary_url: ""
ignore:
  - ".env*"
  - "secrets/**"
  - "node_modules/**"
  - "dist/**"
```

## License

Licensed under the [PolyForm Noncommercial License 1.0.0](./LICENSE). You may use this toolkit internally in your startup (including for-profit startups); you may not repackage or resell the toolkit itself as a competing commercial product.
