export interface ToneReplacement {
  term: string;
  replacement: string;
  count: number;
}

export interface ToneGateResult {
  text: string;
  replacements: ToneReplacement[];
}

const DEFAULT_SUBSTITUTIONS: Record<string, string> = {
  revolutionary: "practical",
  "game-changing": "focused",
  "next-gen": "modern",
  seamless: "direct",
  synergy: "alignment",
  disruptive: "distinct",
  groundbreaking: "notable",
  "cutting-edge": "current",
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function applyToneGate(text: string, bannedBuzzwords: readonly string[]): ToneGateResult {
  let updated = text;
  const replacements: ToneReplacement[] = [];

  for (const rawTerm of bannedBuzzwords) {
    const term = rawTerm.trim();
    if (!term) {
      continue;
    }
    const pattern = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");
    const replacement = DEFAULT_SUBSTITUTIONS[term.toLowerCase()] ?? "clear";
    let count = 0;
    updated = updated.replace(pattern, () => {
      count += 1;
      return replacement;
    });
    if (count > 0) {
      replacements.push({ term, replacement, count });
    }
  }

  return { text: updated, replacements };
}
