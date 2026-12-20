#!/usr/bin/env node
/**
 * One origin, three apps: http://localhost:5170 serves the storefront at /, the super admin
 * at /admin/ and the supplier portal at /supplier/.
 *
 *   node scripts/serve-all.mjs            dev servers (vite, hot reload) behind the router
 *   node scripts/serve-all.mjs --preview  built output from apps/<app>/dist behind the router
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { APPS, ORIGIN_PORT, startPreviewServer, startProxy, stopServers } from "./app_servers.mjs";

const preview = process.argv.includes("--preview");

if (preview) {
  for (const app of APPS) {
    if (!existsSync(new URL(`../apps/${app.name}/dist/index.html`, import.meta.url).pathname)) {
      console.error(`apps/${app.name}/dist is missing. Run "npm run build" first.`);
      process.exit(1);
    }
  }
  const servers = [];
  for (const app of APPS) servers.push(await startPreviewServer(app));
  servers.push(await startProxy());
  console.log(`preview: http://localhost:${ORIGIN_PORT}/  |  /admin/  |  /supplier/`);
  process.on("SIGINT", async () => {
    await stopServers(servers);
    process.exit(0);
  });
} else {
  const children = APPS.map((app) => {
    const appDirectory = fileURLToPath(new URL(`../apps/${app.name}/`, import.meta.url));
    const appRequire = createRequire(new URL(`../apps/${app.name}/package.json`, import.meta.url));
    const vitePackagePath = appRequire.resolve("vite/package.json");
    const vitePackage = JSON.parse(readFileSync(vitePackagePath, "utf8"));
    const viteBin = typeof vitePackage.bin === "string" ? vitePackage.bin : vitePackage.bin?.vite;
    if (!viteBin) throw new Error(`Vite CLI is not declared in ${vitePackagePath}`);
    const viteCli = resolve(dirname(vitePackagePath), viteBin);
    return spawn(process.execPath, [viteCli, "--port", String(app.port), "--strictPort"], {
      cwd: appDirectory,
      stdio: "inherit",
    });
  });
  const proxy = await startProxy();
  console.log(`dev: http://localhost:${ORIGIN_PORT}/  |  /admin/  |  /supplier/`);
  const stop = async () => {
    for (const child of children) child.kill("SIGTERM");
    await stopServers([proxy]);
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
