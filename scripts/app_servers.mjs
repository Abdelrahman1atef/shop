/**
 * One origin, three apps under path prefixes: / for the storefront, /admin/ and /supplier/
 * for the staff apps. Vite gives each app its own `base`, so a build's asset URLs already
 * carry the prefix; these servers only have to route the request to the right app.
 *
 * Used by `npm run dev`, `npm run preview` and `scripts/check-app-paths.mjs`.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { connect } from "node:net";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

export const APPS = [
  { name: "customer-web", prefix: "/", port: 5173 },
  { name: "admin-web", prefix: "/admin/", port: 5174 },
  { name: "supplier-web", prefix: "/supplier/", port: 5175 },
];

export const ORIGIN_PORT = 5170;

/**
 * The marketplace API, served under the same origin as the three apps.
 *
 * The browser talks to /api/v1 on :5170 exactly as it will in production, so the session cookie
 * and the CSRF header are first-party in development too and there is no CORS path that only
 * exists locally. Set API_PORT to move it.
 */
export const API_PORT = Number(process.env.API_PORT ?? 4000);

/**
 * The loopback addresses a dev server can end up on.
 *
 * Vite's default `server.host` is the name `localhost`, and it hands that name straight to
 * `server.listen()`, so the address family is decided by the platform's resolver: Linux with
 * only `127.0.0.1 localhost` in its hosts file binds IPv4, while Windows resolves `localhost`
 * to `::1` first and binds IPv6 only. A probe pinned to one family therefore reports a healthy
 * server as refused on the other, which is what the Windows launcher saw. Both are tried, and
 * whichever one answers is remembered.
 */
export const LOOPBACK_HOSTS = ["127.0.0.1", "::1"];

const CONNECT_TIMEOUT_MS = 300;
const CONNECTION_ERRORS = /ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|EADDRNOTAVAIL|EPROTO|ETIMEDOUT/;

/** port -> the loopback address that answered on it, once one has. */
const REACHABLE_HOST = new Map();

/** Forgets the remembered address for a port, so the next probe looks again. */
export function forgetReachableHost(port) {
  REACHABLE_HOST.delete(port);
}

/** Whether a TCP connection to this address and port is accepted. */
function canConnect(host, port) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = connect({ host, port });
    const finish = (reached) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(reached);
    };
    socket.setTimeout(CONNECT_TIMEOUT_MS, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

/**
 * The loopback address this port accepts on. A port that nothing answers on yet falls back to
 * the first family, and the request that follows is what decides; a successful connection is
 * remembered so the hot path stays one probe per server.
 */
export async function reachableHost(port) {
  const remembered = REACHABLE_HOST.get(port);
  if (remembered) return remembered;
  for (const host of LOOPBACK_HOSTS) {
    if (await canConnect(host, port)) {
      REACHABLE_HOST.set(port, host);
      return host;
    }
  }
  return LOOPBACK_HOSTS[0];
}

const MAX_BODY_BYTES = 256 * 1024;
const REQUEST_TIMEOUT_MS = 2_000;
const GATE_TIMEOUT_MS = 20_000;
const MAX_MODULE_REQUESTS = 40;
const MAX_MODULE_DEPTH = 2;

/** One GET against one address. Resolves with status, content type and (capped) body. */
function requestOnce(host, app, path, timeoutMs) {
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
        hostname: host,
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

/**
 * One GET against an app's own port, on the loopback address that app actually listens on.
 *
 * The address is discovered rather than assumed: the first attempt uses the remembered one, and
 * a connection refused there is retried once on the other family, so a server that came up on
 * `::1` is not reported as down by a probe that only ever tried `127.0.0.1`.
 */
export async function requestDevApp(app, path, timeoutMs = REQUEST_TIMEOUT_MS) {
  const host = await reachableHost(app.port);
  const result = await requestOnce(host, app, path, timeoutMs);
  if (!result.error || !CONNECTION_ERRORS.test(String(result.error))) return result;
  const other = LOOPBACK_HOSTS.find((candidate) => candidate !== host);
  if (!other) return result;
  const retried = await requestOnce(other, app, path, timeoutMs);
  if (retried.error) forgetReachableHost(app.port);
  else REACHABLE_HOST.set(app.port, other);
  return retried;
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
export async function checkAppServes(app) {
  const shell = await requestDevApp(app, app.prefix);
  if (shell.error)
    throw new Error(
      `${app.prefix} on port ${app.port} is not answering yet on ${LOOPBACK_HOSTS.join(" or ")}: ${shell.error}`,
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
    if (path === "/api" || path.startsWith("/api/")) {
      const upstream = httpRequest(
        {
          hostname: "127.0.0.1",
          port: API_PORT,
          path,
          method: request.method,
          headers: { ...request.headers, host: `127.0.0.1:${API_PORT}` },
        },
        (answer) => {
          response.writeHead(answer.statusCode ?? 502, answer.headers);
          answer.pipe(response);
        },
      );
      upstream.on("error", () => {
        response.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
        response.end(`no api listening on port ${API_PORT} (npm run api:dev)`);
      });
      request.pipe(upstream);
      return;
    }
    const target =
      APPS.find((app) => app.prefix !== "/" && path.startsWith(app.prefix)) ??
      APPS[0];
    // A body cannot be replayed, so only a bodiless request is retried on the other family.
    const retryable = request.method === "GET" || request.method === "HEAD";
    const forward = (host, retried) => {
      const forwarded = httpRequest(
        {
          hostname: host,
          port: target.port,
          path,
          method: request.method,
          // The Host header stays 127.0.0.1 whatever address the socket uses: Vite's
          // allowedHosts check rejects a bare `::1`, and it is the socket that has to
          // follow the server, not the header the app is configured for.
          headers: { ...request.headers, host: `127.0.0.1:${target.port}` },
        },
        (upstream) => {
          response.writeHead(upstream.statusCode ?? 502, upstream.headers);
          upstream.pipe(response);
        },
      );
      forwarded.on("error", (error) => {
        const other = LOOPBACK_HOSTS.find((candidate) => candidate !== host);
        if (
          retryable &&
          !retried &&
          other &&
          CONNECTION_ERRORS.test(String(error.code ?? error.message))
        ) {
          // The app may be listening on the other loopback address; look again.
          forgetReachableHost(target.port);
          forward(other, true);
          return;
        }
        response.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
        response.end(
          `no app listening for ${target.prefix} (${target.name}) on port ${target.port}`,
        );
      });
      request.pipe(forwarded);
    };
    reachableHost(target.port).then((host) => forward(host, false));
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
