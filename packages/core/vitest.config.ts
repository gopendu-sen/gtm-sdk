import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "src/config/**/*.ts",
        "src/scanner/**/*.ts",
        "src/pipeline/**/*.ts",
        "src/verifier/**/*.ts",
      ],
      exclude: ["src/**/index.ts", "src/**/types.ts"],
      thresholds: {
        lines: 80,
      },
    },
  },
});
