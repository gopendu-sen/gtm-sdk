# GTM Positioning Engine (IDE Extension)

Local-first Go-To-Market positioning workflows inside **VS Code**, **Cursor**, and **Antigravity**.

## Commands

- `GTM: Initialize Workspace` — Scaffolds `.gtm/brand.yaml`, `.gtm/ignore`, and adds `.gtm/out/` to `.gitignore`.
- `GTM: Generate Asset...` — Pick a goal (`Positioning Brief`, `Landing Page`, `Launch Kit`, `Outreach`, or `Release Note`), optionally add founder notes, execute the local pipeline, and preview `.gtm/out/*.md` side by side.
- `GTM: Sync Since Last Tag` — Lists changed non-ignored files since the latest git tag and highlights stale `.gtm/out/` files.
- `GTM: Register MCP Server` — Writes local `@gtm-sdk/mcp-server` configuration into `.vscode/mcp.json` or `.cursor/mcp.json`.

## Privacy

All scanning, pipeline execution, and claim verification run locally against your workspace root while honoring `.gtm/ignore` and `.gitignore`. No source code is transmitted off your machine.
