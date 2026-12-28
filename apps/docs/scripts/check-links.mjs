import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../dist");

const PROHIBITED_TERMS = [
  ["j", "t", "b", "d"].join(""),
  ["a", "a", "r", "r", "r"].join(""),
  ["d", "u", "n", "f", "o", "r", "d"].join(""),
  ["o", "b", "v", "i", "o", "u", "s", "l", "y", " ", "a", "w", "e", "s", "o", "m", "e"].join(""),
  ["r", "a", "s", "k", "i", "n"].join(""),
];

async function collectHtmlFiles(dir) {
  const results = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectHtmlFiles(full)));
    } else if (entry.name.endsWith(".html")) {
      results.push(full);
    }
  }
  return results;
}

if (!existsSync(distDir)) {
  console.error(`Missing docs build output at ${distDir}. Run build first.`);
  process.exit(1);
}

const htmlFiles = await collectHtmlFiles(distDir);
if (htmlFiles.length === 0) {
  console.error("No HTML files generated in apps/docs/dist.");
  process.exit(1);
}

const errors = [];

for (const htmlPath of htmlFiles) {
  const content = await readFile(htmlPath, "utf8");
  const lower = content.toLowerCase();

  for (const term of PROHIBITED_TERMS) {
    if (lower.includes(term)) {
      errors.push(`${path.relative(distDir, htmlPath)}: prohibited term detected`);
    }
  }

  for (const match of content.matchAll(/\bhref="([^"]+)"/g)) {
    const href = match[1] ?? "";
    if (
      !href ||
      href.startsWith("http://") ||
      href.startsWith("https://") ||
      href.startsWith("mailto:") ||
      href.startsWith("#")
    ) {
      continue;
    }

    const cleanHref = href.split("#")[0]?.split("?")[0] ?? "";
    if (!cleanHref) {
      continue;
    }

    const resolved = cleanHref.startsWith("/")
      ? path.join(distDir, cleanHref)
      : path.resolve(path.dirname(htmlPath), cleanHref);

    const exists =
      existsSync(resolved) ||
      existsSync(path.join(resolved, "index.html")) ||
      existsSync(`${resolved}.html`);

    if (!exists) {
      errors.push(`${path.relative(distDir, htmlPath)}: broken internal link '${href}'`);
    }
  }
}

if (errors.length > 0) {
  console.error("Docs verification failed:\n" + errors.join("\n"));
  process.exit(1);
}

console.log(`Verified ${htmlFiles.length} generated HTML pages with zero broken internal links.`);
