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
const REQUEST_TIMEOUT_MS = 2_000;
const GATE_TIMEOUT_MS = 20_000;
const MAX_MODULE_REQUESTS = 40;
const MAX_MODULE_DEPTH = 2;

/** One GET against an app's own port. Resolves with status, content type and (capped) body. */
function requestDevApp(app, path, timeoutMs = REQUEST_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let settled = false;
    let watchdog;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      resolve(value);
    };
    const request = httpRequest(
      {
        hostname: "127.0.0.1",
        port: app.port,
        path,
        method: "GET",
      },
      (response) => {
        let body = "";
        let truncated = false;
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          if (truncated) return;
          body += chunk;
          if (body.length > MAX_BODY_BYTES) {
            // Keep whole lines: half a URL at the cap would read as a broken import.
            truncated = true;
            const cut = body.lastIndexOf("\n");
            body = cut === -1 ? "" : body.slice(0, cut + 1);
          }
        });
        response.on("end", () =>
          finish({
            status: response.statusCode,
            contentType: response.headers["content-type"] ?? "",
            body,
            truncated,
          }),
        );
        response.on("error", (error) =>
          finish({ error: error.code ?? error.message }),
        );
      },
    );
    // An idle socket is caught by the socket timeout; a response that keeps trickling and
    // never ends is caught only by this watchdog, so both have to give up.
    const watchdogTimer = setTimeout(
      () => request.destroy(new Error("probe timed out")),
      timeoutMs,
    );
    watchdog = watchdogTimer;
    watchdogTimer.unref?.();
    request.setTimeout(timeoutMs, () =>
      request.destroy(new Error("probe timed out")),
    );
    request.once("error", (error) =>
      finish({ error: error.code ?? error.message }),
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
// Anything that belongs to Vite's own client graph rather than the app: the client, the
// refresh preamble, virtual module ids and anything under node_modules. Matched by shape, not
// by the client's current name, so a rename or a preamble with a src does not fool the gate.
const NON_APP_SCRIPT =
  /(^|\/)(?:@(?:vite|react-refresh|id)(?:\/|$)|node_modules\/)/;
const JAVASCRIPT = /\b(?:javascript|ecmascript)\b/i;
const MODULE_IMPORT = /(?:from\s*|import\s*|import\(\s*)["']([^"']+)["']/g;
const UNRESOLVED =
  /Failed to run dependency scan|The following dependencies are imported but could not be resolved|Failed to resolve import/i;
const STALE_INSTALL_HINT =
  'If node_modules predates the monorepo, run "npm ci" in the repository root.';

/**
 * The module the page itself loads. Vite injects its own client script into the head, so the
 * first module script in the HTML is not the app's entry; take the first one that is the app's
 * own.
 */
function entryScript(html) {
  for (const match of html.matchAll(MODULE_SCRIPT)) {
    if (!NON_APP_SCRIPT.test(match[1])) return match[1];
  }
  return null;
}

/** Same-origin module URLs a transformed module imports. */
function importUrls(source) {
  return [
    ...new Set([...source.matchAll(MODULE_IMPORT)].map((match) => match[1])),
  ].filter((url) => url.startsWith("/"));
}

/**
 * A pre-bundled dependency. It is fetched and checked like any other module, but the walk does
 * not continue through it: Vite has already bundled it, it cannot carry an unresolved app
 * import, and the React dev bundle alone is far past the body cap.
 */
function isDependency(url) {
  return /(^|\/)node_modules\//.test(url);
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
  if (shell.error)
    throw new Error(
      `${app.prefix} on port ${app.port} is not answering yet: ${shell.error}`,
    );
  if (shell.truncated)
    throw new Error(
      `${app.prefix} answered more than ${MAX_BODY_BYTES} bytes of HTML, so its entry cannot be read`,
    );
  if (shell.status !== 200 || !shell.contentType.includes("text/html"))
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
  if (entry.error)
    throw new Error(`entry module ${entryPath} did not answer: ${entry.error}`);
  if (entry.truncated)
    throw new Error(
      `entry module ${entryPath} exceeded ${MAX_BODY_BYTES} bytes, so its imports cannot be read`,
    );
  if (entry.status !== 200 || !JAVASCRIPT.test(entry.contentType))
    throw new Error(
      `entry module ${entryPath} answered ${describeResponse(entry)} instead of JavaScript. ${STALE_INSTALL_HINT}`,
    );

  // Walk the module graph the way a browser would, a bounded number of levels deep. A module
  // that imports a broken module transforms fine itself, so a break only shows up where the
  // broken module is fetched, one level below its importer.
  const seen = new Set([entryPath]);
  let frontier = [entry.body];
  let budget = MAX_MODULE_REQUESTS;
  for (
    let depth = 1;
    depth <= MAX_MODULE_DEPTH && frontier.length && budget > 0;
    depth += 1
  ) {
    const urls = [...new Set(frontier.flatMap(importUrls))]
      .filter((url) => !seen.has(url))
      .slice(0, budget);
    if (!urls.length) return;
    for (const url of urls) seen.add(url);
    budget -= urls.length;
    const results = await Promise.all(
      urls.map(async (url) => ({ url, ...(await requestDevApp(app, url)) })),
    );
    const broken = results.find(
      (result) =>
        result.error ||
        result.status !== 200 ||
        result.contentType.includes("text/html") ||
        (result.truncated && !isDependency(result.url)),
    );
    if (broken) {
      if (broken.error)
        throw new Error(`${broken.url} did not answer: ${broken.error}`);
      if (broken.truncated)
        throw new Error(
          `${broken.url} exceeded ${MAX_BODY_BYTES} bytes, so its imports cannot be read`,
        );
      throw new Error(
        `${broken.url} (${depth} level${depth === 1 ? "" : "s"} below ${entryPath}) answered ${describeResponse(broken)} instead of a module. ${STALE_INSTALL_HINT}`,
      );
    }
    frontier = results
      .filter((result) => !result.truncated && !isDependency(result.url))
      .map((result) => result.body);
  }
}

/**
 * Wait until every Vite dev server serves its own base path and its own modules. Readiness is
 * decided by probing the server, never by what Vite prints: its banner is colourised and
 * reworded between versions, and a banner proves nothing about whether imports resolve.
 */
export async function waitForDevApps(children, timeoutMs = GATE_TIMEOUT_MS) {
  const byName = new Map(children.map((entry) => [entry.app.name, entry]));
  const pending = new Map(
    APPS.map((app) => [app.name, { app, last: "not checked" }]),
  );
  const deadline = Date.now() + timeoutMs;
  const timeoutError = () =>
    new Error(
      `Timed out waiting for Vite dev apps: ${[...pending.values()]
        .map(
          ({ app, last }) =>
            `${app.name} ${app.prefix} on port ${app.port}: ${last}`,
        )
        .join("; ")}`,
    );

  while (pending.size) {
    for (const [name, item] of pending) {
      if (Date.now() >= deadline) throw timeoutError();
      if (item.retryAt && Date.now() < item.retryAt) continue;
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
      try {
        await checkAppServes(item.app);
        pending.delete(name);
      } catch (error) {
        // Anything short of a full module walk is retried until the deadline: a server that is
        // still starting is not a broken app, and the deadline is what bounds the wait. Back
        // off after a failure so a broken graph is not re-walked every pass.
        item.last = error.message;
        item.backoff = Math.min((item.backoff ?? 250) * 2, 4_000);
        item.retryAt = Date.now() + item.backoff;
      }
    }
    if (!pending.size) {
      const exited = children.find((entry) => entry.child.exitCode !== null);
      if (exited)
        throw new Error(
          `${exited.app.name} exited after answering on port ${exited.app.port} (code ${exited.child.exitCode}), so something else is listening there`,
        );
      return;
    }
    if (Date.now() >= deadline) throw timeoutError();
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
