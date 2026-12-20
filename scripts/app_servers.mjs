/**
 * One origin, three apps under path prefixes: / for the storefront, /admin/ and /supplier/
 * for the staff apps. Vite gives each app its own `base`, so a build's asset URLs already
 * carry the prefix; these servers only have to route the request to the right app.
 *
 * Used by `npm run dev`, `npm run preview` and `scripts/check-app-paths.mjs`.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { extname, join, normalize } from "node:path";

export const APPS = [
  { name: "customer-web", prefix: "/", port: 5173 },
  { name: "admin-web", prefix: "/admin/", port: 5174 },
  { name: "supplier-web", prefix: "/supplier/", port: 5175 },
];

export const ORIGIN_PORT = 5170;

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
  const dist = new URL(`../apps/${app.name}/dist/`, import.meta.url).pathname;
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
    let file = normalize(join(dist, pathname));
    if (!file.startsWith(dist)) {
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
      response.end(`no app listening on port ${target.port}`);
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
