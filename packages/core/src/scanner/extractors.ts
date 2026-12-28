import path from "node:path";
import type {
  CapabilitySignal,
  DocSummary,
  PackageManifest,
  RouteSignal,
  SymbolKind,
  SymbolSignal,
} from "./types.js";

const PLANNED_HEADING_RE = /\b(planned|roadmap|upcoming|future|todo|next steps|not yet)\b/i;
const CONSTRAINT_HEADING_RE =
  /\b(constraints?|limitations?|non-goals?|requirements?|prerequisites?|does not)\b/i;
const IMPLEMENTED_HEADING_RE =
  /\b(features?|capabilities|implemented|what it does|highlights|overview|api|commands?)\b/i;

export function extractDocSummary(filePath: string, content: string): DocSummary {
  const lines = content.split(/\r?\n/);
  const headings: string[] = [];
  const implementedItems: string[] = [];
  const plannedItems: string[] = [];
  const constraintItems: string[] = [];
  const introLines: string[] = [];

  let title = path.posix.basename(filePath, path.posix.extname(filePath));
  let sectionKind: "intro" | "implemented" | "planned" | "constraint" | "other" = "intro";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("```") || line.startsWith("<!--")) {
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1]?.length ?? 1;
      const headingText = (headingMatch[2] ?? "").trim();
      headings.push(headingText);
      if (level === 1 && title === path.posix.basename(filePath, path.posix.extname(filePath))) {
        title = headingText;
        sectionKind = "intro";
      } else if (PLANNED_HEADING_RE.test(headingText)) {
        sectionKind = "planned";
      } else if (CONSTRAINT_HEADING_RE.test(headingText)) {
        sectionKind = "constraint";
      } else if (IMPLEMENTED_HEADING_RE.test(headingText)) {
        sectionKind = "implemented";
      } else {
        sectionKind = "other";
      }
      continue;
    }

    const bulletMatch = /^[-*+]\s+(.+)$/.exec(line);
    if (bulletMatch) {
      const item = (bulletMatch[1] ?? "").replace(/\*\*([^*]+)\*\*/g, "$1").trim();
      if (item.length < 4) {
        continue;
      }
      if (sectionKind === "planned" || /\bplanned\b/i.test(item)) {
        plannedItems.push(item);
      } else if (
        sectionKind === "constraint" ||
        /\b(does not|cannot|requires?|only supports?)\b/i.test(item)
      ) {
        constraintItems.push(item);
      } else {
        implementedItems.push(item);
      }
      continue;
    }

    if (introLines.length < 3 && !line.startsWith("|") && !line.startsWith(">")) {
      introLines.push(line);
    }
  }

  return {
    filePath,
    title,
    summary: introLines.join(" ").slice(0, 400),
    headings,
    implementedItems,
    plannedItems,
    constraintItems,
  };
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every((v) => typeof v === "string");
}

function extractNpmManifest(filePath: string, content: string): PackageManifest | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  const name =
    typeof obj.name === "string" ? obj.name : path.posix.basename(path.dirname(filePath));
  const version = typeof obj.version === "string" ? obj.version : "";
  const description = typeof obj.description === "string" ? obj.description : "";
  const scripts = isStringRecord(obj.scripts) ? obj.scripts : {};
  const deps =
    typeof obj.dependencies === "object" && obj.dependencies !== null
      ? Object.keys(obj.dependencies)
      : [];
  const devDeps =
    typeof obj.devDependencies === "object" && obj.devDependencies !== null
      ? Object.keys(obj.devDependencies)
      : [];

  return {
    filePath,
    kind: "npm",
    name,
    version,
    description,
    scripts,
    dependencies: deps.sort(),
    devDependencies: devDeps.sort(),
  };
}

