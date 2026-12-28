# BUILD_TASKS.md — Phased Implementation Checklist

Execute these phases sequentially in Anti Gravity. Do not skip verification gates between phases.

---

## Phase 1: Monorepo Scaffold & Core Config
- [x] Initialize root `package.json`, `pnpm-workspace.yaml`, and `tsconfig.base.json`.
- [x] Add `LICENSE` (PolyForm Noncommercial 1.0.0) and root `README.md`.
- [x] Create `packages/core` with Zod schema for `.gtm/brand.yaml` and `.gtm/ignore` parser.
- [x] Write unit tests verifying ignored paths (`.env`, `secrets/`, `node_modules/`) are never read.

## Phase 2: Local Repo Scanner & Claim Verifier (`@gtm-sdk/core`)
- [x] Implement `scanner/` to extract:
  - `README.md` and `docs/**/*.md` summaries.
  - Package dependencies and scripts (`package.json`, `pyproject.toml`, etc.).
  - API routes and exported symbols (lightweight regex/AST pass).
  - `git diff <ref>..HEAD` helper for release-note mode.
- [x] Embed copyright-safe rubrics (`rubrics/`) covering Task Progress, Market Framing, Concise Narrative, and Revenue Stages.
- [x] Implement `pipeline/` goal-to-stage router (`positioning-brief`, `landing-page`, `launch-kit`, `outreach`, `release-note`).
- [x] Implement `verifier/` to check claim citations against extracted file/symbol inventory.
- [x] Pass `pnpm --filter @gtm-sdk/core test`.

## Phase 3: Local CLI (`@gtm-sdk/cli`)
- [x] Build `gtm init` (scaffolds `.gtm/brand.yaml` and `.gtm/ignore`, adds `.gtm/out/` to `.gitignore`).
- [x] Build `gtm run` (interactive goal selector + optional founder notes; runs local pipeline).
- [x] Build `gtm sync` (diff since last git tag).
- [x] Build `gtm hook install|remove` (optional git post-tag reminder hook).
- [x] Build `gtm serve` (starts `@gtm-sdk/mcp-server` over stdio).
- [x] Test CLI locally against a sample repo.

## Phase 4: MCP Server (`@gtm-sdk/mcp-server`)
- [x] Implement MCP server using `@modelcontextprotocol/sdk` over `stdio`.
- [x] Register tools: `gtm_scan_repo`, `gtm_get_config`, `gtm_prepare_goal`, `gtm_verify_claims`, `gtm_write_output`.
- [x] Register resources: `gtm://brand-config`, `gtm://latest-signals`.
- [x] Verify tool schemas and error handling with MCP Inspector or automated stdio tests.

## Phase 5: IDE Extension (`packages/vscode-extension`)
- [x] Scaffold VS Code extension compatible with VS Code, Cursor, and Antigravity.
- [x] Implement Command Palette commands (`Initialize Workspace`, `Generate Asset...`, `Sync Since Last Tag`, `Register MCP Server`).
- [x] Open generated `.gtm/out/*.md` files in Markdown preview / diff view.
- [x] Package cleanly with `vsce package` to verify `.vsix` build.

## Phase 6: CI/CD & Cloudflare Pages Docs (`apps/docs`)
- [x] Create `apps/docs` static site (Astro/VitePress) with landing page and IDE quickstart guides.
- [x] Add `.github/workflows/ci.yml`, `release.yml`, and `docs-deploy.yml`.
- [x] Run full workspace check: `pnpm -r lint && pnpm -r typecheck && pnpm -r test && pnpm -r build`.
