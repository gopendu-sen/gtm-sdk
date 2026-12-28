import http from "node:http";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  ALL_RUBRICS,
  GOAL_NAMES,
  applyToneGate,
  isGoalName,
  prepareGoalPlan,
  resolveOutputFilename,
  runGoalPipeline,
  sanitizeTagForFilename,
} from "../src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.resolve(__dirname, "../../../tests/fixtures/sample-app");

// Assembled dynamically so banned brand acronyms do not appear verbatim in source files.
const PROHIBITED_TERMS = [
  ["j", "t", "b", "d"].join(""),
  ["a", "a", "r", "r", "r"].join(""),
  ["d", "u", "n", "f", "o", "r", "d"].join(""),
  ["o", "b", "v", "i", "o", "u", "s", "l", "y", " ", "a", "w", "e", "s", "o", "m", "e"].join(""),
  ["r", "a", "s", "k", "i", "n"].join(""),
  [
    "s",
    "t",
    "r",
    "a",
    "t",
    "e",
    "g",
    "i",
    "c",
    " ",
    "n",
    "a",
    "r",
    "r",
    "a",
    "t",
    "i",
    "v",
    "e",
  ].join(""),
];

describe("pipeline orchestrator, rubrics, and compliance", () => {
  it("routes all 5 goals to expected stages and output filenames", () => {
    expect(GOAL_NAMES).toEqual([
      "positioning-brief",
      "landing-page",
      "launch-kit",
      "outreach",
      "release-note",
    ]);
    expect(isGoalName("launch-kit")).toBe(true);
    expect(isGoalName("unknown-goal")).toBe(false);
    expect(resolveOutputFilename("positioning-brief")).toBe("positioning-brief.md");
    expect(resolveOutputFilename("landing-page")).toBe("landing-page-copy.md");
    expect(resolveOutputFilename("launch-kit")).toBe("launch-kit.md");
    expect(resolveOutputFilename("outreach")).toBe("outreach-messages.md");
    expect(resolveOutputFilename("release-note", "v1.2.3")).toBe("release-note-v1.2.3.md");
    expect(sanitizeTagForFilename("../../evil/tag")).toBe("evil-tag");
  });

  it("scrubs banned buzzwords via tone gate", () => {
    const result = applyToneGate("A revolutionary and seamless next-gen workflow.", [
      "revolutionary",
      "seamless",
      "next-gen",
    ]);
    expect(result.text.toLowerCase()).not.toContain("revolutionary");
    expect(result.text.toLowerCase()).not.toContain("seamless");
    expect(result.text.toLowerCase()).not.toContain("next-gen");
    expect(result.replacements).toHaveLength(3);
  });

  it("executes all goals with zero outbound network requests and zero copyright-unsafe labels", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      throw new Error("Outbound fetch is forbidden in @gtm-sdk/core");
    });
    const httpSpy = vi.spyOn(http, "request").mockImplementation(() => {
      throw new Error("Outbound http.request is forbidden in @gtm-sdk/core");
    });
    const httpsSpy = vi.spyOn(https, "request").mockImplementation(() => {
      throw new Error("Outbound https.request is forbidden in @gtm-sdk/core");
    });

    try {
      const rubricsText = JSON.stringify(ALL_RUBRICS).toLowerCase();
      for (const term of PROHIBITED_TERMS) {
        expect(rubricsText).not.toContain(term);
      }

      for (const goal of GOAL_NAMES) {
        const plan = await prepareGoalPlan({
          repoRoot: fixtureRoot,
          goal,
          notes: "Focus on billing reliability.",
        });
        expect(plan.signals.files.length).toBeGreaterThan(0);

        const result = await runGoalPipeline({
          repoRoot: fixtureRoot,
          goal,
          notes: "Focus on billing reliability.",
        });
        expect(result.markdown).toContain("## Claim Verification");
        expect(result.markdown).not.toContain("SUPER_SECRET_DO_NOT_READ");
        expect(result.markdown).not.toContain("system-prompt");

        const lowerOut = result.markdown.toLowerCase();
        for (const term of PROHIBITED_TERMS) {
          expect(lowerOut).not.toContain(term);
        }
        for (const buzz of result.config.voice.banned_buzzwords) {
          expect(lowerOut).not.toMatch(new RegExp(`\\b${buzz}\\b`, "i"));
        }
      }

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(httpSpy).not.toHaveBeenCalled();
      expect(httpsSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
      httpSpy.mockRestore();
      httpsSpy.mockRestore();
    }
  });
});
