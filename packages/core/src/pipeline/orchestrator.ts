import { loadBrandConfig } from "../config/loader.js";
import type { BrandConfig } from "../config/schema.js";
import { getRubricsForStages, type RubricDefinition } from "../rubrics/index.js";
import { scanRepository } from "../scanner/scanner.js";
import type { CapabilitySignal, Citation, SignalInventory } from "../scanner/types.js";
import {
  applyVerificationToDraft,
  verifyClaims,
  type VerificationResult,
} from "../verifier/verifier.js";
import { getGoalDefinition, resolveOutputFilename, type GoalName, type StageId } from "./router.js";
import { applyToneGate, type ToneReplacement } from "./toneGate.js";

export interface PrepareGoalOptions {
  repoRoot: string;
  goal: GoalName;
  notes?: string;
  sinceRef?: string;
}

export interface PreparedGoalPlan {
  goal: GoalName;
  label: string;
  stages: readonly StageId[];
  outputFilename: string;
  notes: string;
  config: BrandConfig;
  rubrics: RubricDefinition[];
  signals: SignalInventory;
  instructions: string[];
}

export interface PipelineExecutionResult {
  goal: GoalName;
  stages: readonly StageId[];
  outputFilename: string;
  markdown: string;
  config: BrandConfig;
  signals: SignalInventory;
  verification: VerificationResult;
  toneReplacements: ToneReplacement[];
}

function formatCitation(citation?: Citation): string {
  if (!citation) {
    return "";
  }
  if (citation.symbol) {
    return `(\`${citation.filePath}#${citation.symbol}\`)`;
  }
  return `(\`${citation.filePath}\`)`;
}

function formatCapabilityBullet(cap: CapabilitySignal): string {
  const citationText = formatCitation(cap.citations[0]);
  return citationText ? `- ${cap.statement} ${citationText}` : `- ${cap.statement}`;
}

function topImplemented(signals: SignalInventory, limit = 6): CapabilitySignal[] {
  return signals.capabilities.implemented.slice(0, limit);
}

function primaryProductName(config: BrandConfig, signals: SignalInventory): string {
  return config.product_name.trim() || signals.repoName || "this product";
}

function primaryBuyer(config: BrandConfig): string {
  return config.audience.primary_role.trim() || "technical founders and engineering leads";
}

function primaryDescription(signals: SignalInventory): string {
  const readme = signals.docs.find((d) => d.filePath.toLowerCase() === "readme.md");
  if (readme?.summary) {
    return readme.summary;
  }
  const npm = signals.manifests.find((m) => m.description);
  if (npm?.description) {
    return npm.description;
  }
  return `${signals.repoName} provides verified software capabilities indexed from ${signals.files.length} repository files.`;
}

function buildStage2Section(
  productName: string,
  buyer: string,
  signals: SignalInventory,
  notes: string,
): string {
  const implemented = topImplemented(signals, 5);
  const constraints = signals.capabilities.constraints.slice(0, 4);
  const planned = signals.capabilities.planned.slice(0, 3);
  const primaryCite = formatCitation(implemented[0]?.citations[0]);
  const noteLine = notes.trim() ? `- Founder context note: ${notes.trim()} ${primaryCite}` : null;

  const lines = [
    "## Positioning & Market Framing",
    "",
    `**Best-Fit Buyer:** ${buyer}`,
    `**Category:** Developer-operated tool documented in \`${signals.docs[0]?.filePath ?? signals.manifests[0]?.filePath ?? "repository"}\``,
    "",
    "### Status-Quo Alternatives",
    `- Manual scripts, ad-hoc checks, or spreadsheets currently handled by ${buyer} ${primaryCite}`,
    "",
    "### Task Progress & Switching Forces",
    `- Push: Existing manual workflows introduce repeated verification work for ${buyer} ${primaryCite}`,
    `- Pull: ${productName} provides implemented workflows directly in the repository ${primaryCite}`,
    constraints.length > 0
      ? `- Anxiety: Teams must confirm runtime constraints — ${constraints[0]?.statement ?? ""} ${formatCitation(constraints[0]?.citations[0])}`
      : `- Anxiety: Adopting ${productName} requires reviewing dependencies and setup steps ${primaryCite}`,
    `- Habit: Teams stay with familiar scripts when switching steps feel unclear ${primaryCite}`,
    "",
    "### Differentiating Capabilities (Implemented)",
    ...(implemented.length > 0
      ? implemented.map(formatCapabilityBullet)
      : [
          `- Repository scan indexed ${signals.files.length} files (\`${signals.files[0] ?? "README.md"}\`)`,
        ]),
    ...(noteLine ? [noteLine] : []),
    "",
    "### Tangible Progress Outcomes",
    `- Practical: Replaces manual verification steps with capabilities cited above ${primaryCite}`,
    `- Confidence: Keeps behavior inspectable against repository files and constraints ${primaryCite}`,
    `- Team/Peer: Gives reviewers concrete file-backed references during evaluation ${primaryCite}`,
  ];

  if (planned.length > 0) {
    lines.push("", "### Planned (Not Yet Implemented)", ...planned.map(formatCapabilityBullet));
  }
  if (constraints.length > 0) {
    lines.push("", "### Known Constraints", ...constraints.map(formatCapabilityBullet));
  }

  return lines.join("\n");
}

