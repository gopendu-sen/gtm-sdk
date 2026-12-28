# PLUGIN_AND_DEPLOY.md — MCP Server, IDE Plugins & CI/CD

## 1. MCP Server Specification (`@gtm-sdk/mcp-server`)

The MCP server runs locally over `stdio` so Cursor, VS Code Copilot, Claude Code, and Antigravity can invoke it without exposing code externally.

### Exposed Tools

| Tool Name | Read-Only | Parameters | Description |
| :--- | :---: | :--- | :--- |
| `gtm_scan_repo` | Yes | `{ mode?: "full" \| "diff", sinceRef?: string }` | Scans repository files/routes/schemas (respecting `.gtm/ignore`) and returns structured capability signals with file citations. |
| `gtm_get_config` | Yes | `{}` | Loads `.gtm/brand.yaml` (or returns defaults if missing). |
| `gtm_prepare_goal` | Yes | `{ goal: string, notes?: string }` | Returns the internal stage plan, embedded rubrics, and repo signals needed for the active IDE agent to execute the goal cleanly. |
| `gtm_verify_claims` | Yes | `{ draftMarkdown: string }` | Cross-checks claims inside a draft against indexed repository citations and returns flagged items. |
| `gtm_write_output` | No (local `.gtm/out/` only) | `{ filename: string, content: string }` | Writes the approved output artifact into `.gtm/out/` for diff review. |

### Exposed Resources
* `gtm://brand-config` — Current `.gtm/brand.yaml`.
* `gtm://latest-signals` — Cached capability inventory from the most recent scan.

---

## 2. IDE Extension Specification (`packages/vscode-extension`)

A thin wrapper targeting **VS Code**, **Cursor**, and **Antigravity** (published to VS Code Marketplace and Open VSX).

### Core Commands
* `GTM: Initialize Workspace` -> runs `gtm init`
* `GTM: Generate Asset...` -> QuickPick menu for goal (`Positioning Brief`, `Landing Page`, `Launch Kit`, `Outreach`, `Release Note`) + optional input box for founder notes -> runs pipeline and opens a side-by-side Markdown preview.
* `GTM: Sync Since Last Tag` -> runs `gtm sync` to flag stale copy.
* `GTM: Register MCP Server` -> writes local MCP configuration entry into editor settings.

### Packaging
* Bundle minimal runtime dependencies with `esbuild`.
* Produce `.vsix` via `@vscode/vsce package`.

---

## 3. GitHub Actions CI/CD (`.github/workflows/`)

### `ci.yml` (Runs on Pull Request & Push to `main`)
1. Checkout repo and setup Node.js 20 + pnpm.
2. `pnpm install --frozen-lockfile`
3. `pnpm lint && pnpm typecheck && pnpm test`
4. Verify zero outbound network calls in `@gtm-sdk/core` unit tests.

### `release.yml` (Runs on tag `v*`)
1. Build all packages (`pnpm -r build`).
2. Publish `@gtm-sdk/core`, `@gtm-sdk/cli`, and `@gtm-sdk/mcp-server` to npm (using OIDC / `NPM_TOKEN`).
3. Package `packages/vscode-extension` into `.vsix` and upload to GitHub Release + publish via `vsce` / `ovsx`.

### `docs-deploy.yml` (Runs on changes to `apps/docs/**`)
1. Build static documentation & landing page (`pnpm --filter docs build`).
2. Run link check / build verification.
3. Deploy `apps/docs/dist/` to **Cloudflare Pages** (automatic preview URLs on PRs, production deploy on `main`).

---

## 4. Cloudflare Pages Configuration (`apps/docs`)

* **Framework Preset:** Astro (or VitePress)
* **Root Directory:** `apps/docs`
* **Build Command:** `pnpm build`
* **Build Output Directory:** `dist`
* **Environment Variables:** `NODE_VERSION=20`
* **Content Sections:**
  1. Landing page (Value proposition, local-first trust guarantee, quick install command).
  2. Quickstart guides for CLI, VS Code, Cursor, Claude Code, and Antigravity.
  3. Goal reference (`positioning-brief`, `landing-page`, `launch-kit`, `outreach`, `release-note`).
  4. Sponsor / optional teardown CTA & PolyForm Noncommercial 1.0.0 license FAQ.
