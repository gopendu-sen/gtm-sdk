import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import * as vscode from "vscode";
import {
  BRAND_CONFIG_RELATIVE_PATH,
  GOAL_DEFINITIONS,
  GOAL_NAMES,
  GTM_IGNORE_RELATIVE_PATH,
  createDefaultBrandConfig,
  isPathWithinRoot,
  isRealPathWithinRoot,
  renderDefaultIgnoreFile,
  runGoalPipeline,
  scanRepository,
  serializeBrandConfig,
  type GoalName,
} from "@gtm-sdk/core";
import { registerLocalMcpConfig, type McpTargetEditor } from "./mcpClient.js";

function getWorkspaceRoot(): string | null {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder ? folder.uri.fsPath : null;
}

async function initWorkspaceFiles(workspaceRoot: string): Promise<string[]> {
  const created: string[] = [];
  const outDir = path.join(workspaceRoot, ".gtm", "out");
  await mkdir(outDir, { recursive: true });

  const brandPath = path.join(workspaceRoot, BRAND_CONFIG_RELATIVE_PATH);
  if (!existsSync(brandPath)) {
    const content = serializeBrandConfig(createDefaultBrandConfig(path.basename(workspaceRoot)));
    await writeFile(brandPath, content, "utf8");
    created.push(BRAND_CONFIG_RELATIVE_PATH);
  }

  const ignorePath = path.join(workspaceRoot, GTM_IGNORE_RELATIVE_PATH);
  if (!existsSync(ignorePath)) {
    await writeFile(ignorePath, renderDefaultIgnoreFile(), "utf8");
    created.push(GTM_IGNORE_RELATIVE_PATH);
  }

  const gitignorePath = path.join(workspaceRoot, ".gitignore");
  const current = existsSync(gitignorePath) ? await readFile(gitignorePath, "utf8") : "";
  const hasEntry = current
    .split(/\r?\n/)
    .some((line) => line.trim() === ".gtm/out/" || line.trim() === ".gtm/out");
  if (!hasEntry) {
    const prefix = current.length === 0 ? "" : current.endsWith("\n") ? current : `${current}\n`;
    await writeFile(gitignorePath, `${prefix}.gtm/out/\n`, "utf8");
    created.push(".gitignore (.gtm/out/)");
  }

  return created;
}

async function writeSafeArtifact(
  workspaceRoot: string,
  filename: string,
  content: string,
): Promise<{ outputPath: string; previousContent: string | null }> {
  const outDir = path.join(workspaceRoot, ".gtm", "out");
  if (!isPathWithinRoot(workspaceRoot, outDir)) {
    throw new Error("Refusing to write outside workspace root.");
  }
  await mkdir(outDir, { recursive: true });
  const targetPath = path.join(outDir, path.basename(filename));
  if (!(await isRealPathWithinRoot(workspaceRoot, targetPath))) {
    throw new Error(`Refusing to write outside workspace root: ${filename}`);
  }
  const previousContent = existsSync(targetPath) ? await readFile(targetPath, "utf8") : null;
  await writeFile(targetPath, content, "utf8");
  return { outputPath: targetPath, previousContent };
}

