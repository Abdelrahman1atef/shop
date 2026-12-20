/**
 * One origin, three apps under path prefixes: / for the storefront, /admin/ and /supplier/
 * for the staff apps. Vite gives each app its own `base`, so a build's asset URLs already
 * carry the prefix; these servers only have to route the request to the right app.
 *
 * Used by `npm run dev`, `npm run preview` and `scripts/check-app-paths.mjs`.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

export const APPS = [
  { name: "customer-web", prefix: "/", port: 5173 },
  { name: "admin-web", prefix: "/admin/", port: 5174 },
  { name: "supplier-web", prefix: "/supplier/", port: 5175 },
];

export const ORIGIN_PORT = 5170;

function probeDevApp(app, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const request = httpRequest(
      {
        hostname: "127.0.0.1",
        port: app.port,
        path: app.prefix,
        method: "GET",
      },
      (response) => {
        response.resume();
        resolve({
          status: response.statusCode,
          contentType: response.headers["content-type"] ?? "",
        });
      },
    );
    request.setTimeout(timeoutMs, () =>
      request.destroy(new Error("probe timed out")),
    );
    request.once("error", (error) =>
      resolve({ error: error.code ?? error.message }),
    );
    request.end();
  });
}

/** Wait until every Vite dev server answers its own base path before starting the proxy. */
export async function waitForDevApps(children, timeoutMs = 30_000) {
  const byName = new Map(children.map((entry) => [entry.app.name, entry]));
  const pending = new Map(
    APPS.map((app) => [app.name, { app, last: "not checked" }]),
  );
  const deadline = Date.now() + timeoutMs;

  while (pending.size) {
    for (const [name, item] of pending) {
      const entry = byName.get(name);
      if (!entry) throw new Error(`No Vite process was started for ${name}`);
      if (entry.startupError) {
        throw new Error(
          `${name} failed to start on port ${item.app.port}: ${entry.startupError.message}`,
        );
      }
      if (entry.child.exitCode !== null) {
        const tail = entry.output
          ?.trim()
          .split(/\r?\n/)
          .filter((line) => line.startsWith("Error") || !/^\s/.test(line))
          .slice(-5)
          .join(" | ");
        throw new Error(
          `${name} exited before answering ${item.app.prefix} on port ${item.app.port} (code ${entry.child.exitCode})${tail ? `: ${tail}` : ""}`,
        );
      }
      if (!entry.viteReady) {
        item.last = "Vite has not announced its expected local URL";
        continue;
      }
      const result = await probeDevApp(item.app);
      item.last = result.status
        ? `HTTP ${result.status} (${result.contentType || "unknown content type"})`
        : String(result.error);
      if (result.status === 200 && result.contentType.includes("text/html"))
        pending.delete(name);
    }
    if (!pending.size) return;
    if (Date.now() >= deadline) {
      const details = [...pending.values()]
        .map(
          ({ app, last }) =>
            `${app.name} ${app.prefix} on port ${app.port}: ${last}`,
        )
        .join("; ");
      throw new Error(`Timed out waiting for Vite dev apps: ${details}`);
    }
    await delay(250);
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/** Serves one app's build output under its own base prefix, with SPA fallback. */
export function startPreviewServer(app, { port = app.port } = {}) {
  const dist = fileURLToPath(
    new URL(`../apps/${app.name}/dist/`, import.meta.url),
  );
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    let pathname = decodeURIComponent(url.pathname);
    if (app.prefix !== "/") {
      if (!pathname.startsWith(app.prefix)) {
        response.writeHead(404).end("not found");
        return;
      }
      pathname = "/" + pathname.slice(app.prefix.length);
    }
    let file = resolve(dist, `.${pathname}`);
    const relativePath = relative(dist, file);
    if (relativePath.startsWith("..") || isAbsolute(relativePath)) {
      response.writeHead(403).end("forbidden");
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      file = join(dist, "index.html");
    }
    const type = MIME[extname(file)] ?? "application/octet-stream";
    response.writeHead(200, { "content-type": type });
    createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

/** Routes /admin/* and /supplier/* to their app, everything else to the storefront. */
export function startProxy({ port = ORIGIN_PORT } = {}) {
  const server = createServer((request, response) => {
    const path = request.url ?? "/";
    const target =
      APPS.find((app) => app.prefix !== "/" && path.startsWith(app.prefix)) ??
      APPS[0];
    const forwarded = httpRequest(
      {
        hostname: "127.0.0.1",
        port: target.port,
        path,
        method: request.method,
        headers: { ...request.headers, host: `127.0.0.1:${target.port}` },
      },
      (upstream) => {
        response.writeHead(upstream.statusCode ?? 502, upstream.headers);
        upstream.pipe(response);
      },
    );
    forwarded.on("error", () => {
      response.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
      response.end(
        `no app listening for ${target.prefix} (${target.name}) on port ${target.port}`,
      );
    });
    request.pipe(forwarded);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

export async function stopServers(servers) {
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections?.();
        }),
    ),
  );
}
