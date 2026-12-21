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
  },
});
