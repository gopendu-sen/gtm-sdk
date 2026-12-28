import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { assertSafeOutputFilename } from "../src/output.js";
import { installHook, removeHook } from "../src/commands/hook.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.resolve(__dirname, "../../../tests/fixtures/sample-app");
const cliBin = path.resolve(__dirname, "../dist/index.js");

const tempDirs: string[] = [];

async function makeTempRepoCopy(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gtm-cli-test-"));
  tempDirs.push(dir);
  await cp(fixtureRoot, dir, { recursive: true });
  return dir;
}

function runCli(args: string[], cwd: string): string {
  return execFileSync(process.execPath, [cliBin, ...args], {
    cwd,
    encoding: "utf8",
  });
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("@gtm-sdk/cli", () => {
  it("validates output filenames against traversal", () => {
    expect(assertSafeOutputFilename("positioning-brief.md")).toBe("positioning-brief.md");
    expect(() => assertSafeOutputFilename("../escape.md")).toThrow();
    expect(() => assertSafeOutputFilename("/abs/path.md")).toThrow();
    expect(() => assertSafeOutputFilename("nested/file.md")).toThrow();
    expect(() => assertSafeOutputFilename("notes.txt")).toThrow();
  });

  it("scaffolds .gtm config and updates .gitignore via gtm init", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "gtm-cli-init-"));
    tempDirs.push(dir);

    const output = runCli(["init", "--name", "SampleCo"], dir);
    expect(output).toContain(".gtm/brand.yaml");
    expect(output).toContain(".gtm/ignore");
    expect(existsSync(path.join(dir, ".gtm", "brand.yaml"))).toBe(true);
    expect(existsSync(path.join(dir, ".gtm", "ignore"))).toBe(true);
    const gitignore = await readFile(path.join(dir, ".gitignore"), "utf8");
    expect(gitignore).toContain(".gtm/out/");

    // Second run is idempotent.
    const second = runCli(["init"], dir);
    expect(second).toContain("Kept existing");
  });

  it("executes gtm run against the sample repo and writes verified markdown", async () => {
    const dir = await makeTempRepoCopy();
    const output = runCli(["run", "landing-page", "--notes", "Target Stripe billing teams."], dir);
    expect(output).toContain("Goal: landing-page");
    expect(output).toContain("Stages: S1 -> S2 -> S3 -> S5");

    const generated = await readFile(path.join(dir, ".gtm", "out", "landing-page-copy.md"), "utf8");
    expect(generated).toContain("LedgerPulse");
    expect(generated).toContain("## Claim Verification");
    expect(generated).not.toContain("SUPER_SECRET_DO_NOT_READ");
  });

  it("runs gtm sync and manages optional git post-tag hooks", async () => {
    const dir = await makeTempRepoCopy();
    execFileSync("git", ["init", "-b", "main"], { cwd: dir });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
    execFileSync("git", ["config", "user.name", "Test User"], { cwd: dir });
    execFileSync("git", ["add", "README.md", "src/routes.ts", "package.json"], { cwd: dir });
    execFileSync("git", ["commit", "-m", "chore: initial"], { cwd: dir });
    execFileSync("git", ["tag", "v0.1.0"], { cwd: dir });

    // Generate artifact citing src/routes.ts
    runCli(["run", "positioning-brief"], dir);

    // Modify src/routes.ts and commit after tag
    const routesPath = path.join(dir, "src", "routes.ts");
    const routes = await readFile(routesPath, "utf8");
    await writeFile(routesPath, `${routes}\n// Updated route note\n`, "utf8");
    execFileSync("git", ["add", "src/routes.ts"], { cwd: dir });
    execFileSync("git", ["commit", "-m", "feat: update routes"], { cwd: dir });

    const syncOut = runCli(["sync"], dir);
    expect(syncOut).toContain("Diff baseline: v0.1.0");
    expect(syncOut).toContain("src/routes.ts");
    expect(syncOut).toContain("positioning-brief.md");

    const installRes = await installHook(dir);
    expect(installRes.changed).toBe(true);
    expect(existsSync(installRes.hookPath)).toBe(true);

    const removeOut = runCli(["hook", "remove"], dir);
    expect(removeOut).toContain("Removed post-tag reminder hook");
    expect(existsSync(installRes.hookPath)).toBe(false);

    // Refuse to clobber unmanaged hook
    await writeFile(path.join(dir, ".git", "hooks", "post-tag"), "#!/bin/sh\necho user\n", "utf8");
    await expect(installHook(dir)).rejects.toThrow(/unmanaged/i);
    await expect(removeHook(dir)).rejects.toThrow(/unmanaged/i);
  });

  it("prints help output cleanly", () => {
    const help = execFileSync(process.execPath, [cliBin, "--help"], { encoding: "utf8" });
    expect(help).toContain("init");
    expect(help).toContain("run");
    expect(help).toContain("sync");
    expect(help).toContain("hook");
    expect(help).toContain("serve");
  });
});
