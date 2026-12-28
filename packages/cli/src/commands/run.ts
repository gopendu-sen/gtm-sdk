import { createInterface } from "node:readline/promises";
import { stdin as defaultStdin, stdout as defaultStdout } from "node:process";
import path from "node:path";
import {
  GOAL_DEFINITIONS,
  GOAL_NAMES,
  isGoalName,
  runGoalPipeline,
  type GoalName,
  type PipelineExecutionResult,
} from "@gtm-sdk/core";
import { writeGtmOutput } from "../output.js";

export interface RunCommandOptions {
  cwd: string;
  goal?: string;
  notes?: string;
  since?: string;
  stdout?: boolean;
}

export interface RunCommandResult extends PipelineExecutionResult {
  outputPath: string;
}

async function promptForGoalAndNotes(): Promise<{ goal: GoalName; notes: string }> {
  const rl = createInterface({ input: defaultStdin, output: defaultStdout });
  try {
    defaultStdout.write("Select a GTM goal:\n");
    GOAL_NAMES.forEach((name, index) => {
      const def = GOAL_DEFINITIONS[name];
      defaultStdout.write(`  ${index + 1}. ${def.id} — ${def.description}\n`);
    });

    const selection = (await rl.question("Goal number or name [1]: ")).trim();
    let goal: GoalName = "positioning-brief";
    if (selection.length > 0) {
      const asNum = Number.parseInt(selection, 10);
      if (Number.isInteger(asNum) && asNum >= 1 && asNum <= GOAL_NAMES.length) {
        goal = GOAL_NAMES[asNum - 1] as GoalName;
      } else if (isGoalName(selection)) {
        goal = selection;
      } else {
        throw new Error(`Invalid goal '${selection}'. Choose one of: ${GOAL_NAMES.join(", ")}`);
      }
    }

    const notes = (await rl.question("Optional founder notes (press Enter to skip): ")).trim();
    return { goal, notes };
  } finally {
    rl.close();
  }
}

export async function runGoalCommand(options: RunCommandOptions): Promise<RunCommandResult> {
  const repoRoot = path.resolve(options.cwd);
  let goal: GoalName;
  let notes = options.notes ?? "";

  if (!options.goal) {
    if (!defaultStdin.isTTY) {
      throw new Error(`Missing goal argument. Valid goals: ${GOAL_NAMES.join(", ")}`);
    }
    const prompted = await promptForGoalAndNotes();
    goal = prompted.goal;
    if (!notes) {
      notes = prompted.notes;
    }
  } else {
    if (!isGoalName(options.goal)) {
      throw new Error(`Unknown goal '${options.goal}'. Valid goals: ${GOAL_NAMES.join(", ")}`);
    }
    goal = options.goal;
  }

  const result = await runGoalPipeline({
    repoRoot,
    goal,
    notes,
    ...(options.since !== undefined ? { sinceRef: options.since } : {}),
  });

  const outputPath = await writeGtmOutput(repoRoot, result.outputFilename, result.markdown);
  return { ...result, outputPath };
}
