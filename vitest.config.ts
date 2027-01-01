import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@shop/core": fileURLToPath(new URL("./packages/core/src", import.meta.url)),
      "@shop/shared": fileURLToPath(new URL("./packages/shared/src", import.meta.url)),
      "@shop/contract": fileURLToPath(new URL("./packages/contract/src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    maxWorkers: 2,
    testTimeout: 20000,
    setupFiles: ["tests/setup.ts"],
    /**
     * The screens are exercised against the demo store, which is the dataset the suite was
     * written on: the storefront reads the API in a browser, and a test that wants that read
     * installs its own transport instead of reaching the network.
     */
    env: { VITE_CATALOG_SOURCE: "demo" },
  },
});
