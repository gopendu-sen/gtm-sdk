export { scanRepository } from "./scanner.js";
export {
  extractDocSummary,
  extractPackageManifest,
  extractRoutesAndSymbols,
  synthesizeCapabilities,
  tokenizeTerms,
} from "./extractors.js";
export { getGitDiffSummary, getLatestTag, isValidGitRef } from "./gitDiff.js";
export { safeReadTextFile, walkRepositoryFiles } from "./walker.js";
export type {
  CapabilitySignal,
  Citation,
  DocSummary,
  GitDiffFileChange,
  GitDiffSummary,
  PackageManifest,
  RouteSignal,
  ScanMode,
  ScanRepositoryOptions,
  SignalInventory,
  SymbolKind,
  SymbolSignal,
} from "./types.js";
