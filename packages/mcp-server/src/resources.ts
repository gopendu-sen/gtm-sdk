import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadBrandConfig, scanRepository, serializeBrandConfig } from "@gtm-sdk/core";
import type { McpState } from "./tools.js";

export const BRAND_CONFIG_URI = "gtm://brand-config";
export const LATEST_SIGNALS_URI = "gtm://latest-signals";

export function registerGtmResources(server: McpServer, state: McpState): void {
  server.registerResource(
    "brand-config",
    BRAND_CONFIG_URI,
    {
      title: "Brand Configuration",
      description: "Current .gtm/brand.yaml configuration (or defaults if missing).",
      mimeType: "application/yaml",
    },
    async (uri) => {
      const loaded = await loadBrandConfig(state.repoRoot);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/yaml",
            text: serializeBrandConfig(loaded.config),
          },
        ],
      };
    },
  );

  server.registerResource(
    "latest-signals",
    LATEST_SIGNALS_URI,
    {
      title: "Latest Repository Signals",
      description: "Cached capability inventory from the most recent local repository scan.",
      mimeType: "application/json",
    },
    async (uri) => {
      const signals = state.latestSignals ?? (await scanRepository({ repoRoot: state.repoRoot }));
      state.latestSignals = signals;
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(signals, null, 2),
          },
        ],
      };
    },
  );
}
