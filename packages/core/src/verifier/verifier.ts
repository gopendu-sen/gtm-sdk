import type { SignalInventory } from "../scanner/types.js";

export type ClaimStatus = "Verified" | "Exaggerated" | "Unsupported";

export interface VerifiedClaim {
  claim: string;
  status: ClaimStatus;
  filePath?: string;
  symbol?: string;
  note: string;
  rewritten?: string;
}

export interface VerificationResult {
  claims: VerifiedClaim[];
  summary: {
    verified: number;
    exaggerated: number;
    unsupported: number;
  };
}

const EXAGGERATED_PATTERNS: readonly { pattern: RegExp; reason: string }[] = [
  {
    pattern: /\b\d+(?:\.\d+)?x\s+(?:faster|cheaper|better|more|less|speedup)\b/i,
    reason: "Unverified speed or cost multiplier",
  },
  {
    pattern:
      /\b\d+(?:\.\d+)?%\s+(?:faster|cheaper|better|reduction|increase|uptime|accuracy|savings)\b/i,
    reason: "Unverified percentage metric",
  },
  {
    pattern:
      /\b(?:100%\s+(?:reliable|accurate|uptime|automated|bug-free|guaranteed)|zero[- ]downtime|zero[- ]bug|instantaneous|guaranteed\s+roi)\b/i,
    reason: "Absolute guarantee not backed by repository evidence",
  },
  {
    pattern:
      /\b(?:best-in-class|#1|number\s+one|industry-leading|world(?:'|’)s\s+first|unmatched)\b/i,
    reason: "Superlative ranking claim cannot be verified from source code",
  },
];

const UNBUILT_RISK_PHRASES: readonly { label: string; pattern: RegExp; term: string }[] = [
  {
    label: "Enterprise SSO",
    pattern: /\b(?:enterprise\s+sso|saml\s*2?(?:\.0)?|scim)\b/i,
    term: "sso",
  },
  { label: "SOC 2 compliance", pattern: /\bsoc\s*2\b/i, term: "soc2" },
  { label: "HIPAA compliance", pattern: /\bhipaa\b/i, term: "hipaa" },
  { label: "ISO 27001", pattern: /\biso\s*27001\b/i, term: "27001" },
  { label: "multi-region failover", pattern: /\bmulti[- ]region\b/i, term: "multi-region" },
  { label: "GraphQL API", pattern: /\bgraphql\b/i, term: "graphql" },
  { label: "Kubernetes operator", pattern: /\bkubernetes\b/i, term: "kubernetes" },
  { label: "GDPR certification", pattern: /\bgdpr\s+certified\b/i, term: "gdpr" },
  { label: "real-time AI copilot", pattern: /\bai\s+copilot\b/i, term: "copilot" },
];

const BACKTICK_PATH_RE =
  /`([A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|md|json|yaml|yml|toml)|README\.md|package\.json|pyproject\.toml|Cargo\.toml|go\.mod)(?:#([A-Za-z_]\w*))?`/g;

const ROUTE_REF_RE = /`?(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?(\/api\/[A-Za-z0-9_./:-]+)`?/gi;

const COMMON_STOP_WORDS = new Set([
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
  "will",
  "you",
  "they",
  "their",
  "when",
  "what",
  "how",
  "why",
  "where",
  "who",
  "uses",
  "use",
  "using",
  "built",
  "includes",
  "included",
  "supports",
  "support",
  "provides",
  "provide",
  "offers",
  "offer",
  "local",
  "product",
  "team",
  "teams",
  "tool",
  "tools",
  "feature",
  "features",
]);

function normalizeLineText(raw: string): string {
  return raw
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .trim();
}

function tokenizeClaim(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, " ")
        .split(/\s+/)
        .filter((token) => token.length >= 4 && !COMMON_STOP_WORDS.has(token)),
    ),
  ];
}

function buildEvidenceText(signals: SignalInventory): string {
  const parts: string[] = [
    ...signals.files,
    ...signals.docs.flatMap((d) => [
      d.title,
      d.summary,
      ...d.implementedItems,
      ...d.constraintItems,
    ]),
    ...signals.manifests.flatMap((m) => [m.name, m.description, ...m.dependencies]),
    ...signals.routes.map((r) => `${r.method} ${r.path}`),
    ...signals.symbols.map((s) => s.name),
    ...(signals.gitDiff?.commits ?? []),
  ];
  return parts.join("\n").toLowerCase();
}

