import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  base: "/supplier/",
  publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
  build: { outDir: "dist", emptyOutDir: true },
});
