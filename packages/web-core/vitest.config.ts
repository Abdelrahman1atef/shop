import { defineConfig } from "vitest/config";

/**
 * The package runs its own suite without the repository's config, so it keeps
 * working after it is lifted into its own repository. Node is the default
 * environment; a React test asks for jsdom with a per-file docblock.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    testTimeout: 20000,
  },
});
