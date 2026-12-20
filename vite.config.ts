import { defineConfig } from "vitest/config";
export default defineConfig({
  build: {
    rolldownOptions: {
      input: ["index.html", "admin/index.html", "supplier/index.html"],
    },
  },
  test: { environment: "jsdom", maxWorkers: 2, testTimeout: 20000 },
});
