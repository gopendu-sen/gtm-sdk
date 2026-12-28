import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

export function resolveMcpServerEntry(): string | null {
  try {
    return require.resolve("@gtm-sdk/mcp-server");
  } catch {
    const siblingDist = path.resolve(__dirname, "../../../mcp-server/dist/index.js");
    if (existsSync(siblingDist)) {
      return siblingDist;
    }
    return null;
  }
}

export async function runServeCommand(cwd: string): Promise<number> {
  const entry = resolveMcpServerEntry();
  if (!entry) {
    throw new Error(
      "Could not locate @gtm-sdk/mcp-server. Install or build packages/mcp-server first.",
    );
  }

  const args = [entry, "--cwd", path.resolve(cwd)];
  return new Promise<number>((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      cwd: path.resolve(cwd),
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      resolve(code ?? 0);
    });
  });
}
