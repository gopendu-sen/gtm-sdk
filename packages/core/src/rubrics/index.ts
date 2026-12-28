export interface RubricDefinition {
  id:
    | "task-progress-and-switching-forces"
    | "market-framing"
    | "concise-narrative-arc"
    | "revenue-stages";
  title: string;
  summary: string;
  dimensions: readonly {
    name: string;
    guidance: string;
  }[];
  guardrails: readonly string[];
}

export const TASK_PROGRESS_RUBRIC: RubricDefinition = {
  id: "task-progress-and-switching-forces",
  title: "Task Progress & Switching Forces",
  summary:
    "Analyze the concrete work a buyer wants completed, what they use today, and the forces that push them toward or away from switching.",
  dimensions: [
    {
      name: "Status-Quo Alternatives",
      guidance:
        "Name the manual scripts, spreadsheets, incumbent tools, or inaction the buyer relies on today.",
    },
    {
      name: "Push Force",
      guidance: "Identify the concrete friction or failure mode in the current workflow.",
    },
    {
      name: "Pull Force",
      guidance: "Describe the practical improvement made possible by verified capabilities.",
    },
    {
      name: "Anxiety Force",
      guidance:
        "Surface switching risks, migration effort, runtime dependencies, or trust objections.",
    },
    {
      name: "Habit Force",
      guidance: "Acknowledge why staying with the existing workflow feels safe or low-effort.",
    },
    {
      name: "Tangible Progress Outcomes",
      guidance:
        "Separate outcomes into Practical (time, cost, or error reduction), Confidence (predictability, lower risk), and Team/Peer (clarity with leadership or customers).",
    },
  ],
  guardrails: [
    "Anchor every capability claim in extracted repository files or symbols.",
    "Do not invent customer metrics, ROI percentages, or speed multipliers.",
  ],
};

export const MARKET_FRAMING_RUBRIC: RubricDefinition = {
  id: "market-framing",
  title: "Market Framing",
  summary:
    "Connect verified software capabilities to the right buyer role, plain-English category, and realistic alternatives.",
  dimensions: [
    {
      name: "Alternatives",
      guidance: "Compare strictly against realistic workflows a buyer would run without this tool.",
    },
    {
      name: "Differentiating Capabilities",
      guidance: "List only implemented features backed by code, routes, schemas, or docs.",
    },
    {
      name: "Tangible Value",
      guidance: "Translate each verified capability into a concrete operational outcome.",
    },
    {
      name: "Best-Fit Buyer",
      guidance: "Specify the operator role who feels the workflow friction most directly.",
    },
    {
      name: "Plain-English Category",
      guidance: "Use a clear, familiar category label buyers already recognize.",
    },
  ],
  guardrails: [
    "Keep planned or roadmap items separated from shipped capabilities.",
    "Avoid hype adjectives and unverified comparisons.",
  ],
};

export const CONCISE_NARRATIVE_RUBRIC: RubricDefinition = {
  id: "concise-narrative-arc",
  title: "Concise Narrative Arc",
  summary:
    "Turn positioning facts into clear, story-driven copy moving from current reality to concrete proof and next step.",
  dimensions: [
    {
      name: "Current Reality",
      guidance: "Open with the workflow context the buyer recognizes immediately.",
    },
    {
      name: "Friction",
      guidance: "Show the specific bottleneck, error risk, or manual step causing drag.",
    },
    {
      name: "New Approach",
      guidance: "Explain how the implemented software resolves that step directly.",
    },
    {
      name: "Concrete Proof",
      guidance: "Cite actual endpoints, exported symbols, schemas, scripts, or docs.",
    },
    {
      name: "Next Step",
      guidance: "End with one clear call to action from brand configuration.",
    },
  ],
  guardrails: [
    "Structure landing pages with a value-first hero, 3 capability-to-outcome blocks, 3-step workflow, and objection FAQ.",
    "Remove every buzzword listed in voice.banned_buzzwords.",
  ],
};

export const REVENUE_STAGES_RUBRIC: RubricDefinition = {
  id: "revenue-stages",
  title: "Revenue Stages",
  summary:
    "Adapt verified positioning into concise distribution assets across Awareness, Activation, Retention, and Expansion.",
  dimensions: [
    {
      name: "Awareness",
      guidance: "Problem-led post tailored to technical operators with zero hype.",
    },
    {
      name: "Activation",
      guidance:
        "Direct outreach under 100 words anchored on status-quo friction with one low-friction question.",
    },
    {
      name: "Retention",
      guidance: "Release note connecting verified code diffs to plain-English buyer outcomes.",
    },
    {
      name: "Expansion",
      guidance: "Point to documented workflows or interfaces teams can adopt next.",
    },
  ],
  guardrails: [
    "Keep outreach concise, respectful, and under 100 words.",
    "Never announce planned items as shipped in release notes.",
  ],
};

export const ALL_RUBRICS = [
  TASK_PROGRESS_RUBRIC,
  MARKET_FRAMING_RUBRIC,
  CONCISE_NARRATIVE_RUBRIC,
  REVENUE_STAGES_RUBRIC,
] as const;

export function getRubricsForStages(stages: readonly string[]): RubricDefinition[] {
  const result: RubricDefinition[] = [];
  if (stages.includes("S2")) {
    result.push(TASK_PROGRESS_RUBRIC, MARKET_FRAMING_RUBRIC);
  }
  if (stages.includes("S3")) {
    result.push(CONCISE_NARRATIVE_RUBRIC);
  }
  if (stages.includes("S4")) {
    result.push(REVENUE_STAGES_RUBRIC);
  }
  return result;
}
