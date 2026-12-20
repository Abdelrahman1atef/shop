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
import {
  APPS,
  ORIGIN_PORT,
  startPreviewServer,
  startProxy,
  stopServers,
  waitForDevApps,
} from "./app_servers.mjs";

const preview = process.argv.includes("--preview");

if (preview) {
  for (const app of APPS) {
    if (
      !existsSync(
        fileURLToPath(
          new URL(`../apps/${app.name}/dist/index.html`, import.meta.url),
        ),
      )
    ) {
      console.error(
        `apps/${app.name}/dist is missing. Run "npm run build" first.`,
      );
      process.exit(1);
    }
  }
  const servers = [];
  for (const app of APPS) servers.push(await startPreviewServer(app));
  servers.push(await startProxy());
  console.log(
    `preview: http://localhost:${ORIGIN_PORT}/  |  /admin/  |  /supplier/`,
  );
  process.on("SIGINT", async () => {
    await stopServers(servers);
    process.exit(0);
  });
} else {
  async function stopChildren(children) {
    for (const { child } of children) {
      if (child.exitCode === null) child.kill("SIGTERM");
    }
    await Promise.all(
      children.map(
        ({ child }) =>
          new Promise((resolve) => {
            if (child.exitCode !== null) return resolve();
            const timer = setTimeout(resolve, 2_000);
            timer.unref();
            child.once("exit", () => {
              clearTimeout(timer);
              resolve();
            });
          }),
      ),
    );
  }

  async function runDev() {
    const children = APPS.map((app) => {
      const appDirectory = fileURLToPath(
        new URL(`../apps/${app.name}/`, import.meta.url),
      );
      const appRequire = createRequire(
        new URL(`../apps/${app.name}/package.json`, import.meta.url),
      );
      const vitePackagePath = appRequire.resolve("vite/package.json");
      const vitePackage = JSON.parse(readFileSync(vitePackagePath, "utf8"));
      const viteBin =
        typeof vitePackage.bin === "string"
          ? vitePackage.bin
          : vitePackage.bin?.vite;
      if (!viteBin)
        throw new Error(`Vite CLI is not declared in ${vitePackagePath}`);
      const child = spawn(
        process.execPath,
        [
          resolve(dirname(vitePackagePath), viteBin),
          "--port",
          String(app.port),
          "--strictPort",
        ],
        {
          cwd: appDirectory,
          stdio: ["inherit", "pipe", "pipe"],
        },
      );
      const entry = {
        app,
        child,
        startupError: null,
        output: "",
      };
      // Both listeners are attached here, synchronously, before this callback returns and
      // before anything is awaited, so no early output is lost. The output is diagnostic
      // only: readiness is decided by probing the server, never by what Vite prints.
      const forwardOutput = (stream, chunk) => {
        entry.output = (entry.output + chunk.toString()).slice(-8_000);
        if (stream === "stdout") process.stdout.write(chunk);
        else process.stderr.write(chunk);
      };
      child.stdout.on("data", (chunk) => forwardOutput("stdout", chunk));
      child.stderr.on("data", (chunk) => forwardOutput("stderr", chunk));
      child.once("error", (error) => {
        entry.startupError = error;
      });
      return entry;
    });

    let proxy;
    let ready = false;
    let stopping = false;
    const stop = async () => {
      if (stopping) return;
      stopping = true;
      await stopChildren(children);
      if (proxy) await stopServers([proxy]);
      process.exit(0);
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    for (const { app, child } of children) {
      child.once("exit", (code, signal) => {
        if (ready && !stopping) {
          console.error(
            `${app.name} exited unexpectedly (code ${code ?? "none"}, signal ${signal ?? "none"})`,
          );
        }
      });
    }

    try {
      await waitForDevApps(children);
      if (stopping) return;
      try {
        proxy = await startProxy();
      } catch (error) {
        throw new Error(
          `Dev proxy failed to listen on port ${ORIGIN_PORT}: ${error.message}`,
        );
      }
      if (stopping) {
        await stopServers([proxy]);
        return;
      }
      ready = true;
      console.log(
        `dev: http://localhost:${ORIGIN_PORT}/  |  /admin/  |  /supplier/`,
      );
    } catch (error) {
      if (stopping) return;
      console.error(`Dev server startup failed: ${error.message}`);
      await stopChildren(children);
      if (proxy) await stopServers([proxy]);
      process.exitCode = 1;
    }
  }

  await runDev();
}
