#!/usr/bin/env node
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerGtmResources } from "./resources.js";
import { registerGtmTools, type McpState } from "./tools.js";

export { registerGtmResources, BRAND_CONFIG_URI, LATEST_SIGNALS_URI } from "./resources.js";
export { registerGtmTools, type McpState } from "./tools.js";

export function createGtmMcpServer(repoRoot: string): McpServer {
  const server = new McpServer({
    name: "gtm-sdk",
    version: "0.1.0",
  });

  const state: McpState = {
    repoRoot: path.resolve(repoRoot),
    latestSignals: null,
  };

  registerGtmTools(server, state);
  registerGtmResources(server, state);
  return server;
}

function parseCwdArg(argv: string[]): string {
  const idx = argv.indexOf("--cwd");
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(argv[idx + 1] as string);
  }
  return process.cwd();
}

export async function startStdioServer(repoRoot: string): Promise<void> {
  const server = createGtmMcpServer(repoRoot);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  (process.argv[1].endsWith("/dist/index.js") || process.argv[1].endsWith("/gtm-mcp"));

if (isEntrypoint) {
  const repoRoot = parseCwdArg(process.argv.slice(2));
  startStdioServer(repoRoot).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Fatal MCP server error: ${message}\n`);
    process.exitCode = 1;
  });
}
