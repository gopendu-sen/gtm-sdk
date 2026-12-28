import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type McpTargetEditor = "vscode" | "cursor";

export interface McpServerEntry {
  command: string;
  args: string[];
}

export interface McpConfigFile {
  servers?: Record<string, McpServerEntry>;
  mcpServers?: Record<string, McpServerEntry>;
  [key: string]: unknown;
}

export function resolveMcpLaunchEntry(workspaceRoot: string): McpServerEntry {
  const localServerDist = path.join(workspaceRoot, "packages", "mcp-server", "dist", "index.js");
  if (existsSync(localServerDist)) {
    return {
      command: "node",
      args: [localServerDist, "--cwd", workspaceRoot],
    };
  }
  return {
    command: "gtm",
    args: ["serve", "--cwd", workspaceRoot],
  };
}

export function getMcpConfigPath(workspaceRoot: string, target: McpTargetEditor): string {
  return target === "cursor"
    ? path.join(workspaceRoot, ".cursor", "mcp.json")
    : path.join(workspaceRoot, ".vscode", "mcp.json");
}

export function mergeMcpConfigJson(
  existingRaw: string | null,
  target: McpTargetEditor,
  entry: McpServerEntry,
): string {
  let parsed: McpConfigFile = {};
  if (existingRaw && existingRaw.trim().length > 0) {
    const candidate: unknown = JSON.parse(existingRaw);
    if (typeof candidate === "object" && candidate !== null && !Array.isArray(candidate)) {
      parsed = candidate as McpConfigFile;
    } else {
      throw new Error("Existing MCP config file must contain a JSON object.");
    }
  }

  const key = target === "cursor" ? "mcpServers" : "servers";
  const currentMap =
    typeof parsed[key] === "object" && parsed[key] !== null && !Array.isArray(parsed[key])
      ? (parsed[key] as Record<string, McpServerEntry>)
      : {};

  parsed[key] = {
    ...currentMap,
    "gtm-sdk": entry,
  };

  return `${JSON.stringify(parsed, null, 2)}\n`;
}

export async function registerLocalMcpConfig(
  workspaceRoot: string,
  target: McpTargetEditor,
): Promise<string> {
  const configPath = getMcpConfigPath(workspaceRoot, target);
  await mkdir(path.dirname(configPath), { recursive: true });
  const existingRaw = existsSync(configPath) ? await readFile(configPath, "utf8") : null;
  const entry = resolveMcpLaunchEntry(workspaceRoot);
  const updated = mergeMcpConfigJson(existingRaw, target, entry);
  await writeFile(configPath, updated, "utf8");
  return configPath;
}
