import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { type IgnoreMatcher, normalizeRelativePosixPath } from "../config/ignore.js";
import type { GitDiffFileChange, GitDiffSummary } from "./types.js";

const execFileAsync = promisify(execFile);

const SAFE_GIT_REF_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/^~:-]*$/;

export function isValidGitRef(ref: string): boolean {
  return ref.length > 0 && ref.length <= 128 && SAFE_GIT_REF_RE.test(ref) && !ref.includes("..");
}

async function runGit(repoRoot: string, args: string[]): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd: repoRoot,
      maxBuffer: 2 * 1024 * 1024,
    });
    return stdout;
  } catch {
    return null;
  }
}

export async function getLatestTag(repoRoot: string): Promise<string | null> {
  const output = await runGit(repoRoot, ["describe", "--tags", "--abbrev=0"]);
  const tag = output?.trim();
  return tag && tag.length > 0 ? tag : null;
}

export async function getGitDiffSummary(
  repoRoot: string,
  matcher: IgnoreMatcher,
  requestedRef?: string,
): Promise<GitDiffSummary | null> {
  const insideRepo = await runGit(repoRoot, ["rev-parse", "--is-inside-work-tree"]);
  if (insideRepo?.trim() !== "true") {
    return null;
  }

  const latestTag = await getLatestTag(repoRoot);
  const sinceRef = requestedRef ?? latestTag ?? "HEAD~1";

  if (!isValidGitRef(sinceRef)) {
    throw new Error(`Invalid git reference: ${sinceRef}`);
  }

  const range = `${sinceRef}..HEAD`;
  const [nameStatusRaw, logRaw] = await Promise.all([
    runGit(repoRoot, ["diff", "--name-status", range]),
    runGit(repoRoot, ["log", "--oneline", "-n", "30", range]),
  ]);

  if (nameStatusRaw === null) {
    return null;
  }

  const changedFiles: GitDiffFileChange[] = [];
  for (const line of nameStatusRaw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const parts = trimmed.split(/\t+/);
    const status = parts[0] ?? "M";
    const filePathRaw = parts[parts.length - 1] ?? "";
    const filePath = normalizeRelativePosixPath(filePathRaw);
    if (!filePath || matcher.isIgnored(filePath, false)) {
      continue;
    }
    changedFiles.push({ status, filePath });
  }

  const commits = (logRaw ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let diffExcerpt = "";
  if (changedFiles.length > 0) {
    const allowedPaths = changedFiles.slice(0, 20).map((change) => change.filePath);
    const rawDiff = await runGit(repoRoot, ["diff", "--unified=1", range, "--", ...allowedPaths]);
    if (rawDiff) {
      diffExcerpt = rawDiff.slice(0, 4000);
    }
  }

  return {
    sinceRef,
    latestTag,
    commits,
    changedFiles,
    diffExcerpt,
  };
}
