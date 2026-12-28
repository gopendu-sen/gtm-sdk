import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  BRAND_CONFIG_RELATIVE_PATH,
  GTM_IGNORE_RELATIVE_PATH,
  createDefaultBrandConfig,
  renderDefaultIgnoreFile,
  serializeBrandConfig,
} from "@gtm-sdk/core";

export interface InitOptions {
  cwd: string;
  force?: boolean;
  name?: string;
}

export interface InitResult {
  created: string[];
  skipped: string[];
  gitignoreUpdated: boolean;
}

const OUT_GITIGNORE_ENTRY = ".gtm/out/";

export async function runInit(options: InitOptions): Promise<InitResult> {
  const root = path.resolve(options.cwd);
  const gtmDir = path.join(root, ".gtm");
  const outDir = path.join(gtmDir, "out");
  const brandPath = path.join(root, BRAND_CONFIG_RELATIVE_PATH);
  const ignorePath = path.join(root, GTM_IGNORE_RELATIVE_PATH);
  const gitignorePath = path.join(root, ".gitignore");

  const created: string[] = [];
  const skipped: string[] = [];

  await mkdir(outDir, { recursive: true });

  if (!existsSync(brandPath) || options.force) {
    const productName = options.name?.trim() || path.basename(root);
    const yaml = serializeBrandConfig(createDefaultBrandConfig(productName));
    await writeFile(brandPath, yaml, "utf8");
    created.push(BRAND_CONFIG_RELATIVE_PATH);
  } else {
    skipped.push(BRAND_CONFIG_RELATIVE_PATH);
  }

  if (!existsSync(ignorePath) || options.force) {
    await writeFile(ignorePath, renderDefaultIgnoreFile(), "utf8");
    created.push(GTM_IGNORE_RELATIVE_PATH);
  } else {
    skipped.push(GTM_IGNORE_RELATIVE_PATH);
  }

  let gitignoreUpdated = false;
  let gitignoreContent = "";
  if (existsSync(gitignorePath)) {
    gitignoreContent = await readFile(gitignorePath, "utf8");
  }
  const hasEntry = gitignoreContent
    .split(/\r?\n/)
    .some((line) => line.trim() === OUT_GITIGNORE_ENTRY || line.trim() === ".gtm/out");

  if (!hasEntry) {
    const prefix =
      gitignoreContent.length === 0
        ? ""
        : gitignoreContent.endsWith("\n")
          ? gitignoreContent
          : `${gitignoreContent}\n`;
    await writeFile(gitignorePath, `${prefix}${OUT_GITIGNORE_ENTRY}\n`, "utf8");
    gitignoreUpdated = true;
  }

  return { created, skipped, gitignoreUpdated };
}