function buildStage3Section(
  productName: string,
  buyer: string,
  config: BrandConfig,
  signals: SignalInventory,
): string {
  const description = primaryDescription(signals);
  const topCaps = topImplemented(signals, 3);
  const firstFile = signals.docs[0]?.filePath ?? signals.files[0] ?? "README.md";
  const ctaLabel = config.cta.primary_label || "Book a Demo";
  const ctaTarget = config.cta.primary_url ? `${ctaLabel} (${config.cta.primary_url})` : ctaLabel;
  const manifestScripts = Object.keys(signals.manifests[0]?.scripts ?? {});
  const stepThree =
    manifestScripts.length > 0
      ? `Run documented scripts such as \`${manifestScripts[0]}\` from \`${signals.manifests[0]?.filePath ?? "package.json"}\`.`
      : `Inspect verified files starting with \`${firstFile}\`.`;

  const lines = [
    "## Concise Narrative & Page Copy",
    "",
    "### 3-Minute Executive Pitch",
    `${description} (\`${firstFile}\`)`,
    `${buyer} rely on repeatable workflows without manual guesswork. ${productName} addresses this through verified capabilities implemented in the codebase.`,
    ...(topCaps.length > 0 ? [formatCapabilityBullet(topCaps[0] as CapabilitySignal)] : []),
    `Next step: ${ctaTarget}.`,
    "",
    "### Landing Page Wireframe Copy",
    "",
    `#### Hero Headline`,
    `${productName}: ${signals.manifests[0]?.description || description.split(".")[0] || productName} (\`${firstFile}\`)`,
    "",
    "#### Capability-to-Outcome Blocks",
    ...(topCaps.length > 0
      ? topCaps.map(
          (cap, idx) => `- Block ${idx + 1}: ${cap.statement} ${formatCitation(cap.citations[0])}`,
        )
      : [`- Block 1: Verified capabilities indexed in \`${firstFile}\``]),
    "",
    "#### How It Works (3 Steps)",
    `1. Review project setup and capabilities documented in \`${firstFile}\`.`,
    `2. Configure dependencies listed in \`${signals.manifests[0]?.filePath ?? firstFile}\`.`,
    `3. ${stepThree}`,
    "",
    "#### FAQ",
    `- What is documented as out of scope? ${signals.capabilities.constraints[0]?.statement ?? `See \`${firstFile}\` for scope details.`} ${formatCitation(signals.capabilities.constraints[0]?.citations[0] ?? { filePath: firstFile })}`,
    `- How do we evaluate next steps? ${ctaTarget}.`,
  ];

  return lines.join("\n");
}

function buildStage4Section(
  goal: GoalName,
  productName: string,
  buyer: string,
  config: BrandConfig,
  signals: SignalInventory,
): string {
  const topCap = signals.capabilities.implemented[0];
  const topCite = formatCitation(
    topCap?.citations[0] ?? { filePath: signals.files[0] ?? "README.md" },
  );
  const ctaLabel = config.cta.primary_label || "Book a Demo";

  if (goal === "release-note") {
    const diff = signals.gitDiff;
    const refLabel = diff?.sinceRef ?? "previous revision";
    const changed = diff?.changedFiles.slice(0, 12) ?? [];
    const commits = diff?.commits.slice(0, 12) ?? [];

    return [
      `## Release Note (Since \`${refLabel}\`)`,
      "",
      "### Summary of Verified Changes",
      ...(changed.length > 0
        ? changed.map((c) => `- \`${c.status}\` change in \`${c.filePath}\``)
        : [`- No file changes detected since \`${refLabel}\` in non-ignored paths.`]),
      ...(commits.length > 0
        ? [
            "",
            "### Included Commits",
            ...commits.map(
              (commit) =>
                `- ${commit} (\`${changed[0]?.filePath ?? signals.files[0] ?? "README.md"}\`)`,
            ),
          ]
        : []),
      ...(signals.capabilities.constraints.length > 0
        ? [
            "",
            "### Runtime Constraints",
            ...signals.capabilities.constraints.slice(0, 3).map(formatCapabilityBullet),
          ]
        : []),
    ].join("\n");
  }

  return [
    "## Channel Assets (Revenue Stages)",
    "",
    "### Awareness Post",
    `Most ${buyer} still handle routine verification by hand. ${productName} documents an implemented alternative: ${topCap?.statement ?? primaryDescription(signals)} ${topCite}`,
    "",
    "### Direct Outreach (Under 100 Words)",
    `Subject: Quick question on your workflow`,
    `Hi — I work on ${productName} for ${buyer}. Today it handles: ${topCap?.statement ?? primaryDescription(signals)} ${topCite} How are you currently handling that step, and would a quick look at ${ctaLabel} be useful?`,
    "",
    "### Retention & Expansion Next Step",
    `- Share the documented capabilities in \`${signals.docs[0]?.filePath ?? signals.files[0] ?? "README.md"}\` when onboarding teammates.`,
  ].join("\n");
}

