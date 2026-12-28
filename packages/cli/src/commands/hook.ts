import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const HOOK_MARKER = "# gtm-sdk-managed-hook";

export interface HookResult {
  action: "install" | "remove";
  hookPath: string;
  changed: boolean;
  message: string;
}

function buildPostTagHookScript(): string {
  return [
    "#!/usr/bin/env sh",
    HOOK_MARKER,
    "# Optional reminder installed by `gtm hook install`. Safe to remove with `gtm hook remove`.",
    'echo "[gtm] New tag detected. Run \\"gtm sync\\" or \\"gtm run release-note\\" to update positioning assets."',
    "",
  ].join("\n");
}

function resolveHooksDir(cwd: string): string {
  const gitDir = path.join(path.resolve(cwd), ".git");
  if (!existsSync(gitDir)) {
    throw new Error("No .git directory found. Run this command inside a git repository.");
  }
  return path.join(gitDir, "hooks");
}

export async function installHook(cwd: string): Promise<HookResult> {
  const hooksDir = resolveHooksDir(cwd);
  await mkdir(hooksDir, { recursive: true });
  const hookPath = path.join(hooksDir, "post-tag");

  if (existsSync(hookPath)) {
    const existing = await readFile(hookPath, "utf8");
    if (existing.includes(HOOK_MARKER)) {
      return {
        action: "install",
        hookPath,
        changed: false,
        message: "post-tag reminder hook is already installed.",
      };
    }
    throw new Error(
      `Existing unmanaged post-tag hook found at ${hookPath}. Add the gtm reminder manually instead of overwriting.`,
    );
  }

  await writeFile(hookPath, buildPostTagHookScript(), "utf8");
  await chmod(hookPath, 0o755);
  return {
    action: "install",
    hookPath,
    changed: true,
    message: `Installed post-tag reminder hook at ${hookPath}.`,
  };
}

export async function removeHook(cwd: string): Promise<HookResult> {
  const hooksDir = resolveHooksDir(cwd);
  const hookPath = path.join(hooksDir, "post-tag");

  if (!existsSync(hookPath)) {
    return {
      action: "remove",
      hookPath,
      changed: false,
      message: "No post-tag hook found.",
    };
  }

  const existing = await readFile(hookPath, "utf8");
  if (!existing.includes(HOOK_MARKER)) {
    throw new Error(
      `Refusing to remove unmanaged post-tag hook at ${hookPath} (missing ${HOOK_MARKER} marker).`,
    );
  }

  await rm(hookPath);
  return {
    action: "remove",
    hookPath,
    changed: true,
    message: `Removed post-tag reminder hook at ${hookPath}.`,
  };
}
