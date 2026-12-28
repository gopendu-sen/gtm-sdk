#!/usr/bin/env node
import { Command } from "commander";
import { GOAL_NAMES } from "@gtm-sdk/core";
import { installHook, removeHook } from "./commands/hook.js";
import { runInit } from "./commands/init.js";
import { runGoalCommand } from "./commands/run.js";
import { runServeCommand } from "./commands/serve.js";
import { runSyncCommand } from "./commands/sync.js";

export function createCliProgram(): Command {
  const program = new Command();

  program.name("gtm").description("Local-first, black-box GTM positioning CLI").version("0.1.0");

  program
    .command("init")
    .description("Scaffold .gtm/brand.yaml, .gtm/ignore, and add .gtm/out/ to .gitignore")
    .option("-f, --force", "Overwrite existing .gtm config files", false)
    .option("-n, --name <productName>", "Initial product name for .gtm/brand.yaml")
    .option("--cwd <dir>", "Target repository directory", process.cwd())
    .action(async (opts: { force: boolean; name?: string; cwd: string }) => {
      const result = await runInit({
        cwd: opts.cwd,
        force: opts.force,
        ...(opts.name !== undefined ? { name: opts.name } : {}),
      });
      if (result.created.length > 0) {
        process.stdout.write(`Created: ${result.created.join(", ")}\n`);
      }
      if (result.skipped.length > 0) {
        process.stdout.write(`Kept existing: ${result.skipped.join(", ")}\n`);
      }
      if (result.gitignoreUpdated) {
        process.stdout.write("Updated .gitignore to ignore .gtm/out/\n");
      }
    });

  program
    .command("run [goal]")
    .description(`Execute a local GTM goal (${GOAL_NAMES.join(", ")})`)
    .option("--notes <text>", "Optional founder notes")
    .option("--since <ref>", "Git ref baseline for release-note mode")
    .option("--cwd <dir>", "Target repository directory", process.cwd())
    .option("--stdout", "Print generated Markdown to stdout after saving", false)
    .action(
      async (
        goal: string | undefined,
        opts: { notes?: string; since?: string; cwd: string; stdout: boolean },
      ) => {
        const result = await runGoalCommand({
          cwd: opts.cwd,
          ...(goal !== undefined ? { goal } : {}),
          ...(opts.notes !== undefined ? { notes: opts.notes } : {}),
          ...(opts.since !== undefined ? { since: opts.since } : {}),
          stdout: opts.stdout,
        });
        process.stdout.write(
          [
            `Goal: ${result.goal}`,
            `Stages: ${result.stages.join(" -> ")}`,
            `Output: ${result.outputPath}`,
            `Verification: ${result.verification.summary.verified} Verified, ${result.verification.summary.exaggerated} Exaggerated, ${result.verification.summary.unsupported} Unsupported`,
            `Tone replacements: ${result.toneReplacements.reduce((sum, r) => sum + r.count, 0)}`,
          ].join("\n") + "\n",
        );
        if (opts.stdout) {
          process.stdout.write(`\n${result.markdown}\n`);
        }
      },
    );

  program
    .command("sync")
    .description("Diff non-ignored changes since the last git tag and flag stale .gtm/out/ copy")
    .option("--since <ref>", "Git ref baseline (defaults to latest tag)")
    .option("--cwd <dir>", "Target repository directory", process.cwd())
    .action(async (opts: { since?: string; cwd: string }) => {
      const result = await runSyncCommand({
        cwd: opts.cwd,
        ...(opts.since !== undefined ? { since: opts.since } : {}),
      });
      process.stdout.write(`${result.summaryLines.join("\n")}\n`);
    });

  const hookCmd = program.command("hook").description("Manage optional git post-tag reminder hook");

  hookCmd
    .command("install")
    .description("Install an optional git post-tag reminder hook")
    .option("--cwd <dir>", "Target repository directory", process.cwd())
    .action(async (opts: { cwd: string }) => {
      const result = await installHook(opts.cwd);
      process.stdout.write(`${result.message}\n`);
    });

  hookCmd
    .command("remove")
    .description("Remove the gtm-managed git post-tag reminder hook")
    .option("--cwd <dir>", "Target repository directory", process.cwd())
    .action(async (opts: { cwd: string }) => {
      const result = await removeHook(opts.cwd);
      process.stdout.write(`${result.message}\n`);
    });

  program
    .command("serve")
    .description("Start @gtm-sdk/mcp-server over stdio")
    .option("--cwd <dir>", "Target repository directory", process.cwd())
    .action(async (opts: { cwd: string }) => {
      const code = await runServeCommand(opts.cwd);
      process.exitCode = code;
    });

  return program;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  (process.argv[1].endsWith("/dist/index.js") || process.argv[1].endsWith("/gtm"));

if (isEntrypoint) {
  createCliProgram()
    .parseAsync(process.argv)
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      process.exitCode = 1;
    });
}
