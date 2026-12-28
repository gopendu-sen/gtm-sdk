import { readFile, realpath } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import ignore, { type Ignore } from "ignore";
import { MANDATORY_SECURITY_IGNORE_PATTERNS } from "./schema.js";

export const GTM_IGNORE_RELATIVE_PATH = path.posix.join(".gtm", "ignore");

export interface IgnoreMatcher {
  readonly patterns: readonly string[];
  readonly securityPatterns: readonly string[];
  isIgnored(relativePath: string, isDirectory?: boolean): boolean;
}

export function parseIgnoreLines(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

export function normalizeRelativePosixPath(inputPath: string): string {
  const withPosixSep = inputPath.replaceAll("\\", "/");
  const normalized = path.posix.normalize(withPosixSep);
  return normalized.replace(/^\.\//, "").replace(/^\/+/, "");
}

export function isPathWithinRoot(rootDir: string, targetPath: string): boolean {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

export async function isRealPathWithinRoot(rootDir: string, targetPath: string): Promise<boolean> {
  if (!isPathWithinRoot(rootDir, targetPath)) {
    return false;
  }
  if (!existsSync(targetPath) || !existsSync(rootDir)) {
    return true;
  }
  const [realRoot, realTarget] = await Promise.all([realpath(rootDir), realpath(targetPath)]);
  return isPathWithinRoot(realRoot, realTarget);
}

export function createIgnoreMatcher(
  userPatterns: readonly string[] = [],
  securityPatterns: readonly string[] = MANDATORY_SECURITY_IGNORE_PATTERNS,
): IgnoreMatcher {
  const userMatcher: Ignore = ignore().add([...userPatterns]);
  const securityMatcher: Ignore = ignore().add([...securityPatterns]);

  // Also explicitly block sensitive basenames and directory segments even if nested or negated.
  const isIgnored = (relativePath: string, isDirectory = false): boolean => {
    const clean = normalizeRelativePosixPath(relativePath);
    if (clean === "" || clean === ".") {
      return false;
    }
    if (clean.startsWith("..")) {
      return true;
    }
    const candidate = isDirectory && !clean.endsWith("/") ? `${clean}/` : clean;
    if (securityMatcher.ignores(candidate)) {
      return true;
    }
    const segments = clean.split("/").filter(Boolean);
    const basename = segments[segments.length - 1] ?? "";
    if (
      basename === ".env" ||
      basename.startsWith(".env.") ||
      /^\.env[a-zA-Z0-9_-]*$/.test(basename) ||
      basename.endsWith(".pem") ||
      basename.endsWith(".key") ||
      basename.endsWith(".p12") ||
      basename.endsWith(".pfx") ||
      basename === "id_rsa" ||
      basename === "id_ed25519" ||
      basename === "secrets.yaml" ||
      basename === "secrets.yml" ||
      basename === "secrets.json" ||
      segments.includes("secrets") ||
      segments.includes("node_modules") ||
      segments.includes(".git")
    ) {
      return true;
    }
    return userMatcher.ignores(candidate);
  };

  return {
    patterns: [...userPatterns],
    securityPatterns: [...securityPatterns],
    isIgnored,
  };
}

export async function loadIgnoreMatcher(
  repoRoot: string,
  extraPatterns: readonly string[] = [],
): Promise<IgnoreMatcher> {
  const root = path.resolve(repoRoot);
  const collected: string[] = [];

  for (const relFile of [".gitignore", GTM_IGNORE_RELATIVE_PATH]) {
    const fullPath = path.join(root, relFile);
    if (existsSync(fullPath) && (await isRealPathWithinRoot(root, fullPath))) {
      const content = await readFile(fullPath, "utf8");
      collected.push(...parseIgnoreLines(content));
    }
  }

  collected.push(...extraPatterns);
  return createIgnoreMatcher(collected);
}