export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("GTM Positioning Engine");

  const initCmd = vscode.commands.registerCommand("gtm.initWorkspace", async () => {
    const root = getWorkspaceRoot();
    if (!root) {
      void vscode.window.showErrorMessage("Open a workspace folder before initializing GTM.");
      return;
    }
    try {
      const created = await initWorkspaceFiles(root);
      const message =
        created.length > 0
          ? `GTM workspace initialized (${created.join(", ")}).`
          : "GTM workspace is already initialized.";
      void vscode.window.showInformationMessage(message);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`GTM initialization failed: ${message}`);
    }
  });

  const generateCmd = vscode.commands.registerCommand("gtm.generateAsset", async () => {
    const root = getWorkspaceRoot();
    if (!root) {
      void vscode.window.showErrorMessage("Open a workspace folder before generating GTM assets.");
      return;
    }

    const picked = await vscode.window.showQuickPick(
      GOAL_NAMES.map((goal) => ({
        label: GOAL_DEFINITIONS[goal].label,
        description: goal,
        detail: GOAL_DEFINITIONS[goal].description,
        goal,
      })),
      { placeHolder: "Select a GTM asset to generate locally" },
    );
    if (!picked) {
      return;
    }

    const notes = await vscode.window.showInputBox({
      prompt: "Optional founder notes (leave blank to skip)",
      placeHolder: "e.g., Focus on self-hosted billing teams",
    });

    try {
      const goal: GoalName = picked.goal;
      const result = await runGoalPipeline({
        repoRoot: root,
        goal,
        ...(notes !== undefined ? { notes } : {}),
      });
      const { outputPath, previousContent } = await writeSafeArtifact(
        root,
        result.outputFilename,
        result.markdown,
      );
      const outputUri = vscode.Uri.file(outputPath);

      if (previousContent !== null) {
        const previousUri = await vscode.workspace.openTextDocument({
          language: "markdown",
          content: previousContent,
        });
        await vscode.commands.executeCommand(
          "vscode.diff",
          previousUri.uri,
          outputUri,
          `GTM Diff: ${result.outputFilename}`,
        );
      } else {
        await vscode.commands.executeCommand("markdown.showPreviewToSide", outputUri);
      }

      void vscode.window.showInformationMessage(
        `Generated ${result.outputFilename} (${result.verification.summary.verified} Verified, ${result.verification.summary.exaggerated} Exaggerated, ${result.verification.summary.unsupported} Unsupported).`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`GTM generation failed: ${message}`);
    }
  });

  const syncCmd = vscode.commands.registerCommand("gtm.syncSinceLastTag", async () => {
    const root = getWorkspaceRoot();
    if (!root) {
      void vscode.window.showErrorMessage("Open a workspace folder before syncing GTM signals.");
      return;
    }
    try {
      const signals = await scanRepository({ repoRoot: root, mode: "diff" });
      outputChannel.clear();
      if (!signals.gitDiff) {
        outputChannel.appendLine("No git diff available in this workspace.");
        outputChannel.show(true);
        void vscode.window.showInformationMessage("No git diff available in this workspace.");
        return;
      }

      const changedPaths = signals.gitDiff.changedFiles.map((c) => c.filePath);
      outputChannel.appendLine(
        `Baseline: ${signals.gitDiff.sinceRef} (latest tag: ${signals.gitDiff.latestTag ?? "none"})`,
      );
      outputChannel.appendLine(`Changed non-ignored files: ${changedPaths.length}`);
      for (const file of changedPaths) {
        outputChannel.appendLine(`  - ${file}`);
      }

      const outDir = path.join(root, ".gtm", "out");
      let staleCount = 0;
      if (existsSync(outDir) && changedPaths.length > 0) {
        const artifacts = await readdir(outDir);
        for (const name of artifacts.filter((f) => f.endsWith(".md")).sort()) {
          const text = await readFile(path.join(outDir, name), "utf8");
          const matched = changedPaths.filter((p) => text.includes(p));
          if (matched.length > 0) {
            staleCount += 1;
            outputChannel.appendLine(`Stale artifact: .gtm/out/${name} (${matched.join(", ")})`);
          }
        }
      }

      outputChannel.show(true);
      void vscode.window.showInformationMessage(
        `GTM sync complete: ${changedPaths.length} changed file(s), ${staleCount} stale artifact(s).`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`GTM sync failed: ${message}`);
    }
  });

  const registerMcpCmd = vscode.commands.registerCommand("gtm.registerMcpServer", async () => {
    const root = getWorkspaceRoot();
    if (!root) {
      void vscode.window.showErrorMessage("Open a workspace folder before registering MCP.");
      return;
    }

    const picked = await vscode.window.showQuickPick(
      [
        {
          label: "VS Code / Antigravity (.vscode/mcp.json)",
          target: "vscode" as McpTargetEditor,
        },
        {
          label: "Cursor (.cursor/mcp.json)",
          target: "cursor" as McpTargetEditor,
        },
      ],
      { placeHolder: "Choose where to register the local @gtm-sdk/mcp-server config" },
    );
    if (!picked) {
      return;
    }

    try {
      const configPath = await registerLocalMcpConfig(root, picked.target);
      void vscode.window.showInformationMessage(`Registered local MCP server in ${configPath}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`Failed to register MCP server: ${message}`);
    }
  });

  context.subscriptions.push(outputChannel, initCmd, generateCmd, syncCmd, registerMcpCmd);
}

export function deactivate(): void {
  // No background processes to tear down.
}
