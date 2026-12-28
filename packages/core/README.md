# `@gtm-sdk/core`

Local-first repository scanner, configuration validator, copyright-safe positioning rubrics, 5-stage goal pipeline, and grounded claim verifier for the GTM Positioning Engine.

## Install

In this monorepo:

```bash
pnpm install --frozen-lockfile
pnpm --filter @gtm-sdk/core build
```

Once published to npm:

```bash
pnpm add @gtm-sdk/core
```

## Key Exports

- **Config:** `BrandConfigSchema`, `loadBrandConfig`, `serializeBrandConfig`, `createIgnoreMatcher`, `loadIgnoreMatcher`, `renderDefaultIgnoreFile`, `isPathWithinRoot`, `isRealPathWithinRoot`
- **Scanner:** `scanRepository`, `extractDocSummary`, `extractPackageManifest`, `extractRoutesAndSymbols`, `getGitDiffSummary`, `getLatestTag`, `isValidGitRef`
- **Rubrics:** `TASK_PROGRESS_RUBRIC`, `MARKET_FRAMING_RUBRIC`, `CONCISE_NARRATIVE_RUBRIC`, `REVENUE_STAGES_RUBRIC`, `getRubricsForStages`
- **Pipeline:** `GOAL_NAMES`, `GOAL_DEFINITIONS`, `prepareGoalPlan`, `runGoalPipeline`, `applyToneGate`, `resolveOutputFilename`
- **Verifier:** `verifyClaims`, `applyVerificationToDraft`, `renderVerificationTable`

## Example

```ts
import { runGoalPipeline } from "@gtm-sdk/core";

const result = await runGoalPipeline({
  repoRoot: process.cwd(),
  goal: "positioning-brief",
  notes: "Focus on self-hosted billing teams",
});

console.log(result.outputFilename); // "positioning-brief.md"
console.log(result.verification.summary); // { verified, exaggerated, unsupported }
```

## Test & Coverage

```bash
pnpm --filter @gtm-sdk/core test:coverage
```

See the root [README.md](../../README.md) for full setup, security guarantees, and license terms.