function rewriteExaggeratedClaim(claim: string): string {
  let updated = claim;
  for (const { pattern } of EXAGGERATED_PATTERNS) {
    updated = updated.replace(new RegExp(pattern.source, "gi"), "[unverified claim removed]");
  }
  return updated
    .replace(
      /\[unverified claim removed\](?:\s+\[unverified claim removed\])+/gi,
      "[unverified claim removed]",
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractCandidateLines(draftMarkdown: string): string[] {
  const lines = draftMarkdown.split(/\r?\n/);
  const candidates: string[] = [];
  let inCodeFence = false;
  let inVerificationSection = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) {
      continue;
    }
    if (/^#{1,6}\s+Claim Verification/i.test(trimmed)) {
      inVerificationSection = true;
      continue;
    }
    if (inVerificationSection && /^#{1,6}\s+/.test(trimmed)) {
      inVerificationSection = false;
    }
    if (
      inVerificationSection ||
      !trimmed ||
      trimmed.startsWith("#") ||
      trimmed.startsWith("|") ||
      trimmed.startsWith("---") ||
      trimmed.startsWith(">")
    ) {
      continue;
    }

    const cleaned = normalizeLineText(trimmed);
    if (cleaned.length < 12) {
      continue;
    }
    // Skip pure metadata/prompt labels like "Audience: ..." when short
    if (/^(?:Primary CTA|Category|Audience|Product|Goal|Stages|Tone|Version):/i.test(cleaned)) {
      continue;
    }
    candidates.push(cleaned);
  }

  return candidates;
}

function findMatchingCitation(
  claim: string,
  signals: SignalInventory,
): { filePath: string; symbol?: string; score: number } | null {
  const lowerClaim = claim.toLowerCase();

  // 1. Exact backticked file/symbol references
  for (const match of claim.matchAll(BACKTICK_PATH_RE)) {
    const filePath = match[1];
    const symbol = match[2];
    if (filePath && signals.files.includes(filePath)) {
      if (!symbol) {
        return { filePath, score: 10 };
      }
      const symFound = signals.symbols.find((s) => s.filePath === filePath && s.name === symbol);
      if (symFound) {
        return { filePath, symbol: symFound.name, score: 12 };
      }
    }
  }

  // 2. Route references
  for (const route of signals.routes) {
    if (lowerClaim.includes(route.path.toLowerCase())) {
      return {
        filePath: route.filePath,
        symbol: `${route.method} ${route.path}`,
        score: 10,
      };
    }
  }

  // 3. Exported symbol names
  for (const sym of signals.symbols) {
    if (sym.name.length >= 4 && claim.includes(sym.name)) {
      return { filePath: sym.filePath, symbol: sym.name, score: 9 };
    }
  }

  // 4. Overlap with implemented capability statements
  const claimTokens = tokenizeClaim(claim);
  if (claimTokens.length === 0) {
    return null;
  }

  let best: { filePath: string; symbol?: string; score: number } | null = null;
  for (const cap of signals.capabilities.implemented) {
    const capTokens = new Set(tokenizeClaim(cap.statement));
    let overlap = 0;
    for (const token of claimTokens) {
      if (capTokens.has(token)) {
        overlap += 1;
      }
    }
    const citation = cap.citations[0];
    if (overlap >= 2 && citation && (!best || overlap > best.score)) {
      best = {
        filePath: citation.filePath,
        ...(citation.symbol !== undefined ? { symbol: citation.symbol } : {}),
        score: overlap,
      };
    }
  }

  // 5. Overlap with doc summaries or manifests
  if (!best) {
    for (const doc of signals.docs) {
      const docTokens = new Set(tokenizeClaim(`${doc.title} ${doc.summary}`));
      let overlap = 0;
      for (const token of claimTokens) {
        if (docTokens.has(token)) {
          overlap += 1;
        }
      }
      if (overlap >= 2 && (!best || overlap > best.score)) {
        best = { filePath: doc.filePath, score: overlap };
      }
    }
  }

  return best;
}

