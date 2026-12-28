export type GoalName =
  "positioning-brief" | "landing-page" | "launch-kit" | "outreach" | "release-note";

export type StageId = "S1" | "S2" | "S3" | "S4" | "S5";

export interface GoalDefinition {
  id: GoalName;
  label: string;
  description: string;
  stages: readonly StageId[];
  scanMode: "full" | "diff";
  outputTemplate: string;
}

export const GOAL_DEFINITIONS: Record<GoalName, GoalDefinition> = {
  "positioning-brief": {
    id: "positioning-brief",
    label: "Positioning Brief",
    description:
      "Status-quo alternatives, switching forces, verified differentiators, and best-fit buyer.",
    stages: ["S1", "S2", "S5"],
    scanMode: "full",
    outputTemplate: "positioning-brief.md",
  },
  "landing-page": {
    id: "landing-page",
    label: "Landing Page",
    description:
      "Value-first hero, capability-to-outcome blocks, 3-step workflow, and objection FAQ.",
    stages: ["S1", "S2", "S3", "S5"],
    scanMode: "full",
    outputTemplate: "landing-page-copy.md",
  },
  "launch-kit": {
    id: "launch-kit",
    label: "Launch Kit",
    description:
      "Full bundle: positioning brief, pitch, landing page copy, awareness post, and outreach.",
    stages: ["S1", "S2", "S3", "S4", "S5"],
    scanMode: "full",
    outputTemplate: "launch-kit.md",
  },
  outreach: {
    id: "outreach",
    label: "Outreach",
    description: "Problem-led awareness post and concise direct outreach message under 100 words.",
    stages: ["S1", "S2", "S4", "S5"],
    scanMode: "full",
    outputTemplate: "outreach-messages.md",
  },
  "release-note": {
    id: "release-note",
    label: "Release Note",
    description: "Plain-English release summary derived from git diff since the last tag.",
    stages: ["S1", "S4", "S5"],
    scanMode: "diff",
    outputTemplate: "release-note-<tag>.md",
  },
};

export const GOAL_NAMES = [
  "positioning-brief",
  "landing-page",
  "launch-kit",
  "outreach",
  "release-note",
] as const satisfies readonly GoalName[];

export function isGoalName(value: string): value is GoalName {
  return Object.hasOwn(GOAL_DEFINITIONS, value);
}

export function getGoalDefinition(goal: GoalName): GoalDefinition {
  return GOAL_DEFINITIONS[goal];
}

export function sanitizeTagForFilename(tag: string): string {
  const cleaned = tag
    .trim()
    .replace(/\.\.+/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "");
  return cleaned.length > 0 ? cleaned.slice(0, 64) : "unreleased";
}

export function resolveOutputFilename(goal: GoalName, tag?: string | null): string {
  const def = GOAL_DEFINITIONS[goal];
  if (goal === "release-note") {
    return `release-note-${sanitizeTagForFilename(tag ?? "unreleased")}.md`;
  }
  return def.outputTemplate;
}
