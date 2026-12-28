import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  GOAL_NAMES,
  isPathWithinRoot,
  isRealPathWithinRoot,
  loadBrandConfig,
  prepareGoalPlan,
  scanRepository,
  verifyClaims,
  type SignalInventory,
} from "@gtm-sdk/core";

export interface McpState {
  repoRoot: string;
  latestSignals: SignalInventory | null;
}

function validateOutputFilename(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed || path.isAbsolute(trimmed)) {
    throw new Error(`Invalid output filename: ${filename}`);
  }
  const normalized = path.posix.normalize(trimmed.replaceAll("\\", "/"));
  if (normalized.includes("/") || normalized.startsWith("..") || !normalized.endsWith(".md")) {
    throw new Error(`Output filename must be a simple .md basename inside .gtm/out/: ${filename}`);
  }
  return normalized;
}

async function writeSafeOutput(
  repoRoot: string,
  filename: string,
  content: string,
): Promise<string> {
  const root = path.resolve(repoRoot);
  const safeName = validateOutputFilename(filename);
  const outDir = path.join(root, ".gtm", "out");
  if (!isPathWithinRoot(root, outDir)) {
    throw new Error("Refusing to write outside repository root.");
  }
  await mkdir(outDir, { recursive: true });
  const targetPath = path.join(outDir, safeName);
  if (!(await isRealPathWithinRoot(root, targetPath))) {
    throw new Error(`Refusing to write outside repository root: ${safeName}`);
  }
  await writeFile(targetPath, content, "utf8");
  return path.posix.join(".gtm", "out", safeName);
}

function toJsonResult(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function toErrorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: message,
      },
    ],
  };
}

export function registerGtmTools(server: McpServer, state: McpState): void {
  server.registerTool(
    "gtm_scan_repo",
    {
      title: "Scan Repository",
      description:
        "Scans repository files, docs, manifests, routes, and exported symbols (respecting .gtm/ignore) and returns structured capability signals with citations.",
      inputSchema: {
        mode: z.enum(["full", "diff"]).optional(),
        sinceRef: z.string().min(1).optional(),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
      },
    },
    async ({ mode, sinceRef }) => {
      try {
        const signals = await scanRepository({
          repoRoot: state.repoRoot,
          ...(mode !== undefined ? { mode } : {}),
          ...(sinceRef !== undefined ? { sinceRef } : {}),
        });
        state.latestSignals = signals;
        return toJsonResult(signals);
      } catch (error) {
        return toErrorResult(error);
      }
    },
  );

  server.registerTool(
    "gtm_get_config",
    {
      title: "Get Brand Config",
      description: "Loads .gtm/brand.yaml or returns defaults when absent.",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        const loaded = await loadBrandConfig(state.repoRoot);
        return toJsonResult(loaded);
      } catch (error) {
        return toErrorResult(error);
      }
    },
  );

  server.registerTool(
    "gtm_prepare_goal",
    {
      title: "Prepare GTM Goal",
      description:
        "Returns the internal stage plan, embedded copyright-safe rubrics, brand config, and repository signals needed to execute a GTM goal.",
      inputSchema: {
        goal: z.enum(GOAL_NAMES),
        notes: z.string().optional(),
        sinceRef: z.string().min(1).optional(),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
      },
    },
    async ({ goal, notes, sinceRef }) => {
      try {
        const plan = await prepareGoalPlan({
          repoRoot: state.repoRoot,
          goal,
          ...(notes !== undefined ? { notes } : {}),
          ...(sinceRef !== undefined ? { sinceRef } : {}),
        });
        state.latestSignals = plan.signals;
        return toJsonResult(plan);
      } catch (error) {
        return toErrorResult(error);
      }
    },
  );

  server.registerTool(
    "gtm_verify_claims",
    {
      title: "Verify Claims",
      description:
        "Cross-checks claims in draft Markdown against indexed repository citations and flags Exaggerated or Unsupported claims.",
      inputSchema: {
        draftMarkdown: z.string().min(1),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
      },
    },
    async ({ draftMarkdown }) => {
      try {
        const signals = state.latestSignals ?? (await scanRepository({ repoRoot: state.repoRoot }));
        state.latestSignals = signals;
        const result = verifyClaims(draftMarkdown, signals);
        return toJsonResult(result);
      } catch (error) {
        return toErrorResult(error);
      }
    },
  );

  server.registerTool(
    "gtm_write_output",
    {
      title: "Write GTM Output",
      description:
        "Writes an approved Markdown output artifact strictly inside .gtm/out/ for local diff review.",
      inputSchema: {
        filename: z.string().min(1),
        content: z.string(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async ({ filename, content }) => {
      try {
        const writtenPath = await writeSafeOutput(state.repoRoot, filename, content);
        return toJsonResult({ writtenPath });
      } catch (error) {
        return toErrorResult(error);
      }
    },
  );
}
