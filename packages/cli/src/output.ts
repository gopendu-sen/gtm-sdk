import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { isPathWithinRoot, isRealPathWithinRoot } from "@gtm-sdk/core";

export function assertSafeOutputFilename(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed || path.isAbsolute(trimmed)) {
    throw new Error(`Invalid output filename: ${filename}`);
  }
  const normalized = path.posix.normalize(trimmed.replaceAll("\\", "/"));
  if (normalized.includes("/") || normalized.startsWith("..") || !normalized.endsWith(".md")) {
    throw new Error(`Output filename must be a simple .md basename: ${filename}`);
  }
  return normalized;
}

export async function writeGtmOutput(
  repoRoot: string,
  filename: string,
  content: string,
): Promise<string> {
  const root = path.resolve(repoRoot);
  const safeName = assertSafeOutputFilename(filename);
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
  return targetPath;
}
