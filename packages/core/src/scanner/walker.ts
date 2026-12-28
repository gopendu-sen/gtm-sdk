import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  isRealPathWithinRoot,
  normalizeRelativePosixPath,
  type IgnoreMatcher,
} from "../config/ignore.js";

export interface WalkOptions {
  repoRoot: string;
  matcher: IgnoreMatcher;
  maxFiles?: number;
  maxFileBytes?: number;
}

export interface WalkedFile {
  relativePath: string;
  content: string;
}

export interface WalkResult {
  files: WalkedFile[];
  ignoredCount: number;
}

const DEFAULT_MAX_FILES = 500;
const DEFAULT_MAX_FILE_BYTES = 256 * 1024;

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".vsix",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".mp3",
  ".mp4",
  ".mov",
  ".wasm",
  ".bin",
  ".exe",
  ".dylib",
  ".so",
  ".sqlite",
  ".db",
]);

function isProbablyBinary(relativePath: string, buffer: Buffer): boolean {
  const ext = path.posix.extname(relativePath).toLowerCase();
  if (BINARY_EXTENSIONS.has(ext)) {
    return true;
  }
  const checkLength = Math.min(buffer.length, 1024);
  for (let i = 0; i < checkLength; i += 1) {
    if (buffer[i] === 0) {
      return true;
    }
  }
  return false;
}

export async function safeReadTextFile(
  repoRoot: string,
  relativePath: string,
  matcher: IgnoreMatcher,
  maxFileBytes = DEFAULT_MAX_FILE_BYTES,
): Promise<string | null> {
  const cleanRel = normalizeRelativePosixPath(relativePath);
  if (cleanRel === "" || matcher.isIgnored(cleanRel, false)) {
    return null;
  }
  const fullPath = path.join(repoRoot, cleanRel);
  if (!(await isRealPathWithinRoot(repoRoot, fullPath))) {
    return null;
  }
  let stat;
  try {
    stat = await lstat(fullPath);
  } catch {
    return null;
  }
  if (!stat.isFile() && !stat.isSymbolicLink()) {
    return null;
  }
  if (stat.size > maxFileBytes) {
    return null;
  }
  const buffer = await readFile(fullPath);
  if (isProbablyBinary(cleanRel, buffer)) {
    return null;
  }
  return buffer.toString("utf8");
}

export async function walkRepositoryFiles(options: WalkOptions): Promise<WalkResult> {
  const root = path.resolve(options.repoRoot);
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const files: WalkedFile[] = [];
  let ignoredCount = 0;

  async function visit(dirPath: string): Promise<void> {
    if (files.length >= maxFiles) {
      return;
    }
    let entries;
    try {
      entries = await readdir(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (files.length >= maxFiles) {
        return;
      }
      const fullPath = path.join(dirPath, entry.name);
      const rawRel = path.relative(root, fullPath);
      const rel = normalizeRelativePosixPath(rawRel);
      const isDir = entry.isDirectory();

      if (options.matcher.isIgnored(rel, isDir)) {
        ignoredCount += 1;
        continue;
      }

      if (entry.isSymbolicLink()) {
        if (!(await isRealPathWithinRoot(root, fullPath))) {
          ignoredCount += 1;
          continue;
        }
        // Skip symlinked directories to avoid cycles.
        let targetStat;
        try {
          targetStat = await lstat(fullPath);
        } catch {
          continue;
        }
        if (targetStat.isDirectory()) {
          continue;
        }
      }

      if (isDir) {
        await visit(fullPath);
        continue;
      }

      if (!entry.isFile() && !entry.isSymbolicLink()) {
        continue;
      }

      const content = await safeReadTextFile(root, rel, options.matcher, maxFileBytes);
      if (content !== null) {
        files.push({ relativePath: rel, content });
      }
    }
  }

  await visit(root);
  return { files, ignoredCount };
}
