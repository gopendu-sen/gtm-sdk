# GTM Positioning Engine — Project Context, Guidance & Quality Testing Standards

> **Purpose:** This document serves as the single source of truth for onboarding developers or autonomous coding agents (such as **Anti Gravity**) into the GTM Positioning Engine project. It summarizes the product vision, architectural decisions, non-negotiable constraints, and mandatory **build and quality testing standards**.

---

## 1. Executive Summary & Product Vision

The **GTM Positioning Engine** is a **local-first, black-box Go-To-Market (GTM) positioning tool** built for early-stage startup founders. Founders often have a strong product or codebase but struggle to translate technical capabilities into clear positioning, concise narratives, and channel-ready marketing assets.

Rather than forcing founders to copy-paste sequential prompts or pay for separate API keys, this tool runs locally inside their existing environment (CLI, VS Code, Cursor, Claude Code, or local LLM hosts) and turns positioning into a **repeatable, single-command engineering workflow**.

### Core Product Principles
1. **Black-Box Orchestration (Zero Prompt Friction):**
   * Founders **must never** be asked to "run prompt 1, then prompt 2, then prompt 3."
   * The user selects a high-level **Goal** (e.g., `positioning`, `landing-page`, `pitch`, `outreach`, `release-notes`, `full-kit`), provides optional hints, and the engine orchestrates the entire 5-stage pipeline internally.
2. **Local-First & Zero Egress:**
   * All repository scanning, AST/schema extraction, context aggregation, and claim verification happen **100% locally**.
   * Source code never leaves the founder's machine to a creator-controlled backend.
3. **Zero Creator-Side AI Compute Cost:**
   * The tool leverages the user's **existing subscriptions/environments** (Cursor, VS Code Copilot, Claude Code, or local Ollama/LM Studio) via the Model Context Protocol (MCP) or local CLI execution.
4. **Copyright-Safe & Neutral Terminology:**
   * Conceptual frameworks are translated into neutral, plain-English descriptive terms (e.g., *Task Progress*, *Status Quo Alternatives*, *Tangible Outcomes*, *Concise Narrative Arc*).
   * **Strictly prohibited:** Do not use trademarked acronyms, proprietary canvas names, or branded third-party framework labels anywhere in code, docs, or outputs.
5. **Licensing & Sustainability:**
   * Distributed under **PolyForm Noncommercial 1.0.0** (source-available). Founders are free to run it internally on their own startups (even for-profit ones), but third parties may **not** repackage or resell the framework/prompts as a competing commercial product.
   * Monetization sits adjacent to the free repo (GitHub Sponsors/donations + optional human positioning reviews or commercial licensing).

---

## 2. Architectural & Delivery Context

The repository is structured as a `pnpm` TypeScript monorepo (`Node.js >= 20`):

| Component | Package | Responsibility |
| :--- | :--- | :--- |
| **Core Engine** | `packages/core` | Local repo scanner (`ProductSignalGraph`), `.gtm/config.yaml` validator, copyright-safe rubrics, 5-stage orchestrator, and grounded claim verifier. |
| **CLI** | `packages/cli` | Single-command terminal UX (`gtm init`, `gtm run [goal]`, `gtm serve`, `gtm hook install`). |
| **MCP Server** | `packages/mcp-server` | `StdioServerTransport` MCP server exposing `gtm_scan_repo`, `gtm_execute_goal`, and `gtm_verify_draft`. |
| **IDE Extension** | `packages/vscode-extension` | Thin wrapper for VS Code / Cursor / Open VSX with Command Palette actions, `@gtm` Chat Participant, and side-by-side Markdown preview. |
| **Docs & Site** | `apps/docs` | Static landing page and documentation (Astro/VitePress) deployed automatically to **Cloudflare Pages**. |

---

## 3. Evaluation & Quality Testing Standards

Every pull request, release tag, and autonomous agent build **must** pass these quality gates. Code is not considered "done" until all applicable build and evaluation checks pass with zero errors.

### 3.1 Mandatory Build Verification Gates (Must Test the Builds)

All packages in the monorepo must compile, bundle, and package cleanly before any merge or release:

| Gate | Command / Check | Pass Criteria |
| :--- | :--- | :--- |
| **1. Clean Install** | `pnpm install --frozen-lockfile` | Zero missing dependencies or lockfile drift. |
| **2. Lint & Formatting** | `pnpm lint` | Zero ESLint errors or Prettier formatting violations across all packages. |
| **3. Strict Typecheck** | `pnpm typecheck` | Zero TypeScript errors (`tsc --noEmit` with strict mode enabled). |
| **4. Monorepo Build** | `pnpm -r build` | Every package (`core`, `cli`, `mcp-server`, `vscode-extension`, `apps/docs`) produces valid build artifacts (`dist/`). |
| **5. CLI Smoke Test** | `node packages/cli/dist/index.js --help` & `init`/`run` on fixture repo | Exits with code `0`; scaffolds `.gtm/config.yaml` and writes expected Markdown to `.gtm/out/`. |
| **6. Extension Packaging** | `vsce package` inside `packages/vscode-extension` | Generates a valid `.vsix` file with no missing runtime dependencies or manifest errors. |
| **7. Docs Static Build** | `pnpm --filter docs build` | Generates `apps/docs/dist/` cleanly with zero broken internal links. |

---

### 3.2 Functional & Domain Quality Standards

Beyond compiling, the software must be evaluated against the following product-specific test suites:

#### A. Local-First & Privacy Audit (Zero-Egress Test)
* **Test:** Run `gtm scan` and `gtm run` against a fixture repository with network access disabled (or mocked HTTP interceptors).
* **Pass Criteria:**
  * Zero outbound HTTP/HTTPS requests made by `core`, `cli`, or `mcp-server`.
  * Files matching `.gitignore` or `.gtm/ignore` (e.g., `.env`, `secrets.yaml`, `*.pem`, private keys) are **never** read or included in `ProductSignalGraph`.

#### B. Grounded Claim Verification Accuracy (Anti-Hallucination)
* **Test:** Feed a deliberately flawed draft containing:
  1. One accurate, implemented feature.
  2. One exaggerated performance metric (e.g., "10x faster").
  3. One completely unbuilt/hallucinated feature (e.g., "Enterprise SSO included").
* **Pass Criteria:**
  * Accurate feature is marked `VERIFIED` with an exact `filePath` (and `symbol` if applicable).
  * Exaggerated and unbuilt features are flagged as `EXAGGERATED` or `UNSUPPORTED` and stripped or rewritten in the final output.

#### C. Black-Box UX Verification
* **Test:** Execute `gtm run landing-page` and invoke MCP tool `gtm_execute_goal`.
* **Pass Criteria:**
  * The user receives a single cohesive deliverable without being asked to manually trigger intermediate prompt steps.
  * Output files are deterministically written to `.gtm/out/` and contain no leaked internal system-prompt debug text.

#### D. Copyright & Brand-Voice Compliance
* **Test:** Run a static regex/keyword audit across `packages/core/src/rubrics/`, generated outputs, and `apps/docs/`.
* **Pass Criteria:**
  * Zero prohibited trademarked acronyms or copyrighted framework names appear.
  * Words listed under `bannedBuzzwords` in `.gtm/config.yaml` are scrubbed or flagged in generated copy.

#### E. MCP Protocol Conformance
* **Test:** Start `gtm serve` over `stdio` and send JSON-RPC `tools/list` and `tools/call` payloads using an automated MCP test harness.
* **Pass Criteria:**
  * Server responds with valid schemas for `gtm_scan_repo`, `gtm_execute_goal`, and `gtm_verify_draft`.
  * Invalid inputs return structured JSON-RPC errors without crashing the server process.

---

## 4. Test Coverage Targets & CI/CD Enforcement

| Layer | Testing Tool | Minimum Coverage / Expectation |
| :--- | :--- | :--- |
| `packages/core` | Vitest | $\ge 80\%$ line coverage on `scanner.ts`, `orchestrator.ts`, and `verifier.ts`. |
| `packages/cli` | Vitest (execa CLI integration tests) | 100% of subcommands (`init`, `run`, `serve`, `hook`) smoke-tested against a temp fixture repo. |
| `packages/mcp-server` | Vitest (stdio JSON-RPC tests) | All 3 MCP tools tested for happy-path and malformed input handling. |
| `packages/vscode-extension` | `@vscode/test-electron` + `vsce package` | Manifest validation, activation test, and clean `.vsix` build verification. |
| `apps/docs` | Astro/VitePress build + link checker | Zero build errors and zero dead internal links before Cloudflare Pages deploy. |

---

## 5. Guidance for Autonomous Agents (Anti Gravity)

1. **Test After Every Phase:** After completing each phase in `BUILD_TASKS.md`, run `pnpm typecheck && pnpm lint && pnpm -r build && pnpm test` before starting the next phase.
2. **Never Skip Build Failures:** Do not stub out failing TypeScript types with `any` or disable ESLint rules to force a green build. Fix the root cause.
3. **Use Fixture Repositories:** Create a realistic mock startup repo under `tests/fixtures/sample-app/` (with a `README.md`, `.env`, API routes, and a fake Zod schema) to validate scanning, ignore rules, and citation verification deterministically.