function extractPyprojectManifest(filePath: string, content: string): PackageManifest {
  const nameMatch = /^\s*name\s*=\s*["']([^"']+)["']/m.exec(content);
  const versionMatch = /^\s*version\s*=\s*["']([^"']+)["']/m.exec(content);
  const descMatch = /^\s*description\s*=\s*["']([^"']+)["']/m.exec(content);
  const depsBlock = /^\s*dependencies\s*=\s*\[([\s\S]*?)\]/m.exec(content);
  const dependencies: string[] = [];
  if (depsBlock?.[1]) {
    const depMatches = depsBlock[1].matchAll(/["']([A-Za-z0-9_.-]+)/g);
    for (const m of depMatches) {
      if (m[1]) {
        dependencies.push(m[1]);
      }
    }
  }

  return {
    filePath,
    kind: "python",
    name: nameMatch?.[1] ?? "",
    version: versionMatch?.[1] ?? "",
    description: descMatch?.[1] ?? "",
    scripts: {},
    dependencies: dependencies.sort(),
    devDependencies: [],
  };
}

function extractCargoManifest(filePath: string, content: string): PackageManifest {
  const nameMatch = /^\s*name\s*=\s*["']([^"']+)["']/m.exec(content);
  const versionMatch = /^\s*version\s*=\s*["']([^"']+)["']/m.exec(content);
  const descMatch = /^\s*description\s*=\s*["']([^"']+)["']/m.exec(content);
  const depsSection = /\[dependencies\]([\s\S]*?)(?:\n\[|$)/.exec(content);
  const dependencies: string[] = [];
  if (depsSection?.[1]) {
    for (const line of depsSection[1].split(/\r?\n/)) {
      const m = /^\s*([A-Za-z0-9_-]+)\s*=/.exec(line);
      if (m?.[1]) {
        dependencies.push(m[1]);
      }
    }
  }

  return {
    filePath,
    kind: "rust",
    name: nameMatch?.[1] ?? "",
    version: versionMatch?.[1] ?? "",
    description: descMatch?.[1] ?? "",
    scripts: {},
    dependencies: dependencies.sort(),
    devDependencies: [],
  };
}

function extractGoManifest(filePath: string, content: string): PackageManifest {
  const moduleMatch = /^module\s+(\S+)/m.exec(content);
  const dependencies: string[] = [];
  const requireMatches = content.matchAll(/^(?:require\s+)?\s*([a-z0-9.-]+\/[^\s]+)\s+v[\d.]+/gm);
  for (const m of requireMatches) {
    if (m[1]) {
      dependencies.push(m[1]);
    }
  }
  return {
    filePath,
    kind: "go",
    name: moduleMatch?.[1] ?? "",
    version: "",
    description: "",
    scripts: {},
    dependencies: [...new Set(dependencies)].sort(),
    devDependencies: [],
  };
}

export function extractPackageManifest(filePath: string, content: string): PackageManifest | null {
  const base = path.posix.basename(filePath);
  if (base === "package.json") {
    return extractNpmManifest(filePath, content);
  }
  if (base === "pyproject.toml") {
    return extractPyprojectManifest(filePath, content);
  }
  if (base === "Cargo.toml") {
    return extractCargoManifest(filePath, content);
  }
  if (base === "go.mod") {
    return extractGoManifest(filePath, content);
  }
  return null;
}

const JS_ROUTE_RE =
  /\b(?:app|router|server|fastify|api)\.(get|post|put|patch|delete|options|head|all)\(\s*["'`](\/[^"'`]*)["'`]/gi;
const PY_ROUTE_RE =
  /@(?:app|router|bp)\.(get|post|put|patch|delete|route)\(\s*["'](\/[^"']*)["']/gi;
const NEXT_ROUTE_EXPORT_RE = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g;

const TS_SYMBOL_PATTERNS: { kind: SymbolKind; regex: RegExp }[] = [
  { kind: "function", regex: /^export\s+(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_]\w*)/ },
  { kind: "class", regex: /^export\s+(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_]\w*)/ },
  { kind: "interface", regex: /^export\s+interface\s+([A-Za-z_]\w*)/ },
  { kind: "type", regex: /^export\s+type\s+([A-Za-z_]\w*)/ },
  { kind: "enum", regex: /^export\s+(?:const\s+)?enum\s+([A-Za-z_]\w*)/ },
  { kind: "const", regex: /^export\s+const\s+([A-Za-z_]\w*)/ },
];

export function extractRoutesAndSymbols(
  filePath: string,
  content: string,
): { routes: RouteSignal[]; symbols: SymbolSignal[] } {
  const ext = path.posix.extname(filePath).toLowerCase();
  const routes: RouteSignal[] = [];
  const symbols: SymbolSignal[] = [];
  const lines = content.split(/\r?\n/);

  const isJsTs = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"].includes(ext);
  const isPython = ext === ".py";
  const isGo = ext === ".go";
  const isNextRouteFile = /(?:^|\/)app\/(.+)\/route\.(?:ts|js|tsx|jsx)$/.exec(filePath);

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();
    const lineNum = i + 1;

    if (isJsTs) {
      for (const match of rawLine.matchAll(JS_ROUTE_RE)) {
        const method = (match[1] ?? "GET").toUpperCase();
        const routePath = match[2] ?? "/";
        routes.push({ method, path: routePath, filePath, line: lineNum });
      }
      if (isNextRouteFile) {
        const derivedPath = `/${isNextRouteFile[1]}`;
        for (const match of rawLine.matchAll(NEXT_ROUTE_EXPORT_RE)) {
          routes.push({
            method: (match[1] ?? "GET").toUpperCase(),
            path: derivedPath,
            filePath,
            line: lineNum,
          });
        }
      }
      for (const pattern of TS_SYMBOL_PATTERNS) {
        const match = pattern.regex.exec(trimmed);
        if (match?.[1]) {
          const isSchema = pattern.kind === "const" && /\bz\.object\b/.test(rawLine);
          symbols.push({
            name: match[1],
            kind: isSchema ? "schema" : pattern.kind,
            filePath,
            line: lineNum,
          });
          break;
        }
      }
    } else if (isPython) {
      for (const match of rawLine.matchAll(PY_ROUTE_RE)) {
        const method = (match[1] ?? "GET").toUpperCase();
        const routePath = match[2] ?? "/";
        routes.push({ method, path: routePath, filePath, line: lineNum });
      }
      const pyDef = /^(?:async\s+)?def\s+([A-Za-z][A-Za-z0-9_]*)\s*\(/.exec(rawLine);
      if (pyDef?.[1]) {
        symbols.push({ name: pyDef[1], kind: "function", filePath, line: lineNum });
      }
      const pyClass = /^class\s+([A-Za-z][A-Za-z0-9_]*)\b/.exec(rawLine);
      if (pyClass?.[1]) {
        symbols.push({ name: pyClass[1], kind: "class", filePath, line: lineNum });
      }
    } else if (isGo) {
      const goFunc = /^func\s+(?:\([^)]+\)\s+)?([A-Z][A-Za-z0-9_]*)\s*\(/.exec(rawLine);
      if (goFunc?.[1]) {
        symbols.push({ name: goFunc[1], kind: "function", filePath, line: lineNum });
      }
      const goType = /^type\s+([A-Z][A-Za-z0-9_]*)\s+/.exec(rawLine);
      if (goType?.[1]) {
        symbols.push({ name: goType[1], kind: "type", filePath, line: lineNum });
      }
    }
  }

  return { routes, symbols };
}

export function synthesizeCapabilities(
  docs: DocSummary[],
  manifests: PackageManifest[],
  routes: RouteSignal[],
  symbols: SymbolSignal[],
): {
  implemented: CapabilitySignal[];
  planned: CapabilitySignal[];
  constraints: CapabilitySignal[];
} {
  const implemented: CapabilitySignal[] = [];
  const planned: CapabilitySignal[] = [];
  const constraints: CapabilitySignal[] = [];

  for (const doc of docs) {
    for (const item of doc.implementedItems) {
      implemented.push({
        statement: item,
        status: "implemented",
        citations: [{ filePath: doc.filePath }],
      });
    }
    for (const item of doc.plannedItems) {
      planned.push({
        statement: item,
        status: "planned",
        citations: [{ filePath: doc.filePath }],
      });
    }
    for (const item of doc.constraintItems) {
      constraints.push({
        statement: item,
        status: "constraint",
        citations: [{ filePath: doc.filePath }],
      });
    }
  }

  for (const route of routes) {
    implemented.push({
      statement: `Exposes ${route.method} ${route.path} endpoint`,
      status: "implemented",
      citations: [
        { filePath: route.filePath, symbol: `${route.method} ${route.path}`, line: route.line },
      ],
    });
  }

  for (const sym of symbols) {
    if (sym.kind === "schema") {
      implemented.push({
        statement: `Defines validation schema ${sym.name}`,
        status: "implemented",
        citations: [{ filePath: sym.filePath, symbol: sym.name, line: sym.line }],
      });
    } else if (sym.kind === "function" || sym.kind === "class") {
      implemented.push({
        statement: `Exports ${sym.kind} ${sym.name}`,
        status: "implemented",
        citations: [{ filePath: sym.filePath, symbol: sym.name, line: sym.line }],
      });
    }
  }

  for (const manifest of manifests) {
    if (manifest.description) {
      implemented.push({
        statement: manifest.description,
        status: "implemented",
        citations: [{ filePath: manifest.filePath }],
      });
    }
  }

  return { implemented, planned, constraints };
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "your",
  "our",
  "are",
  "was",
  "not",
  "but",
  "can",
  "all",
  "has",
  "have",
  "its",
  "any",
  "per",
  "via",
]);

export function tokenizeTerms(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
  return [...new Set(words)];
}
