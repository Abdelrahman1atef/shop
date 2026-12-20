// @vitest-environment node
import { createServer, request as httpRequest } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import {
  checkAppServes,
  forgetReachableHost,
  requestDevApp,
} from "../scripts/app_servers.mjs";

/**
 * The dev gate has to reach a Vite server whichever loopback address it bound.
 *
 * Vite's default host is the name `localhost`, and `server.listen("localhost")` binds the family
 * the platform's resolver returns first: IPv4 on a Linux box whose hosts file maps localhost to
 * 127.0.0.1, IPv6 on Windows, where localhost resolves to ::1 first. A gate that probes a fixed
 * 127.0.0.1 reports the Windows server as refused while its banner says ready, which is exactly
 * what happened. These tests run a real server on each family and put the gate against it.
 */

const SHELL = `<!doctype html><html><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>`;

const servers = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections?.();
    });
  }
});

/** A stand-in for one Vite app: the HTML shell, and the entry module the shell points at. */
function fakeApp(host) {
  const server = createServer((request, response) => {
    if (request.url === "/main.tsx") {
      response.writeHead(200, { "content-type": "text/javascript" });
      response.end("export const app = true;\n");
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(SHELL);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, host, () => {
      servers.push(server);
      resolve({ name: "probe-web", prefix: "/", port: server.address().port });
    });
  });
}

/** Whether a plain HTTP GET to this address is refused, the way the pinned probe saw it. */
function refused(host, port) {
  return new Promise((resolve) => {
    const request = httpRequest({ hostname: host, port, path: "/" }, () => resolve(false));
    request.once("error", (error) => resolve(error.code === "ECONNREFUSED"));
    request.end();
  });
}

describe("DEV-GATE address family", () => {
  it("DEV-GATE reaches a dev server that listens on IPv4 only", async () => {
    const app = await fakeApp("127.0.0.1");
    await expect(checkAppServes(app)).resolves.toBeUndefined();
  });

  it("DEV-GATE reaches a dev server that listens on IPv6 only", async (context) => {
    let app;
    try {
      app = await fakeApp("::1");
    } catch {
      // A machine with IPv6 switched off cannot bind ::1; the case cannot exist there.
      context.skip();
      return;
    }
    // The mechanism the gate used to trip on: the same server, probed on the other family.
    expect(await refused("127.0.0.1", app.port)).toBe(true);
    // The gate finds it anyway.
    forgetReachableHost(app.port);
    await expect(checkAppServes(app)).resolves.toBeUndefined();
    const shell = await requestDevApp(app, "/");
    expect(shell.status).toBe(200);
  });

  it("DEV-GATE still reports a port that nothing answers on", async () => {
    const app = { name: "nothing-web", prefix: "/", port: 9 };
    forgetReachableHost(app.port);
    const result = await requestDevApp(app, "/");
    expect(result.error).toBeTruthy();
    await expect(checkAppServes(app)).rejects.toThrow(/is not answering yet/);
  });
});