export function verifyClaims(draftMarkdown: string, signals: SignalInventory): VerificationResult {
  const candidates = extractCandidateLines(draftMarkdown);
  const evidenceText = buildEvidenceText(signals);
  const fileSet = new Set(signals.files);
  const routeSet = new Set(signals.routes.map((r) => r.path.toLowerCase()));
  const claims: VerifiedClaim[] = [];

  for (const claim of candidates) {
    const lowerClaim = claim.toLowerCase();

    // Check explicit exaggeration patterns first (unless verbatim in repo docs)
    const exaggeration = EXAGGERATED_PATTERNS.find(
      ({ pattern }) =>
        pattern.test(claim) &&
        !evidenceText.includes(claim.match(pattern)?.[0]?.toLowerCase() ?? "___none___"),
    );
    if (exaggeration) {
      const citation = findMatchingCitation(claim, signals);
      claims.push({
        claim,
        status: "Exaggerated",
        ...(citation ? { filePath: citation.filePath } : {}),
        ...(citation?.symbol ? { symbol: citation.symbol } : {}),
        note: exaggeration.reason,
        rewritten: rewriteExaggeratedClaim(claim),
      });
      continue;
    }

    // Check explicit backticked paths that don't exist
    const missingPath = [...claim.matchAll(BACKTICK_PATH_RE)].find(
      (match) => match[1] && !fileSet.has(match[1]),
    );
    if (missingPath?.[1]) {
      claims.push({
        claim,
        status: "Unsupported",
        note: `Cited file '${missingPath[1]}' was not found in scanned repository inventory`,
      });
      continue;
    }

    // Check explicit API route references that don't exist
    const missingRoute = [...claim.matchAll(ROUTE_REF_RE)].find(
      (match) => match[1] && !routeSet.has(match[1].toLowerCase()),
    );
    if (missingRoute?.[1]) {
      claims.push({
        claim,
        status: "Unsupported",
        note: `Cited route '${missingRoute[1]}' was not found in scanned route signals`,
      });
      continue;
    }

    // Check high-risk unbuilt capabilities (e.g. Enterprise SSO, SOC 2)
    const unbuiltPhrase = UNBUILT_RISK_PHRASES.find(
      ({ pattern, term }) => pattern.test(claim) && !evidenceText.includes(term),
    );
    if (unbuiltPhrase) {
      claims.push({
        claim,
        status: "Unsupported",
        note: `Claim references '${unbuiltPhrase.label}' with no matching evidence in repository`,
      });
      continue;
    }

    // Check if claim presents a planned item as already shipped
    const claimTokens = tokenizeClaim(claim);
    const plannedHit = signals.capabilities.planned.find((item) => {
      const plannedTokens = new Set(tokenizeClaim(item.statement));
      let overlap = 0;
      for (const token of claimTokens) {
        if (plannedTokens.has(token)) {
          overlap += 1;
        }
      }
      return overlap >= 2 && !/\b(planned|roadmap|upcoming|not yet|future)\b/i.test(lowerClaim);
    });
    if (plannedHit) {
      const citation = plannedHit.citations[0];
      claims.push({
        claim,
        status: "Exaggerated",
        ...(citation ? { filePath: citation.filePath } : {}),
        note: "Item appears under planned/roadmap notes rather than implemented capabilities",
        rewritten: `${claim.replace(/\.$/, "")} (planned; not yet implemented).`,
      });
      continue;
    }

    // Check matching implemented evidence
    const match = findMatchingCitation(claim, signals);
    if (match) {
      claims.push({
        claim,
        status: "Verified",
        filePath: match.filePath,
        ...(match.symbol ? { symbol: match.symbol } : {}),
        note: match.symbol
          ? `Matched symbol '${match.symbol}' in ${match.filePath}`
          : `Matched evidence in ${match.filePath}`,
      });
      continue;
    }

    // Also allow explicit constraint citations if matched against constraint docs
    const constraintHit = signals.capabilities.constraints.find((item) => {
      const constraintTokens = new Set(tokenizeClaim(item.statement));
      let overlap = 0;
      for (const token of claimTokens) {
        if (constraintTokens.has(token)) {
          overlap += 1;
        }
      }
      return overlap >= 2;
    });
    if (constraintHit && constraintHit.citations[0]) {
      claims.push({
        claim,
        status: "Verified",
        filePath: constraintHit.citations[0].filePath,
        note: `Matched documented constraint in ${constraintHit.citations[0].filePath}`,
      });
      continue;
    }

    claims.push({
      claim,
      status: "Unsupported",
      note: "No matching file, route, symbol, or documented capability found in repository",
    });
  }

  const summary = {
    verified: claims.filter((c) => c.status === "Verified").length,
    exaggerated: claims.filter((c) => c.status === "Exaggerated").length,
    unsupported: claims.filter((c) => c.status === "Unsupported").length,
  };

  return { claims, summary };
}

function escapeTableCell(value: string): string {
  return value.replaceAll("|", "\\|").replace(/\s+/g, " ").trim();
}

export function renderVerificationTable(result: VerificationResult): string {
  const lines = [
    "## Claim Verification",
    "",
    `Summary: ${result.summary.verified} Verified, ${result.summary.exaggerated} Exaggerated, ${result.summary.unsupported} Unsupported.`,
    "",
    "| Claim | Status | Citation | Note |",
    "| :--- | :--- | :--- | :--- |",
  ];

  for (const item of result.claims) {
    const citation = item.filePath
      ? item.symbol
        ? `\`${item.filePath}#${item.symbol}\``
        : `\`${item.filePath}\``
      : "—";
    lines.push(
      `| ${escapeTableCell(item.claim.slice(0, 90))} | ${item.status} | ${escapeTableCell(citation)} | ${escapeTableCell(item.note)} |`,
    );
  }

  return lines.join("\n");
}

export function applyVerificationToDraft(
  draftMarkdown: string,
  result: VerificationResult,
): string {
  const claimMap = new Map<string, VerifiedClaim>();
  for (const item of result.claims) {
    claimMap.set(item.claim, item);
  }

  const outputLines: string[] = [];
  let inCodeFence = false;

  for (const raw of draftMarkdown.split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      outputLines.push(raw);
      continue;
    }
    if (inCodeFence) {
      outputLines.push(raw);
      continue;
    }
    const normalized = normalizeLineText(trimmed);
    const verdict = claimMap.get(normalized);
    if (!verdict || verdict.status === "Verified") {
      outputLines.push(raw);
      continue;
    }
    if (verdict.status === "Exaggerated" && verdict.rewritten) {
      const prefix = /^(\s*(?:[-*+]|\d+\.)\s+)/.exec(raw)?.[1] ?? "";
      outputLines.push(`${prefix}${verdict.rewritten}`);
      continue;
    }
    // Unsupported claims are stripped from the deliverable body.
  }

  const cleanedBody = outputLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `${cleanedBody}\n\n---\n\n${renderVerificationTable(result)}\n`;
}
