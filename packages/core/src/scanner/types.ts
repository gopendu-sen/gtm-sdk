export type ScanMode = "full" | "diff";

export interface Citation {
  filePath: string;
  symbol?: string;
  line?: number;
}

export interface DocSummary {
  filePath: string;
  title: string;
  summary: string;
  headings: string[];
  implementedItems: string[];
  plannedItems: string[];
  constraintItems: string[];
}

export interface PackageManifest {
  filePath: string;
  kind: "npm" | "python" | "rust" | "go";
  name: string;
  version: string;
  description: string;
  scripts: Record<string, string>;
  dependencies: string[];
  devDependencies: string[];
}

export interface RouteSignal {
  method: string;
  path: string;
  filePath: string;
  line: number;
}

export type SymbolKind = "function" | "class" | "const" | "interface" | "type" | "enum" | "schema";

export interface SymbolSignal {
  name: string;
  kind: SymbolKind;
  filePath: string;
  line: number;
}

export interface CapabilitySignal {
  statement: string;
  status: "implemented" | "planned" | "constraint";
  citations: Citation[];
}

export interface GitDiffFileChange {
  status: string;
  filePath: string;
}

export interface GitDiffSummary {
  sinceRef: string;
  latestTag: string | null;
  commits: string[];
  changedFiles: GitDiffFileChange[];
  diffExcerpt: string;
}

export interface SignalInventory {
  repoRoot: string;
  repoName: string;
  mode: ScanMode;
  scannedAt: string;
  files: string[];
  ignoredCount: number;
  docs: DocSummary[];
  manifests: PackageManifest[];
  routes: RouteSignal[];
  symbols: SymbolSignal[];
  capabilities: {
    implemented: CapabilitySignal[];
    planned: CapabilitySignal[];
    constraints: CapabilitySignal[];
  };
  corpusTerms: string[];
  gitDiff: GitDiffSummary | null;
}

export interface ScanRepositoryOptions {
  repoRoot: string;
  mode?: ScanMode;
  sinceRef?: string;
  extraIgnore?: readonly string[];
  maxFiles?: number;
  maxFileBytes?: number;
}
