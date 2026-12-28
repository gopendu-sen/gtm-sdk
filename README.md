# GTM Positioning Engine (`gtm-sdk`)

A **local-first, black-box Go-To-Market (GTM) positioning engine** for startup founders. Point it at a local repository, choose a goal, and generate grounded, claim-verified positioning briefs, landing-page copy, launch kits, outreach messages, and release notes — without sending source code off your machine or chaining prompts manually.

## Table of Contents

- [Core Principles](#core-principles)
- [Monorepo Structure](#monorepo-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
  - [Option 1: Install & Build from Source (Current Default)](#option-1-install--build-from-source-current-default)
  - [Option 2: Make the `gtm` Command Available Globally](#option-2-make-the-gtm-command-available-globally)
  - [Option 3: Install from npm (Once Published)](#option-3-install-from-npm-once-published)
- [First-Time Setup on a Target Repository](#first-time-setup-on-a-target-repository)
- [CLI Command Reference](#cli-command-reference)
- [Goals & Pipeline Stages](#goals--pipeline-stages)
- [IDE Extension Installation (VS Code, Cursor, Antigravity)](#ide-extension-installation-vs-code-cursor-antigravity)
- [MCP Server Setup (VS Code, Cursor, Claude Code, Antigravity)](#mcp-server-setup-vs-code-cursor-claude-code-antigravity)
- [Configuration (`.gtm/brand.yaml` & `.gtm/ignore`)](#configuration-gtmbrandyaml--gtmignore)
- [How Claim Verification Works](#how-claim-verification-works)
- [Development, Testing & Builds](#development-testing--builds)
- [Documentation Site (Cloudflare Pages)](#documentation-site-cloudflare-pages)
- [Troubleshooting](#troubleshooting)
- [License & Legal Notice](#license--legal-notice)

---

## Core Principles

- **Zero Data Exfiltration:** Source code, docs, package manifests, routes, symbols, and git diffs stay on your machine. `@gtm-sdk/core` never initiates outbound network requests.
- **Zero API Key Friction:** Runs fully offline via the CLI or plugs into your existing editor/agent subscription over the Model Context Protocol (`stdio`).
- **Black-Box Orchestration:** Select one goal (`positioning-brief`, `landing-page`, `launch-kit`, `outreach`, or `release-note`) and let the engine execute the internal 5-stage pipeline (`S1 -> S2 -> S3 -> S4 -> S5`).
- **Grounded Claims Only:** Every product claim emitted in generated assets is checked against real repository files, routes, and exported symbols before final output.
- **Neutral, Plain-English Frameworks:** Rubrics use descriptive terminology covering Task Progress & Switching Forces, Market Framing, Concise Narrative Arc, and Revenue Stages.

---

## Monorepo Structure

| Path                        | Package Name          | Purpose                                                                                             |
| :-------------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------- |
| `packages/core`             | `@gtm-sdk/core`       | Config schema (Zod), `.gtm/ignore` enforcement, repo scanner, rubrics, pipeline, and claim verifier |
| `packages/cli`              | `@gtm-sdk/cli`        | Local CLI (`gtm init`, `gtm run`, `gtm sync`, `gtm hook install\|remove`, `gtm serve`)              |
| `packages/mcp-server`       | `@gtm-sdk/mcp-server` | `stdio` MCP server exposing 5 tools and 2 `gtm://` resources                                        |
| `packages/vscode-extension` | `gtm-sdk-vscode`      | Thin wrapper extension (`.vsix`) for VS Code, Cursor, and Antigravity                               |
| `apps/docs`                 | `@gtm-sdk/docs`       | Static Astro documentation and landing page deployed to Cloudflare Pages                            |
| `tests/fixtures/sample-app` | —                     | Fixture repository (`LedgerPulse`) with secret sentinels used by scanner, CLI, and MCP tests        |
| `.github/workflows`         | —                     | CI (`ci.yml`), tag release (`release.yml`), and Cloudflare Pages deploy (`docs-deploy.yml`)         |

---

## Prerequisites

- **Node.js 20+** (verify with `node -v`)
- **pnpm 10+** (verify with `pnpm -v`; if missing, install via `npm install -g pnpm@10`)
- **Git** (optional, required only for `gtm sync`, `gtm run release-note`, and `gtm hook install|remove`)

---

## Installation

### Option 1: Install & Build from Source (Current Default)

> **Note:** `@gtm-sdk/cli`, `@gtm-sdk/core`, and `@gtm-sdk/mcp-server` are configured to publish to npm via `.github/workflows/release.yml` on `v*` release tags. Until packages are published to the npm registry, install and build from this repository.

1. Clone or open this repository:

   ```bash
   git clone <repo-url> gtm-sdk
   cd gtm-sdk
   ```

2. Install `pnpm` if it is not already available:

   ```bash
   npm install -g pnpm@10
   ```

3. Install workspace dependencies:

   ```bash
   pnpm install --frozen-lockfile
   ```

4. Build all packages (compiles TypeScript, marks CLI/MCP binaries executable, bundles the extension, and builds the docs site):

   ```bash
   pnpm -r build
   ```

5. Verify the CLI works:

   ```bash
   node packages/cli/dist/index.js --help
   ```

### Option 2: Make the `gtm` Command Available Globally

Choose **either** a shell alias (no global package config needed) **or** `pnpm link --global`:

**Shell alias (simplest — zsh/bash):**

Replace `/path/to/gtm-sdk` with the absolute path to this repo (`pwd`):

```bash
echo 'alias gtm="node /path/to/gtm-sdk/packages/cli/dist/index.js"' >> ~/.zshrc
source ~/.zshrc
gtm --help
```

_(For bash, append to `~/.bashrc` instead of `~/.zshrc`.)_

**Global pnpm link:**

```bash
# Run once if pnpm does not yet have a global bin directory configured
pnpm setup
source ~/.zshrc

# Link `gtm` globally (and optionally `gtm-mcp`)
pnpm --dir packages/cli link --global
pnpm --dir packages/mcp-server link --global

gtm --help
```

> **Tip:** Avoid `npm link` inside this monorepo — workspace dependencies use pnpm's `workspace:*` protocol, which `npm` does not resolve.

### Option 3: Install from npm (Once Published)

Once tagged releases are published to npm:

```bash
npm install -g @gtm-sdk/cli
# or with pnpm
pnpm add -g @gtm-sdk/cli
```

---

## First-Time Setup on a Target Repository

Change into the repository you want to position (or pass `--cwd /path/to/your-app` to any command):

```bash
cd /path/to/your-app

# 1. Scaffold .gtm/brand.yaml, .gtm/ignore, and add .gtm/out/ to .gitignore
gtm init --name "YourProduct"

# 2. Edit .gtm/brand.yaml with your audience, tone, banned buzzwords, and CTA

# 3. Generate a positioning brief or landing page copy
gtm run positioning-brief
gtm run landing-page --notes "Focus on self-hosted engineering teams"

# 4. Inspect the generated Markdown (never auto-published)
cat .gtm/out/positioning-brief.md
```

If you have not linked `gtm` globally, replace `gtm` with `node /path/to/gtm-sdk/packages/cli/dist/index.js`.

---

## CLI Command Reference

| Command            | Flags                                                        | Description                                                                                                           |
| :----------------- | :----------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `gtm init`         | `-f, --force`, `-n, --name <productName>`, `--cwd <dir>`     | Scaffolds `.gtm/brand.yaml`, `.gtm/ignore`, `.gtm/out/`, and appends `.gtm/out/` to `.gitignore`.                     |
| `gtm run [goal]`   | `--notes <text>`, `--since <ref>`, `--cwd <dir>`, `--stdout` | Runs the local pipeline and writes `.gtm/out/<file>.md`. Opens an interactive selector if `goal` is omitted in a TTY. |
| `gtm sync`         | `--since <ref>`, `--cwd <dir>`                               | Diffs non-ignored changes since the latest git tag (or `--since`) and flags stale files in `.gtm/out/`.               |
| `gtm hook install` | `--cwd <dir>`                                                | Installs a marker-guarded `.git/hooks/post-tag` reminder hook. Refuses to overwrite unmanaged hooks.                  |
| `gtm hook remove`  | `--cwd <dir>`                                                | Removes only the `gtm-sdk-managed-hook` `post-tag` hook.                                                              |
| `gtm serve`        | `--cwd <dir>`                                                | Starts `@gtm-sdk/mcp-server` over `stdio` for the target repository.                                                  |

### Examples

```bash
# Interactive goal selection + optional founder notes
gtm run

# Generate launch kit and also print Markdown to stdout
gtm run launch-kit --notes "Open-source developer launch" --stdout

# Generate release notes compared against a specific tag or ref
gtm run release-note --since v0.2.0

# Run against a different repo without changing directories
gtm init --cwd ../my-saas-app --name "MySaaS"
gtm run positioning-brief --cwd ../my-saas-app

# Check which generated assets reference files modified since the last tag
gtm sync

# Overwrite existing .gtm/brand.yaml and .gtm/ignore with defaults
gtm init --force
```

---

## Goals & Pipeline Stages

| Goal                | Internal Stages              | Scan Mode | Output File                      | Deliverable Summary                                                                 |
| :------------------ | :--------------------------- | :-------- | :------------------------------- | :---------------------------------------------------------------------------------- |
| `positioning-brief` | `S1 -> S2 -> S5`             | `full`    | `.gtm/out/positioning-brief.md`  | Status-quo alternatives, switching forces, verified differentiators, constraints.   |
| `landing-page`      | `S1 -> S2 -> S3 -> S5`       | `full`    | `.gtm/out/landing-page-copy.md`  | 3-minute pitch, hero copy, 3 capability blocks, 3-step workflow, FAQ, tone gate.    |
| `launch-kit`        | `S1 -> S2 -> S3 -> S4 -> S5` | `full`    | `.gtm/out/launch-kit.md`         | Full bundle: brief, pitch, landing page copy, awareness post, and outreach message. |
| `outreach`          | `S1 -> S2 -> S4 -> S5`       | `full`    | `.gtm/out/outreach-messages.md`  | Problem-led awareness post and concise direct outreach message under 100 words.     |
| `release-note`      | `S1 (diff) -> S4 -> S5`      | `diff`    | `.gtm/out/release-note-<tag>.md` | Plain-English summary of non-ignored git changes since the latest tag or `--since`. |

Internal stages:

1. **S1 — Signal Extraction:** Reads `README.md`, `docs/**/*.md`, manifests (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`), API routes, exported symbols/schemas, or `git diff <ref>..HEAD` while enforcing `.gtm/ignore`.
2. **S2 — Market Framing:** Structures alternatives, Task Progress & Switching Forces (Push, Pull, Anxiety, Habit), differentiators, tangible outcomes, best-fit buyer, and constraints.
3. **S3 — Concise Narrative:** Produces the executive pitch and landing-page wireframe copy and scrubs `voice.banned_buzzwords`.
4. **S4 — Channel Assets:** Adapts verified positioning across Revenue Stages (awareness post, direct outreach under 100 words, or release note).
5. **S5 — Claim Verification:** Audits every claim against extracted repository citations, rewrites exaggerated lines, strips unsupported claims, and appends the verification table.

---

## IDE Extension Installation (VS Code, Cursor, Antigravity)

The extension (`packages/vscode-extension`) bundles `@gtm-sdk/core` via `esbuild` so it works offline without requiring a separate global CLI install.

### 1. Build the `.vsix` package

```bash
pnpm --filter gtm-sdk-vscode build
pnpm --filter gtm-sdk-vscode package
```

This outputs `packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix`.

### 2. Install the `.vsix`

- **VS Code (CLI):**
  ```bash
  code --install-extension packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix
  ```
- **Cursor (CLI):**
  ```bash
  cursor --install-extension packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix
  ```
- **VS Code / Cursor / Antigravity (UI):**
  1. Open the Extensions view (`Cmd+Shift+X` / `Ctrl+Shift+X`).
  2. Click the `...` menu in the Extensions panel and select **Install from VSIX...**.
  3. Select `packages/vscode-extension/gtm-sdk-vscode-0.1.0.vsix`.

### 3. Available Commands

Open the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`):

- `GTM: Initialize Workspace` — scaffolds `.gtm/brand.yaml`, `.gtm/ignore`, and updates `.gitignore`.
- `GTM: Generate Asset...` — QuickPick goal selector + optional founder notes; opens side-by-side Markdown preview (or a diff view if the output file already existed).
- `GTM: Sync Since Last Tag` — prints changed non-ignored files and stale `.gtm/out/` artifacts to the `GTM Positioning Engine` output channel.
- `GTM: Register MCP Server` — merges a `gtm-sdk` server entry into `.vscode/mcp.json` or `.cursor/mcp.json` without overwriting existing servers.

See [packages/vscode-extension/README.md](./packages/vscode-extension/README.md) for full details.

---

## MCP Server Setup (VS Code, Cursor, Claude Code, Antigravity)

The MCP server (`@gtm-sdk/mcp-server`) runs strictly over `stdio` (pure JSON-RPC on `stdout`). Use the direct `node` command if running from source, or `gtm serve` if linked/installed globally.

### VS Code & Antigravity (`.vscode/mcp.json`)

```json
{
  "servers": {
    "gtm-sdk": {
      "command": "node",
      "args": ["/path/to/gtm-sdk/packages/mcp-server/dist/index.js", "--cwd", "/path/to/your-app"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "gtm-sdk": {
      "command": "node",
      "args": ["/path/to/gtm-sdk/packages/mcp-server/dist/index.js", "--cwd", "/path/to/your-app"]
    }
  }
}
```

### Claude Code

```bash
# Running from source
claude mcp add gtm-sdk -- node /path/to/gtm-sdk/packages/mcp-server/dist/index.js --cwd /path/to/your-app

# Or if `gtm` is installed globally
claude mcp add gtm-sdk -- gtm serve --cwd /path/to/your-app
```

_(If `gtm` is globally installed, you can substitute `"command": "gtm"` and `"args": ["serve", "--cwd", "/path/to/your-app"]` in `.vscode/mcp.json` or `.cursor/mcp.json`.)_

### Exposed MCP Tools & Resources

| Tool                | Read-Only | Parameters                               | Description                                                                                 |
| :------------------ | :-------: | :--------------------------------------- | :------------------------------------------------------------------------------------------ |
| `gtm_scan_repo`     |    Yes    | `{ mode?: "full" \| "diff", sinceRef? }` | Scans the repo (honoring `.gtm/ignore`) and returns capability signals with file citations. |
| `gtm_get_config`    |    Yes    | `{}`                                     | Loads `.gtm/brand.yaml` (or returns defaults if missing).                                   |
| `gtm_prepare_goal`  |    Yes    | `{ goal, notes?, sinceRef? }`            | Returns the stage plan, embedded rubrics, config, and repo signals for a goal.              |
| `gtm_verify_claims` |    Yes    | `{ draftMarkdown }`                      | Verifies claims in draft Markdown against scanned signals and returns flagged items.        |
| `gtm_write_output`  |    No     | `{ filename, content }`                  | Writes an approved `.md` basename strictly inside `.gtm/out/`.                              |

Resources:

- `gtm://brand-config` — serialized `.gtm/brand.yaml` (`application/yaml`).
- `gtm://latest-signals` — cached JSON inventory from the most recent scan (`application/json`).

---

## Configuration (`.gtm/brand.yaml` & `.gtm/ignore`)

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

| Field                     | Type       | Default                         | Notes                                                              |
| :------------------------ | :--------- | :------------------------------ | :----------------------------------------------------------------- |
| `version`                 | `1`        | `1`                             | Required schema version literal.                                   |
| `product_name`            | `string`   | Directory / `package.json` name | Shown in generated titles and copy.                                |
| `voice.tone`              | `string`   | `"clear, direct, technical"`    | Returned to MCP agents and displayed in generated headers.         |
| `voice.banned_buzzwords`  | `string[]` | 4 hype words above              | Scrubbed case-insensitively by the tone gate in Stage 3 / Stage 4. |
| `audience.primary_role`   | `string`   | `""`                            | Defaults to `"technical founders and engineering leads"` if empty. |
| `audience.secondary_role` | `string`   | `""`                            | Optional secondary buyer profile.                                  |
| `cta.primary_label`       | `string`   | `"Book a Demo"`                 | Call-to-action label used in pitch, landing page, and outreach.    |
| `cta.primary_url`         | `string`   | `""`                            | Optional URL appended to landing page / pitch CTAs.                |
| `ignore`                  | `string[]` | `.env*`, `secrets/**`, etc.     | Merged with `.gitignore` and `.gtm/ignore`.                        |

### Security & Ignore Guarantees

- Mandatory security exclusions **always** block `.env`, `.env.*`, `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa`, `id_ed25519`, `secrets/**`, `secrets.yaml`, `secrets.yml`, `secrets.json`, `node_modules/**`, `.git/**`, and `.gtm/out/**` — even if a `.gitignore` rule attempts to negate them (`!.env`).
- All file reads and writes verify repository-root containment via `realpath`, blocking path traversal and symlinks that escape the repo root.
- Files larger than 256 KB and binary files are skipped during repository scans.

---

## How Claim Verification Works

Every generated asset passes through `verifyClaims`:

- **`Verified`** — matched an existing file path, route, exported symbol/schema, or documented implemented capability/constraint.
- **`Exaggerated`** — unverified multipliers/percentages (e.g., `10x faster`), absolute guarantees, superlatives, or roadmap/planned items presented as shipped. Rewritten in the deliverable body (e.g., `[unverified claim removed]` or `(planned; not yet implemented)`).
- **`Unsupported`** — missing cited file/route, unbuilt capability claims (e.g., Enterprise SSO, SOC 2, HIPAA) without repo evidence, or ungrounded claims. Stripped from the deliverable body.

A concise `## Claim Verification` Markdown table listing every claim, status, citation, and reason is appended to the bottom of the output file.

---

## Development, Testing & Builds

Run the full workspace verification gate from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm -r lint
pnpm -r typecheck
pnpm -r build
pnpm -r test
pnpm test:coverage
pnpm format:check
```

Useful targeted commands:

```bash
pnpm --filter @gtm-sdk/core test:coverage   # Enforces >= 80% line coverage
pnpm --filter @gtm-sdk/cli test             # CLI integration tests against temp fixture copies
pnpm --filter @gtm-sdk/mcp-server test      # stdio JSON-RPC conformance tests + `gtm serve`
pnpm --filter gtm-sdk-vscode package        # Builds gtm-sdk-vscode-0.1.0.vsix
pnpm --filter @gtm-sdk/docs build           # Builds static Astro site into apps/docs/dist/
pnpm --filter @gtm-sdk/docs test            # Verifies zero broken internal links & compliance
```

---

## Documentation Site (Cloudflare Pages)

`apps/docs` is a static Astro site ready for Cloudflare Pages:

- **Root Directory:** `apps/docs`
- **Build Command:** `pnpm build`
- **Output Directory:** `dist`
- **Environment Variable:** `NODE_VERSION=20`

Preview locally:

```bash
pnpm --filter @gtm-sdk/docs dev
```

---

## Troubleshooting

- **`pnpm: command not found`:** Install pnpm 10 globally with `npm install -g pnpm@10`.
- **`gtm: command not found`:** Either invoke via `node /path/to/gtm-sdk/packages/cli/dist/index.js`, add the shell alias, or run `pnpm setup` followed by `pnpm --dir packages/cli link --global`.
- **`permission denied` executing `dist/index.js`:** Run `pnpm -r build` (which sets mode `0o755` on both `packages/cli/dist/index.js` and `packages/mcp-server/dist/index.js`) or run via `node <path>`.
- **`pnpm -r test` fails in `apps/docs`:** Run `pnpm -r build` before `pnpm -r test` so `apps/docs/dist/` exists for the link checker.
- **`No git diff available` on `gtm sync` or `release-note`:** Confirm the target directory is a git repo with at least one commit and either a tag (`git tag v0.1.0`) or pass `--since <ref>`.
- **`Existing unmanaged post-tag hook found`:** `gtm hook install` and `gtm hook remove` intentionally refuse to overwrite or delete hooks lacking the `# gtm-sdk-managed-hook` marker.
- **MCP client fails to connect:** Verify the `--cwd` path exists, run `node /path/to/gtm-sdk/packages/mcp-server/dist/index.js --cwd /path/to/your-app` once to confirm no startup errors, and make sure Node.js is `>= 20.0.0`.
- **Release/deploy GitHub Actions skip publishing:** Configure `NPM_TOKEN`, `VSCE_PAT`, `OVSX_PAT`, `CLOUDFLARE_API_TOKEN`, and `CLOUDFLARE_ACCOUNT_ID` in GitHub repository secrets.

---

## License & Legal Notice

Licensed under the [PolyForm Noncommercial License 1.0.0](./LICENSE).

- Noncommercial, personal, educational, and research uses are permitted under the license terms.
- Repackaging, sublicensing, or reselling the toolkit for commercial purposes requires a separate commercial license from the maintainers.
- Maintainers publishing this repository publicly should add a `Required Notice: Copyright <Year> <Owner>` line (and, if desired, a separate commercial-use grant for internal use by for-profit startups).
