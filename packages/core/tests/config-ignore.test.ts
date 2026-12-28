import { mkdtemp, rm, symlink, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  BrandConfigSchema,
  createDefaultBrandConfig,
  createIgnoreMatcher,
  isPathWithinRoot,
  isRealPathWithinRoot,
  loadBrandConfig,
  loadIgnoreMatcher,
  parseIgnoreLines,
  renderDefaultIgnoreFile,
  serializeBrandConfig,
} from "../src/config/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.resolve(__dirname, "../../../tests/fixtures/sample-app");

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gtm-core-config-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("BrandConfigSchema", () => {
  it("produces sensible defaults for an empty object", () => {
    const config = BrandConfigSchema.parse({});
    expect(config.version).toBe(1);
    expect(config.product_name).toBe("");
    expect(config.voice.tone).toBe("clear, direct, technical");
    expect(config.voice.banned_buzzwords).toContain("revolutionary");
    expect(config.cta.primary_label).toBe("Book a Demo");
    expect(config.ignore).toContain(".env*");
    expect(config.ignore).toContain("secrets/**");
  });

  it("loads and round-trips .gtm/brand.yaml from the fixture repository", async () => {
    const loaded = await loadBrandConfig(fixtureRoot);
    expect(loaded.exists).toBe(true);
    expect(loaded.config.product_name).toBe("LedgerPulse");
    expect(loaded.config.audience.primary_role).toBe("Billing engineers and finance ops leads");

    const serialized = serializeBrandConfig(loaded.config);
    expect(serialized).toContain("LedgerPulse");
    expect(serialized).toContain("version: 1");
  });

  it("returns default config when .gtm/brand.yaml is absent", async () => {
    const dir = await makeTempDir();
    const loaded = await loadBrandConfig(dir);
    expect(loaded.exists).toBe(false);
    expect(loaded.config.product_name).toBe(path.basename(dir));
    expect(createDefaultBrandConfig("Acme").product_name).toBe("Acme");
  });

  it("rejects invalid schema versions", () => {
    expect(() => BrandConfigSchema.parse({ version: 2 })).toThrow();
  });

  it("refuses to read .gtm/brand.yaml when symlinked outside repo root", async () => {
    const repoDir = await makeTempDir();
    const outsideDir = await makeTempDir();
    const outsideFile = path.join(outsideDir, "outside.yaml");
    await writeFile(outsideFile, "version: 1\nproduct_name: Outside\n", "utf8");
    await mkdir(path.join(repoDir, ".gtm"), { recursive: true });
    await symlink(outsideFile, path.join(repoDir, ".gtm", "brand.yaml"));

    await expect(loadBrandConfig(repoDir)).rejects.toThrow(/outside repository root/i);
  });
});

describe("ignore matcher", () => {
  it("parses comment lines and blank lines out of ignore files", () => {
    const lines = parseIgnoreLines("# comment\n\n  secrets/** \n*.local.md\n");
    expect(lines).toEqual(["secrets/**", "*.local.md"]);
  });

  it("blocks .env, secrets/, node_modules/, keys, and parent traversals", () => {
    const matcher = createIgnoreMatcher(["dist/**"]);
    expect(matcher.isIgnored(".env")).toBe(true);
    expect(matcher.isIgnored(".env.production")).toBe(true);
    expect(matcher.isIgnored("apps/api/.env.local")).toBe(true);
    expect(matcher.isIgnored("secrets/tokens.yaml")).toBe(true);
    expect(matcher.isIgnored("packages/a/secrets/key.txt")).toBe(true);
    expect(matcher.isIgnored("node_modules/fake-pkg/index.js")).toBe(true);
    expect(matcher.isIgnored("certs/private.pem")).toBe(true);
    expect(matcher.isIgnored("certs/server.key")).toBe(true);
    expect(matcher.isIgnored("secrets.yaml")).toBe(true);
    expect(matcher.isIgnored("../outside.txt")).toBe(true);
    expect(matcher.isIgnored("dist/index.js")).toBe(true);
    expect(matcher.isIgnored("README.md")).toBe(false);
    expect(matcher.isIgnored("src/env.ts")).toBe(false);
    expect(matcher.isIgnored("src/routes.ts")).toBe(false);
  });

  it("cannot be defeated by negation rules in user ignore files", async () => {
    const dir = await makeTempDir();
    await writeFile(path.join(dir, ".gitignore"), "!.env\n!secrets/**\n*.log\n", "utf8");
    await mkdir(path.join(dir, ".gtm"), { recursive: true });
    await writeFile(path.join(dir, ".gtm", "ignore"), "custom-private/**\n", "utf8");

    const matcher = await loadIgnoreMatcher(dir);
    expect(matcher.isIgnored(".env")).toBe(true);
    expect(matcher.isIgnored("secrets/api.txt")).toBe(true);
    expect(matcher.isIgnored("debug.log")).toBe(true);
    expect(matcher.isIgnored("custom-private/notes.md")).toBe(true);
    expect(matcher.isIgnored("src/index.ts")).toBe(false);
  });

  it("loads .gtm/ignore from fixture repo and validates root containment", async () => {
    const matcher = await loadIgnoreMatcher(fixtureRoot);
    expect(matcher.isIgnored("internal-notes/roadmap.md")).toBe(true);
    expect(matcher.isIgnored("draft.local.md")).toBe(true);
    expect(isPathWithinRoot(fixtureRoot, path.join(fixtureRoot, "README.md"))).toBe(true);
    expect(isPathWithinRoot(fixtureRoot, path.join(fixtureRoot, "..", "other"))).toBe(false);
    expect(await isRealPathWithinRoot(fixtureRoot, path.join(fixtureRoot, "README.md"))).toBe(true);
    expect(renderDefaultIgnoreFile()).toContain("secrets/**");
  });
});
