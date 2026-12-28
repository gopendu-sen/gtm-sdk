import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterEach, describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.resolve(__dirname, "../../../tests/fixtures/sample-app");
const serverEntry = path.resolve(__dirname, "../dist/index.js");
const cliBin = path.resolve(__dirname, "../../cli/dist/index.js");

const tempDirs: string[] = [];

async function makeTempRepo(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gtm-mcp-test-"));
  tempDirs.push(dir);
  await cp(fixtureRoot, dir, { recursive: true });
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function extractText(result: unknown): string {
  const obj = result as { content?: { type?: string; text?: string }[] };
  return obj.content?.[0]?.text ?? "";
}

describe("@gtm-sdk/mcp-server", () => {
  it("exposes all 5 tools and 2 resources over stdio and handles errors cleanly", async () => {
    const repo = await makeTempRepo();
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [serverEntry, "--cwd", repo],
    });
    const client = new Client({ name: "gtm-test-client", version: "0.1.0" });

    try {
      await client.connect(transport);

      const toolsList = await client.listTools();
      const toolNames = toolsList.tools.map((t) => t.name).sort();
      expect(toolNames).toEqual([
        "gtm_get_config",
        "gtm_prepare_goal",
        "gtm_scan_repo",
        "gtm_verify_claims",
        "gtm_write_output",
      ]);

      const resourcesList = await client.listResources();
      const uris = resourcesList.resources.map((r) => r.uri).sort();
      expect(uris).toEqual(["gtm://brand-config", "gtm://latest-signals"]);

      // gtm_get_config
      const cfgResult = await client.callTool({ name: "gtm_get_config", arguments: {} });
      const cfgJson = JSON.parse(extractText(cfgResult)) as {
        exists: boolean;
        config: { product_name: string };
      };
      expect(cfgJson.exists).toBe(true);
      expect(cfgJson.config.product_name).toBe("LedgerPulse");

      // gtm_scan_repo
      const scanResult = await client.callTool({
        name: "gtm_scan_repo",
        arguments: { mode: "full" },
      });
      const scanText = extractText(scanResult);
      expect(scanText).not.toContain("SUPER_SECRET_DO_NOT_READ");
      const scanJson = JSON.parse(scanText) as { repoName: string; files: string[] };
      expect(scanJson.repoName).toBe("LedgerPulse");
      expect(scanJson.files).toContain("src/routes.ts");

      // gtm_prepare_goal
      const prepResult = await client.callTool({
        name: "gtm_prepare_goal",
        arguments: { goal: "launch-kit", notes: "Highlight webhook verification" },
      });
      const prepJson = JSON.parse(extractText(prepResult)) as {
        goal: string;
        stages: string[];
        rubrics: unknown[];
      };
      expect(prepJson.goal).toBe("launch-kit");
      expect(prepJson.stages).toEqual(["S1", "S2", "S3", "S4", "S5"]);
      expect(prepJson.rubrics.length).toBe(4);

      // gtm_verify_claims
      const verifyResult = await client.callTool({
        name: "gtm_verify_claims",
        arguments: {
          draftMarkdown:
            "- Reconciles Stripe invoice webhooks (`src/reconciler.ts#reconcileInvoices`).\n- Enterprise SSO included.\n- Runs 10x faster.",
        },
      });
      const verifyJson = JSON.parse(extractText(verifyResult)) as {
        summary: { verified: number; exaggerated: number; unsupported: number };
      };
      expect(verifyJson.summary.verified).toBe(1);
      expect(verifyJson.summary.exaggerated).toBe(1);
      expect(verifyJson.summary.unsupported).toBe(1);

      // gtm_write_output happy path
      const writeResult = await client.callTool({
        name: "gtm_write_output",
        arguments: { filename: "mcp-note.md", content: "# Verified\n" },
      });
      expect(JSON.parse(extractText(writeResult))).toEqual({
        writtenPath: ".gtm/out/mcp-note.md",
      });
      expect(await readFile(path.join(repo, ".gtm", "out", "mcp-note.md"), "utf8")).toBe(
        "# Verified\n",
      );

      // gtm_write_output rejects traversal without crashing
      const badWrite = await client.callTool({
        name: "gtm_write_output",
        arguments: { filename: "../escape.md", content: "bad" },
      });
      expect(badWrite.isError).toBe(true);

      // Malformed goal returns structured validation error without crashing
      const badGoal = await client.callTool({
        name: "gtm_prepare_goal",
        arguments: { goal: "not-a-goal" },
      });
      expect(badGoal.isError).toBe(true);
      expect(extractText(badGoal)).toContain("-32602");

      // Read both resources
      const brandRes = await client.readResource({ uri: "gtm://brand-config" });
      expect(brandRes.contents[0]?.text).toContain("LedgerPulse");

      const sigRes = await client.readResource({ uri: "gtm://latest-signals" });
      expect(sigRes.contents[0]?.text).toContain("src/reconciler.ts");
    } finally {
      await client.close();
    }
  });

  it("starts cleanly via `gtm serve` over stdio", async () => {
    const repo = await makeTempRepo();
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [cliBin, "serve", "--cwd", repo],
    });
    const client = new Client({ name: "gtm-cli-serve-test", version: "0.1.0" });

    try {
      await client.connect(transport);
      const tools = await client.listTools();
      expect(tools.tools.map((t) => t.name)).toContain("gtm_scan_repo");
    } finally {
      await client.close();
    }
  });
});
