# ARCHITECTURE.md — Local-First GTM Positioning Engine

## 1. Philosophy & Design Principles
This project is a **local-first, black-box Go-To-Market (GTM) positioning engine** designed for startup founders.

* **Zero Data Exfiltration:** Source code, API schemas, READMEs, and git history stay on the founder's machine.
* **Zero API Key Friction:** Executes using the founder's existing IDE/agent subscription (Cursor, Claude Code, VS Code Copilot, Antigravity, or ChatGPT/Claude desktop) via the Model Context Protocol (MCP) or local CLI execution.
* **Black-Box UX:** Founders never see or manually chain raw prompt files. They select a goal (e.g., *Launch Prep*, *Landing Page*, *Positioning Brief*, *Release Update*) and provide minimal inputs; the orchestrator handles the multi-stage pipeline internally.
* **Copyright-Safe Frameworks:** All analytical rubrics use neutral, descriptive terminology rather than proprietary acronyms.
* **Grounded Claims Only:** Every product claim emitted in generated assets is verified against actual repository files and symbols before final output.

---

## 2. Monorepo Structure

Use **pnpm workspaces** (Node.js 20+, TypeScript 5+) with the following layout:

```text
gtm-sdk/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── .github/
│   └── workflows/
│       ├── ci.yml                # Lint, typecheck, unit tests on PR
│       ├── release.yml           # Build & publish CLI, MCP server, and VS Code .vsix
│       └── docs-deploy.yml       # Link check & build gate for Cloudflare Pages
│
├── packages/
│   ├── core/                     # @gtm-sdk/core — Repo scanner, AST/schema parser, pipeline engine
│   │   ├── src/
│   │   │   ├── scanner/          # File walker, .gtmignore, README/route/schema/git-diff extractors
│   │   │   ├── pipeline/         # 5-stage internal orchestrator & goal-to-stage router
│   │   │   ├── rubrics/          # Embedded copyright-safe positioning & narrative rubrics
│   │   │   ├── verifier/         # Claim-to-file/symbol citation checker
│   │   │   └── config/           # .gtm/brand.yaml schema (Zod) & loader
│   │   └── package.json
│   │
│   ├── cli/                      # @gtm-sdk/cli — Local-first CLI binary (`gtm`)
│   │   ├── src/
│   │   │   ├── commands/
│   │   │   │   ├── init.ts       # Scaffold .gtm/brand.yaml & .gtm/ignore
│   │   │   │   ├── run.ts        # Interactive single-command goal runner
│   │   │   │   ├── sync.ts       # Diff-based update from last git tag
│   │   │   │   ├── hook.ts       # Install/remove git post-tag / post-merge hooks
│   │   │   │   └── serve.ts      # Start local MCP server over stdio
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── mcp-server/               # @gtm-sdk/mcp-server — Model Context Protocol server
│   │   ├── src/
│   │   │   ├── tools.ts          # Read-only repo tools + orchestrate_goal tool
│   │   │   ├── resources.ts      # Expose GTM brief & brand config as MCP resources
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── vscode-extension/         # Thin wrapper extension for VS Code, Cursor & Antigravity
│       ├── src/
│       │   ├── extension.ts      # Commands, sidebar webview, inline diff preview
│       │   └── mcpClient.ts      # Auto-registers local @gtm-sdk/mcp-server
│       ├── package.json
│       └── README.md
│
└── apps/
    └── docs/                     # Static docs & landing page (Astro/VitePress) for Cloudflare Pages
        ├── src/
        ├── astro.config.mjs
        └── package.json
```

---

## 3. Data Flow (Local-First Execution)

```text
Founder Input (Goal + Optional Notes)
        │
        ▼
CLI (`gtm run`)  OR  IDE Plugin (VS Code / Cursor / Antigravity)
        │
        ▼
@gtm-sdk/mcp-server (stdio)
        │
        ▼
@gtm-sdk/core
  1. Scan local repo (respects .gtm/ignore)
  2. Extract factual capability signals + file citations
  3. Execute internal goal pipeline (Signal -> Position -> Narrative -> Assets)
  4. Verify claims against real repo files/symbols
        │
        ▼
.gtm/out/<goal>-<timestamp>.md  (Previewed via IDE diff or terminal; nothing auto-publishes)
```

---

## 4. Configuration Schema (`.gtm/brand.yaml`)

```yaml
version: 1
product_name: ""
voice:
  tone: "clear, direct, technical"
  banned_buzzwords:
    - "revolutionary"
    - "game-changing"
    - "next-gen"
    - "seamless"
audience:
  primary_role: ""
  secondary_role: ""
cta:
  primary_label: "Book a Demo"
  primary_url: ""
ignore:
  - ".env*"
  - "secrets/**"
  - "node_modules/**"
  - "dist/**"
```

---

## 5. Security & Licensing
* **License:** PolyForm Noncommercial 1.0.0 (free for internal startup use, even for-profit; prohibits repackaging and reselling the toolkit itself as a competing product).
* **Privacy Guarantee:** `@gtm-sdk/core` must never initiate outbound network requests. All file reads are restricted to the repository root and strictly filtered by `.gtm/ignore`.
