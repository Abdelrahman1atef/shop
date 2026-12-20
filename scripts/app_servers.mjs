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

const MAX_BODY_BYTES = 256 * 1024;

/** One GET against an app's own port. Resolves with status, content type and (capped) body. */
function requestDevApp(app, path, timeoutMs = 2_000) {
  return new Promise((resolve) => {
    const request = httpRequest(
      {
        hostname: "127.0.0.1",
        port: app.port,
        path,
        method: "GET",
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          if (body.length < MAX_BODY_BYTES) body += chunk;
        });
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            contentType: response.headers["content-type"] ?? "",
            body,
          }),
        );
        response.on("error", (error) =>
          resolve({ error: error.code ?? error.message }),
        );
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

function describeResponse(result) {
  return result.error
    ? String(result.error)
    : `HTTP ${result.status} (${result.contentType || "unknown content type"})`;
}

const MODULE_SCRIPT =
  /<script[^>]+type=["']module["'][^>]*\ssrc=["']([^"']+)["']/gi;
const VITE_CLIENT = /(^|\/)@(?:vite\/client|react-refresh)(?:[?#]|$)/;
const JAVASCRIPT = /\b(?:javascript|ecmascript)\b/i;
const MODULE_IMPORT = /(?:from\s*|import\s*|import\(\s*)["']([^"']+)["']/g;
const MAX_FOLLOWED_IMPORTS = 15;
const UNRESOLVED =
  /Failed to run dependency scan|The following dependencies are imported but could not be resolved|Failed to resolve import/i;
const STALE_INSTALL_HINT =
  'If node_modules predates the monorepo, run "npm ci" in the repository root.';

/**
 * The module the page itself loads. Vite injects its own client script into the head, so the
 * first module script in the HTML is not the app's entry; skip the client and the refresh
 * preamble and take the first script that is the app's own.
 */
function entryScript(html) {
  for (const match of html.matchAll(MODULE_SCRIPT)) {
    if (!VITE_CLIENT.test(match[1])) return match[1];
  }
  return null;
}

/** The first concrete unresolved import in a child's output, if it names one. */
function unresolvedDetail(output) {
  const named = output.match(
    /Failed to resolve import ["']([^"']+)["'] from ["']([^"']+)["']/i,
  );
  if (named) return `"${named[1]}" from ${named[2]}`;
  const listed = output.match(
    /imported but could not be resolved:\s*\n\s*(\S+)/i,
  );
  if (listed) return `${listed[1]} (and others)`;
  return "Vite reported unresolved dependencies";
}

/**
 * Loads an app the way a browser does: the HTML shell, the module entry the shell points at,
 * then that module's own imports. A bare 200 on the base path proves nothing, because Vite
 * answers 200 with the HTML shell for any route, and it answers 200 for an entry module whose
 * own imports are fine. A stale install (a node_modules without the workspace packages) only
 * shows up one level down, at the first module that imports something unresolvable.
 */
async function checkAppServes(app) {
  const shell = await requestDevApp(app, app.prefix);
  if (
    shell.error ||
    shell.status !== 200 ||
    !shell.contentType.includes("text/html")
  )
    throw new Error(
      `${app.prefix} answered ${describeResponse(shell)} instead of the HTML shell`,
    );

  const script = entryScript(shell.body);
  if (!script)
    throw new Error(`${app.prefix} served an HTML shell with no module entry`);
  const entryPath = script.startsWith(app.prefix)
    ? script
    : app.prefix + script.replace(/^\/+/, "");

  const entry = await requestDevApp(app, entryPath);
  if (
    entry.error ||
    entry.status !== 200 ||
    !JAVASCRIPT.test(entry.contentType)
  )
    throw new Error(
      `entry module ${entryPath} answered ${describeResponse(entry)} instead of JavaScript. ${STALE_INSTALL_HINT}`,
    );

  const imports = [
    ...new Set(
      [...entry.body.matchAll(MODULE_IMPORT)].map((match) => match[1]),
    ),
  ]
    .filter((url) => url.startsWith("/"))
    .slice(0, MAX_FOLLOWED_IMPORTS);
  const results = await Promise.all(
    imports.map(async (url) => ({ url, ...(await requestDevApp(app, url)) })),
  );
  const broken = results.find(
    (result) =>
      result.error ||
      result.status !== 200 ||
      result.contentType.includes("text/html"),
  );
  if (broken)
    throw new Error(
      `${broken.url} (imported by ${entryPath}) answered ${describeResponse(broken)} instead of a module. ${STALE_INSTALL_HINT}`,
    );
}

/** Wait until every Vite dev server serves its own base path and its own modules. */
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
      if (entry.output && UNRESOLVED.test(entry.output)) {
        throw new Error(
          `${name} cannot resolve its imports: ${unresolvedDetail(entry.output)}. ${STALE_INSTALL_HINT}`,
        );
      }
      if (!entry.viteReady) {
        item.last = "Vite has not announced its expected local URL";
        continue;
      }
      try {
        await checkAppServes(item.app);
        pending.delete(name);
      } catch (error) {
        item.last = error.message;
        item.failures = (item.failures ?? 0) + 1;
        if (item.failures >= 2)
          throw new Error(
            `${name} started but cannot serve its own modules: ${error.message}`,
          );
      }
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
