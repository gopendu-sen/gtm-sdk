import path from "node:path";
import { loadBrandConfig } from "../config/loader.js";
import { loadIgnoreMatcher } from "../config/ignore.js";
import {
  extractDocSummary,
  extractPackageManifest,
  extractRoutesAndSymbols,
  synthesizeCapabilities,
  tokenizeTerms,
} from "./extractors.js";
import { getGitDiffSummary } from "./gitDiff.js";
import { safeReadTextFile, walkRepositoryFiles } from "./walker.js";
import type {
  DocSummary,
  PackageManifest,
  RouteSignal,
  ScanRepositoryOptions,
  SignalInventory,
  SymbolSignal,
} from "./types.js";

const MANIFEST_BASENAMES = new Set(["package.json", "pyproject.toml", "Cargo.toml", "go.mod"]);
const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".go"]);

function isDocPath(relativePath: string): boolean {
  const lower = relativePath.toLowerCase();
  return lower === "readme.md" || (lower.startsWith("docs/") && lower.endsWith(".md"));
}

export async function scanRepository(options: ScanRepositoryOptions): Promise<SignalInventory> {
  const repoRoot = path.resolve(options.repoRoot);
  const mode = options.mode ?? "full";
  const loadedConfig = await loadBrandConfig(repoRoot);
  const matcher = await loadIgnoreMatcher(repoRoot, [
    ...loadedConfig.config.ignore,
    ...(options.extraIgnore ?? []),
  ]);

  const docs: DocSummary[] = [];
  const manifests: PackageManifest[] = [];
  const routes: RouteSignal[] = [];
  const symbols: SymbolSignal[] = [];
  const files: string[] = [];
  let ignoredCount = 0;
  let gitDiff = null;

  if (mode === "diff") {
    gitDiff = await getGitDiffSummary(repoRoot, matcher, options.sinceRef);
    const candidateSet = new Set<string>(["README.md", "package.json"]);
    for (const change of gitDiff?.changedFiles ?? []) {
      if (change.status !== "D") {
        candidateSet.add(change.filePath);
      }
    }
    const candidates = [...candidateSet].sort();
    for (const rel of candidates) {
      if (matcher.isIgnored(rel, false)) {
        ignoredCount += 1;
        continue;
      }
      const content = await safeReadTextFile(repoRoot, rel, matcher, options.maxFileBytes);
      if (content === null) {
        continue;
      }
      files.push(rel);
      processScannedFile(rel, content, docs, manifests, routes, symbols);
    }
  } else {
    const walkResult = await walkRepositoryFiles({
      repoRoot,
      matcher,
      ...(options.maxFiles !== undefined ? { maxFiles: options.maxFiles } : {}),
      ...(options.maxFileBytes !== undefined ? { maxFileBytes: options.maxFileBytes } : {}),
    });
    ignoredCount = walkResult.ignoredCount;
    for (const walked of walkResult.files) {
      files.push(walked.relativePath);
      processScannedFile(walked.relativePath, walked.content, docs, manifests, routes, symbols);
    }
  }

  const capabilities = synthesizeCapabilities(docs, manifests, routes, symbols);

  const corpusParts: string[] = [
    ...files,
    ...docs.flatMap((doc) => [
      doc.title,
      doc.summary,
      ...doc.implementedItems,
      ...doc.constraintItems,
    ]),
    ...manifests.flatMap((m) => [
      m.name,
      m.description,
      ...m.dependencies,
      ...Object.keys(m.scripts),
    ]),
    ...routes.map((r) => `${r.method} ${r.path}`),
    ...symbols.map((s) => s.name),
    ...(gitDiff?.commits ?? []),
  ];

  const corpusTerms = tokenizeTerms(corpusParts.join(" "));
  const repoName =
    loadedConfig.config.product_name.trim() ||
    manifests.find((m) => m.filePath === "package.json")?.name ||
    path.basename(repoRoot);

  return {
    repoRoot,
    repoName,
    mode,
    scannedAt: new Date().toISOString(),
    files,
    ignoredCount,
    docs,
    manifests,
    routes,
    symbols,
    capabilities,
    corpusTerms,
    gitDiff,
  };
}

function processScannedFile(
  relativePath: string,
  content: string,
  docs: DocSummary[],
  manifests: PackageManifest[],
  routes: RouteSignal[],
  symbols: SymbolSignal[],
): void {
  const base = path.posix.basename(relativePath);
  const ext = path.posix.extname(relativePath).toLowerCase();

  if (isDocPath(relativePath)) {
    docs.push(extractDocSummary(relativePath, content));
  }
  if (MANIFEST_BASENAMES.has(base)) {
    const manifest = extractPackageManifest(relativePath, content);
    if (manifest) {
      manifests.push(manifest);
    }
  }
  if (CODE_EXTENSIONS.has(ext)) {
    const extracted = extractRoutesAndSymbols(relativePath, content);
    routes.push(...extracted.routes);
    symbols.push(...extracted.symbols);
  }
}
