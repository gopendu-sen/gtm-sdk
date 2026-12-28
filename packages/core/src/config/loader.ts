import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { BrandConfigSchema, createDefaultBrandConfig, type BrandConfig } from "./schema.js";
import { isRealPathWithinRoot } from "./ignore.js";

export const BRAND_CONFIG_RELATIVE_PATH = path.posix.join(".gtm", "brand.yaml");

export interface LoadedBrandConfig {
  config: BrandConfig;
  configPath: string;
  exists: boolean;
}

export async function loadBrandConfig(repoRoot: string): Promise<LoadedBrandConfig> {
  const root = path.resolve(repoRoot);
  const configPath = path.join(root, BRAND_CONFIG_RELATIVE_PATH);

  if (!existsSync(configPath)) {
    return {
      config: createDefaultBrandConfig(path.basename(root)),
      configPath,
      exists: false,
    };
  }

  if (!(await isRealPathWithinRoot(root, configPath))) {
    throw new Error(
      `Refusing to read config outside repository root: ${BRAND_CONFIG_RELATIVE_PATH}`,
    );
  }

  const rawText = await readFile(configPath, "utf8");
  const parsed: unknown = parseYaml(rawText);
  const config = BrandConfigSchema.parse(parsed ?? {});
  return {
    config,
    configPath,
    exists: true,
  };
}

export function serializeBrandConfig(config: BrandConfig): string {
  const validated = BrandConfigSchema.parse(config);
  return stringifyYaml(validated, {
    indent: 2,
    lineWidth: 100,
  });
}

export function renderDefaultIgnoreFile(): string {
  return [
    "# Files and directories excluded from local repository scans.",
    ".env",
    ".env.*",
    ".env*",
    "*.pem",
    "*.key",
    "*.p12",
    "*.pfx",
    "secrets/**",
    "secrets.yaml",
    "secrets.yml",
    "secrets.json",
    "node_modules/**",
    "dist/**",
    "coverage/**",
    ".git/**",
    ".gtm/out/**",
    "",
  ].join("\n");
}