export async function prepareGoalPlan(options: PrepareGoalOptions): Promise<PreparedGoalPlan> {
  const definition = getGoalDefinition(options.goal);
  const loaded = await loadBrandConfig(options.repoRoot);
  const signals = await scanRepository({
    repoRoot: options.repoRoot,
    mode: definition.scanMode,
    ...(options.sinceRef !== undefined ? { sinceRef: options.sinceRef } : {}),
  });
  const rubrics = getRubricsForStages(definition.stages);
  const outputFilename = resolveOutputFilename(
    options.goal,
    signals.gitDiff?.latestTag ?? signals.gitDiff?.sinceRef ?? null,
  );

  return {
    goal: options.goal,
    label: definition.label,
    stages: definition.stages,
    outputFilename,
    notes: options.notes?.trim() ?? "",
    config: loaded.config,
    rubrics,
    signals,
    instructions: [
      `Execute stages ${definition.stages.join(" -> ")} strictly from the scanned signals.`,
      "Separate implemented capabilities from planned items and cite exact file paths or symbols.",
      `Avoid banned buzzwords: ${loaded.config.voice.banned_buzzwords.join(", ")}.`,
      "Run gtm_verify_claims on the final draft before calling gtm_write_output.",
    ],
  };
}

export async function runGoalPipeline(
  options: PrepareGoalOptions,
): Promise<PipelineExecutionResult> {
  const plan = await prepareGoalPlan(options);
  const productName = primaryProductName(plan.config, plan.signals);
  const buyer = primaryBuyer(plan.config);

  const sections: string[] = [
    `# ${productName} — ${plan.label}`,
    "",
    `**Product:** ${productName}`,
    `**Audience:** ${buyer}`,
    `**Tone:** ${plan.config.voice.tone}`,
    `**Primary CTA:** ${plan.config.cta.primary_label}`,
    "",
  ];

  if (plan.stages.includes("S2")) {
    sections.push(buildStage2Section(productName, buyer, plan.signals, plan.notes), "");
  }
  if (plan.stages.includes("S3")) {
    sections.push(buildStage3Section(productName, buyer, plan.config, plan.signals), "");
  }
  if (plan.stages.includes("S4")) {
    sections.push(buildStage4Section(plan.goal, productName, buyer, plan.config, plan.signals), "");
  }

  const rawDraft = sections.join("\n").trim();
  const toned = applyToneGate(rawDraft, plan.config.voice.banned_buzzwords);
  const verification = verifyClaims(toned.text, plan.signals);
  const finalMarkdown = applyVerificationToDraft(toned.text, verification);

  return {
    goal: plan.goal,
    stages: plan.stages,
    outputFilename: plan.outputFilename,
    markdown: finalMarkdown,
    config: plan.config,
    signals: plan.signals,
    verification,
    toneReplacements: toned.replacements,
  };
}
