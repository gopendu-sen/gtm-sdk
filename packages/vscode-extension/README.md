# GTM Positioning Engine (IDE Extension)

Local-first Go-To-Market positioning workflows inside **VS Code**, **Cursor**, and **Antigravity**. The extension bundles `@gtm-sdk/core` via `esbuild`, so it runs locally without requiring a separate global CLI installation.

## Prerequisites

- VS Code `^1.85.0`, Cursor, or Antigravity
- Node.js 20+ (only needed when building the `.vsix` from source or launching `@gtm-sdk/mcp-server`)

## Build & Install from `.vsix`

From the monorepo root:

```bash
pnpm install --frozen-lockfile
pnpm --filter @gtm-sdk/core build
pnpm --filter gtm-sdk-vscode build
pnpm --filter gtm-sdk-vscode package
```

This creates `packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix`.

Install it using your editor's CLI:

```bash
# VS Code
code --install-extension packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix

# Cursor
cursor --install-extension packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix
```

Or via the UI in **VS Code**, **Cursor**, or **Antigravity**:

1. Open the Extensions view (`Cmd+Shift+X` / `Ctrl+Shift+X`).
2. Click `...` (Views and More Actions) → **Install from VSIX...**.
3. Choose `packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix`.

## First-Run Walkthrough

1. Open a project folder in your editor.
2. Run **GTM: Initialize Workspace** from the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`). This creates `.gtm/brand.yaml`, `.gtm/ignore`, `.gtm/out/`, and appends `.gtm/out/` to `.gitignore`.
3. Customize `.gtm/brand.yaml` (product name, audience, banned buzzwords, CTA).
4. Run **GTM: Generate Asset...**, select a goal (`Positioning Brief`, `Landing Page`, `Launch Kit`, `Outreach`, or `Release Note`), and enter optional founder notes.
5. Review the generated `.gtm/out/*.md` file in the side-by-side Markdown preview (or diff view when regenerating an existing asset).

## Commands

| Command ID              | Command Palette Title       | Behavior                                                                                                      |
| :---------------------- | :-------------------------- | :------------------------------------------------------------------------------------------------------------ |
| `gtm.initWorkspace`     | `GTM: Initialize Workspace` | Scaffolds `.gtm/brand.yaml`, `.gtm/ignore`, `.gtm/out/`, and updates `.gitignore`.                            |
| `gtm.generateAsset`     | `GTM: Generate Asset...`    | QuickPick goal selector + optional founder notes; writes `.gtm/out/*.md` and opens preview or diff view.      |
| `gtm.syncSinceLastTag`  | `GTM: Sync Since Last Tag`  | Reports non-ignored file changes since the latest git tag and stale `.gtm/out/*.md` artifacts in Output view. |
| `gtm.registerMcpServer` | `GTM: Register MCP Server`  | Merges a `gtm-sdk` server entry into `.vscode/mcp.json` or `.cursor/mcp.json` without clobbering others.      |

## MCP Server Registration

Running **GTM: Register MCP Server** detects whether `packages/mcp-server/dist/index.js` exists in the current workspace:

- If found, it writes `{ "command": "node", "args": ["<workspace>/packages/mcp-server/dist/index.js", "--cwd", "<workspace>"] }`.
- Otherwise, it writes `{ "command": "gtm", "args": ["serve", "--cwd", "<workspace>"] }` (requires `gtm` on your `PATH`).

Target file formats:

- **VS Code / Antigravity (`.vscode/mcp.json`):** uses the top-level `"servers"` key.
- **Cursor (`.cursor/mcp.json`):** uses the top-level `"mcpServers"` key.

## Privacy & Security

All scanning, pipeline execution, and claim verification run locally against your workspace root while enforcing `.gitignore`, `.gtm/ignore`, and mandatory security exclusions (`.env*`, `*.pem`, `*.key`, `secrets/**`, `node_modules/**`, `.git/**`). Symlinks and path traversals escaping the workspace root are blocked.

## Troubleshooting

- **"Open a workspace folder before..."**: Open a folder rather than a single standalone file.
- **MCP server won't start after registration**: Ensure `gtm` is installed globally on your `PATH`, or update `command`/`args` in `.vscode/mcp.json` (or `.cursor/mcp.json`) to point to `node /path/to/gtm-sdk/packages/mcp-server/dist/index.js --cwd <your-project>`.
- **No git diff available on sync**: Ensure the workspace is a git repository with at least one commit and tag (or create a tag such as `git tag v0.1.0`).

## License

See [LICENSE](./LICENSE) (PolyForm Noncommercial License 1.0.0).
