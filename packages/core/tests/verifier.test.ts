import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { scanRepository } from "../src/scanner/index.js";
import { applyVerificationToDraft, verifyClaims } from "../src/verifier/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.resolve(__dirname, "../../../tests/fixtures/sample-app");

describe("claim verifier", () => {
  it("classifies verified, exaggerated, and unsupported claims accurately", async () => {
    const signals = await scanRepository({ repoRoot: fixtureRoot });
    const draft = [
      "# Draft Copy",
      "",
      "- Reconciles Stripe invoice webhooks against local PostgreSQL ledger entries (`src/reconciler.ts#reconcileInvoices`).",
      "- Runs 10x faster than manual spreadsheets.",
      "- Enterprise SSO included out of the box.",
      "- Calls nonexistent `/api/quantum-sync` endpoint.",
      "- Ships multi-currency FX adjustment reports today.",
    ].join("\n");

    const result = verifyClaims(draft, signals);
    expect(result.summary.verified).toBe(1);
    expect(result.summary.exaggerated).toBe(2);
    expect(result.summary.unsupported).toBe(2);

    const verified = result.claims.find((c) => c.status === "Verified");
    expect(verified?.filePath).toBe("src/reconciler.ts");
    expect(verified?.symbol).toBe("reconcileInvoices");

    const rewritten = applyVerificationToDraft(draft, result);
    const [body = "", auditTable = ""] = rewritten.split("## Claim Verification");
    expect(rewritten).toContain("## Claim Verification");
    expect(body).not.toContain("10x faster");
    expect(body).toContain("[unverified claim removed]");
    expect(body).not.toContain("Enterprise SSO included");
    expect(body).not.toContain("/api/quantum-sync");
    expect(body).toContain("planned; not yet implemented");
    expect(auditTable).toContain("Verified");
    expect(auditTable).toContain("Exaggerated");
    expect(auditTable).toContain("Unsupported");
  });

  it("flags nonexistent cited file paths as Unsupported", async () => {
    const signals = await scanRepository({ repoRoot: fixtureRoot });
    const draft = "- Processes billing events in `src/missing-file.ts`.";
    const result = verifyClaims(draft, signals);
    expect(result.claims[0]?.status).toBe("Unsupported");
    expect(result.claims[0]?.note).toContain("src/missing-file.ts");
  });
});
