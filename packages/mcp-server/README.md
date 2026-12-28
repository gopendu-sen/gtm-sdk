# `@gtm-sdk/mcp-server`

Local `stdio` Model Context Protocol (MCP) server for the GTM Positioning Engine. Keeps all repository reads and `.gtm/out/` writes strictly on the user's machine.

## Install & Run

From this monorepo:

```bash
pnpm install --frozen-lockfile
pnpm -r build

# Start over stdio for a target repository
node packages/mcp-server/dist/index.js --cwd /path/to/your-app
```

Or via `@gtm-sdk/cli`:

```bash
gtm serve --cwd /path/to/your-app
```

## Client Configuration

- **VS Code / Antigravity (`.vscode/mcp.json`):** use top-level `"servers"` key.
- **Cursor (`.cursor/mcp.json`):** use top-level `"mcpServers"` key.
- **Claude Code:**
  ```bash
  claude mcp add gtm-sdk -- node /path/to/gtm-sdk/packages/mcp-server/dist/index.js --cwd /path/to/your-app
  ```

## Tools & Resources

- `gtm_scan_repo` (read-only): `{ mode?: "full" | "diff", sinceRef?: string }`
- `gtm_get_config` (read-only): `{}`
- `gtm_prepare_goal` (read-only): `{ goal, notes?, sinceRef? }`
- `gtm_verify_claims` (read-only): `{ draftMarkdown }`
- `gtm_write_output` (`.gtm/out/` only): `{ filename, content }`
- Resources: `gtm://brand-config`, `gtm://latest-signals`

`stdout` is reserved exclusively for MCP JSON-RPC messages.

## Tests

```bash
pnpm --filter @gtm-sdk/mcp-server test
```

See the root [README.md](../../README.md) for full configuration and troubleshooting.
