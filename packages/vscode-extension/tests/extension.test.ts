import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  mergeMcpConfigJson,
  registerLocalMcpConfig,
  resolveMcpLaunchEntry,
} from "../src/mcpClient.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extensionPkgPath = path.resolve(__dirname, "../package.json");
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("vscode-extension manifest and mcp registration", () => {
  it("contributes all 4 required commands in package.json", async () => {
    const raw = await readFile(extensionPkgPath, "utf8");
    const manifest = JSON.parse(raw) as {
      main: string;
      contributes: { commands: { command: string; title: string }[] };
    };

    expect(manifest.main).toBe("./dist/extension.js");
    expect(manifest.contributes.commands.map((c) => c.command)).toEqual([
      "gtm.initWorkspace",
      "gtm.generateAsset",
      "gtm.syncSinceLastTag",
      "gtm.registerMcpServer",
    ]);
    expect(manifest.contributes.commands.map((c) => c.title)).toEqual([
      "GTM: Initialize Workspace",
      "GTM: Generate Asset...",
      "GTM: Sync Since Last Tag",
      "GTM: Register MCP Server",
    ]);
  });

  it("merges MCP entries without clobbering existing servers", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "gtm-vscode-test-"));
    tempDirs.push(dir);

    const vscodeMerged = JSON.parse(
      mergeMcpConfigJson(
        JSON.stringify({ servers: { existing: { command: "echo", args: ["ok"] } } }),
        "vscode",
        resolveMcpLaunchEntry(dir),
      ),
    ) as { servers: Record<string, { command: string; args: string[] }> };

    expect(vscodeMerged.servers.existing).toEqual({ command: "echo", args: ["ok"] });
    expect(vscodeMerged.servers["gtm-sdk"]?.command).toBe("gtm");

    const writtenPath = await registerLocalMcpConfig(dir, "cursor");
    const cursorConfig = JSON.parse(await readFile(writtenPath, "utf8")) as {
      mcpServers: Record<string, { command: string; args: string[] }>;
    };
    expect(writtenPath).toContain(path.join(".cursor", "mcp.json"));
    expect(cursorConfig.mcpServers["gtm-sdk"]?.args).toEqual(["serve", "--cwd", dir]);
  });
});
