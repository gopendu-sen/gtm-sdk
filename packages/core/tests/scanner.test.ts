import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  extractDocSummary,
  extractPackageManifest,
  extractRoutesAndSymbols,
  getGitDiffSummary,
  getLatestTag,
  isValidGitRef,
  scanRepository,
} from "../src/scanner/index.js";
import { createIgnoreMatcher } from "../src/config/ignore.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.resolve(__dirname, "../../../tests/fixtures/sample-app");
const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gtm-core-scan-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("scanner", () => {
  it("extracts docs, manifests, routes, and symbols while never reading ignored secrets", async () => {
    const signals = await scanRepository({ repoRoot: fixtureRoot });

    expect(signals.repoName).toBe("LedgerPulse");
    expect(signals.files).toContain("README.md");
    expect(signals.files).toContain("docs/architecture.md");
    expect(signals.files).toContain("package.json");
    expect(signals.files).toContain("src/reconciler.ts");
    expect(signals.files).toContain("src/routes.ts");

    // Ignored files must never appear in inventory or extracted text.
    expect(signals.files).not.toContain(".env");
    expect(signals.files).not.toContain("secrets/tokens.yaml");
    expect(signals.files).not.toContain("certs/private.pem");
    expect(signals.files).not.toContain("node_modules/fake-pkg/index.js");
    expect(signals.files).not.toContain("internal-notes/roadmap.md");

    const serialized = JSON.stringify(signals);
    expect(serialized).not.toContain("SUPER_SECRET_DO_NOT_READ");
    expect(serialized).not.toContain("SECRET_TOKEN_DO_NOT_READ");
    expect(serialized).not.toContain("PRIVATE_KEY_SENTINEL_DO_NOT_READ");
    expect(serialized).not.toContain("NODE_MODULES_DO_NOT_READ");
    expect(serialized).not.toContain("CONFIDENTIAL_INTERNAL_NOTE_DO_NOT_READ");

    expect(signals.routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: "GET", path: "/api/health", filePath: "src/routes.ts" }),
        expect.objectContaining({
          method: "POST",
          path: "/api/reconcile",
          filePath: "src/routes.ts",
        }),
        expect.objectContaining({
          method: "GET",
          path: "/api/mismatches/export",
          filePath: "src/routes.ts",
        }),
      ]),
    );

    expect(signals.symbols).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "WebhookInvoiceSchema", kind: "schema" }),
        expect.objectContaining({ name: "reconcileInvoices", kind: "function" }),
        expect.objectContaining({ name: "exportMismatchesCsv", kind: "function" }),
        expect.objectContaining({ name: "registerRoutes", kind: "function" }),
      ]),
    );

    expect(signals.capabilities.planned.length).toBeGreaterThanOrEqual(1);
    expect(signals.capabilities.constraints.length).toBeGreaterThanOrEqual(1);
  });

  it("blocks symlinked files escaping repository root", async () => {
    const repo = await makeTempDir();
    const outside = await makeTempDir();
    await writeFile(path.join(outside, "leak.md"), "OUTSIDE_LEAK_SENTINEL", "utf8");
    await writeFile(path.join(repo, "README.md"), "# SafeApp\n- Runs locally.\n", "utf8");
    await symlink(path.join(outside, "leak.md"), path.join(repo, "leak.md"));

    const signals = await scanRepository({ repoRoot: repo });
    expect(signals.files).toEqual(["README.md"]);
    expect(JSON.stringify(signals)).not.toContain("OUTSIDE_LEAK_SENTINEL");
  });

  it("parses pyproject.toml, Cargo.toml, go.mod, Python, Go, and Next.js routes", () => {
    const pyManifest = extractPackageManifest(
      "pyproject.toml",
      '[project]\nname = "demo-py"\nversion = "0.2.0"\ndescription = "Python demo"\ndependencies = ["fastapi>=0.115", "pydantic>=2"]\n',
    );
    expect(pyManifest?.kind).toBe("python");
    expect(pyManifest?.dependencies).toEqual(["fastapi", "pydantic"]);

    const cargoManifest = extractPackageManifest(
      "Cargo.toml",
      '[package]\nname = "demo-rs"\nversion = "0.1.0"\ndescription = "Rust tool"\n\n[dependencies]\nserde = "1.0"\ntokio = { version = "1.0" }\n',
    );
    expect(cargoManifest?.kind).toBe("rust");
    expect(cargoManifest?.dependencies).toEqual(["serde", "tokio"]);

    const goManifest = extractPackageManifest(
      "go.mod",
      "module github.com/acme/demo\n\nrequire github.com/go-chi/chi/v5 v5.1.0\n",
    );
    expect(goManifest?.kind).toBe("go");
    expect(goManifest?.dependencies).toContain("github.com/go-chi/chi/v5");

    const next = extractRoutesAndSymbols(
      "app/api/status/route.ts",
      "export async function GET() { return new Response('ok'); }\n",
    );
    expect(next.routes).toContainEqual(
      expect.objectContaining({ method: "GET", path: "/api/status" }),
    );

    const py = extractRoutesAndSymbols(
      "server.py",
      '@app.post("/items")\nasync def create_item():\n    pass\nclass ItemService:\n    pass\n',
    );
    expect(py.routes).toContainEqual(expect.objectContaining({ method: "POST", path: "/items" }));
    expect(py.symbols.map((s) => s.name)).toEqual(
      expect.arrayContaining(["create_item", "ItemService"]),
    );

    const go = extractRoutesAndSymbols(
      "service.go",
      "package service\nfunc SyncLedger() {}\ntype LedgerEntry struct{}\n",
    );
    expect(go.symbols.map((s) => s.name)).toEqual(
      expect.arrayContaining(["SyncLedger", "LedgerEntry"]),
    );

    const doc = extractDocSummary(
      "README.md",
      "# Tool\nSummary line.\n## Roadmap\n- Planned SSO export\n## Requirements\n- Requires Node 20+\n",
    );
    expect(doc.plannedItems).toEqual(["Planned SSO export"]);
    expect(doc.constraintItems).toEqual(["Requires Node 20+"]);
  });

  it("extracts git diffs since the latest tag and excludes ignored files", async () => {
    const repo = await makeTempDir();
    execFileSync("git", ["init", "-b", "main"], { cwd: repo });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repo });
    execFileSync("git", ["config", "user.name", "Test User"], { cwd: repo });

    await writeFile(path.join(repo, "README.md"), "# SyncApp\n- Initial feature.\n", "utf8");
    await writeFile(path.join(repo, "src.ts"), "export function alpha() {}\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: repo });
    execFileSync("git", ["commit", "-m", "chore: initial"], { cwd: repo });
    execFileSync("git", ["tag", "v0.1.0"], { cwd: repo });

    await mkdir(path.join(repo, "secrets"), { recursive: true });
    await writeFile(path.join(repo, "secrets", "prod.yaml"), "SECRET_DIFF_VALUE", "utf8");
    await writeFile(
      path.join(repo, "src.ts"),
      "export function alpha() {}\nexport function beta() {}\n",
      "utf8",
    );
    execFileSync("git", ["add", "."], { cwd: repo });
    execFileSync("git", ["commit", "-m", "feat: add beta export"], { cwd: repo });

    expect(await getLatestTag(repo)).toBe("v0.1.0");
    expect(isValidGitRef("v0.1.0")).toBe(true);
    expect(isValidGitRef("--exec=evil")).toBe(false);
    expect(isValidGitRef("v1..v2")).toBe(false);

    const diff = await getGitDiffSummary(repo, createIgnoreMatcher());
    expect(diff?.sinceRef).toBe("v0.1.0");
    expect(diff?.changedFiles.map((f) => f.filePath)).toEqual(["src.ts"]);
    expect(diff?.diffExcerpt).not.toContain("SECRET_DIFF_VALUE");

    const diffScan = await scanRepository({ repoRoot: repo, mode: "diff" });
    expect(diffScan.mode).toBe("diff");
    expect(diffScan.gitDiff?.commits[0]).toContain("feat: add beta export");
    expect(diffScan.files).not.toContain("secrets/prod.yaml");
  });
});
