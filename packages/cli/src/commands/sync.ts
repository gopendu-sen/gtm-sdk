import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { scanRepository, type GitDiffSummary } from "@gtm-sdk/core";

export interface SyncOptions {
  cwd: string;
  since?: string;
}

export interface StaleArtifact {
  filePath: string;
  matchedChangedFiles: string[];
}

export interface SyncResult {
  gitDiff: GitDiffSummary | null;
  staleArtifacts: StaleArtifact[];
  summaryLines: string[];
}

export async function runSyncCommand(options: SyncOptions): Promise<SyncResult> {
  const repoRoot = path.resolve(options.cwd);
  const signals = await scanRepository({
    repoRoot,
    mode: "diff",
    ...(options.since !== undefined ? { sinceRef: options.since } : {}),
  });

  const gitDiff = signals.gitDiff;
  const staleArtifacts: StaleArtifact[] = [];
  const outDir = path.join(repoRoot, ".gtm", "out");

  if (gitDiff && gitDiff.changedFiles.length > 0 && existsSync(outDir)) {
    const entries = await readdir(outDir);
    const changedPaths = gitDiff.changedFiles.map((c) => c.filePath);

    for (const entry of entries.sort()) {
      if (!entry.endsWith(".md")) {
        continue;
      }
      const artifactPath = path.join(outDir, entry);
      const text = await readFile(artifactPath, "utf8");
      const matched = changedPaths.filter((changed) => text.includes(changed));
      if (matched.length > 0) {
        staleArtifacts.push({
          filePath: path.posix.join(".gtm", "out", entry),
          matchedChangedFiles: matched,
        });
      }
    }
  }

  const summaryLines: string[] = [];
  if (!gitDiff) {
    summaryLines.push("No git diff available (not a git repository or no reachable base ref).");
  } else {
    summaryLines.push(
      `Diff baseline: ${gitDiff.sinceRef} (latest tag: ${gitDiff.latestTag ?? "none"})`,
    );
    summaryLines.push(`Commits since baseline: ${gitDiff.commits.length}`);
    summaryLines.push(`Changed non-ignored files: ${gitDiff.changedFiles.length}`);
    for (const change of gitDiff.changedFiles.slice(0, 15)) {
      summaryLines.push(`  ${change.status}\t${change.filePath}`);
    }
    if (staleArtifacts.length > 0) {
      summaryLines.push("Potentially stale artifacts in .gtm/out/:");
      for (const stale of staleArtifacts) {
        summaryLines.push(
          `  ${stale.filePath} (references: ${stale.matchedChangedFiles.join(", ")})`,
        );
      }
      summaryLines.push(`Suggested refresh: gtm run release-note --since ${gitDiff.sinceRef}`);
    } else if (gitDiff.changedFiles.length > 0) {
      summaryLines.push(
        `No stale references found in .gtm/out/. To draft updates: gtm run release-note --since ${gitDiff.sinceRef}`,
      );
    }
  }

  return { gitDiff, staleArtifacts, summaryLines };
}
