#!/usr/bin/env node
/**
 * The performance harness: LCP, INP and CLS plus transferred bytes for the catalogue and the
 * product page, at a phone and a desktop width, in Arabic and in English.
 *
 *   npm run build
 *   node scripts/perf/measure.mjs --serve --label main --out /tmp/perf-main.json
 *   node scripts/perf/measure.mjs --base http://localhost:5170 --label branch --out /tmp/perf-branch.json
 *
 * `--serve` starts the three preview servers behind the one origin (scripts/app_servers.mjs);
 * without it the harness talks to whatever already answers at `--base`.
 *
 * Everything it reports is measured, not estimated:
 * - LCP and CLS are the browser's own PerformanceObserver entries.
 * - INP is the worst Event Timing duration with an interactionId after one real click, sent
 *   through the input pipeline (Input.dispatchMouseEvent), not a synthetic element.click().
 * - Transferred bytes are CDP Network loadingFinished encodedDataLength sums per resource type,
 *   so a cached resource correctly counts as zero bytes.
 * - Bundle size is read from the built files on disk and compressed here, which is what a host
 *   would actually send.
 *
 * It needs a Chrome binary; CHROME_PATH overrides the default.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { APPS, ORIGIN_PORT, startPreviewServer, startProxy, stopServers } from "../app_servers.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");

const CHROME =
  process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((path) => existsSync(path));

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf("--" + name);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  return value && !value.startsWith("--") ? value : true;
}

const base = String(arg("base", `http://localhost:${ORIGIN_PORT}`));
const label = String(arg("label", "run"));
const out = String(arg("out", `/tmp/perf-${label}.json`));
const serve = process.argv.includes("--serve");
const runs = Number(arg("runs", 3));
const coldRuns = Number(arg("cold-runs", 1));
/** `--langs ar,en` and `--viewports 360,1440` narrow the matrix, for a quick check. */
const onlyLanguages = String(arg("langs", "ar,en")).split(",").filter(Boolean);
const onlyViewports = String(arg("viewports", "360,1440")).split(",").filter(Boolean);

const VIEWPORTS = [
  { name: "360", width: 360, height: 780, deviceScaleFactor: 2, mobile: true },
  { name: "1440", width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
].filter((viewport) => onlyViewports.includes(viewport.name));
const LANGUAGES = ["ar", "en"].filter((language) => onlyLanguages.includes(language));
const CATALOGUE = "#/Shop%20all";

/** Injected before the app's first byte, so no entry can be missed. */
const COLLECTOR = `(() => {
  const perf = { lcp: 0, lcpElement: "", lcpSize: 0, cls: 0, events: [], longTasks: 0, shifts: [] };
  window.__perf = perf;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        perf.lcp = entry.startTime;
        perf.lcpSize = entry.size || 0;
        const el = entry.element;
        perf.lcpElement = el
          ? el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ").filter(Boolean)[0] : "")
          : "";
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        perf.cls += entry.value;
        // Which element moved, from where to where: a shift that cannot be named cannot be fixed.
        perf.shifts.push({
          value: Number(entry.value.toFixed(4)),
          at: Math.round(entry.startTime),
          sources: (entry.sources || []).slice(0, 3).map((source) => {
            const node = source.node;
            const name = node && node.tagName
              ? node.tagName.toLowerCase() + (node.className ? "." + String(node.className).split(" ").filter(Boolean).slice(0, 2).join(".") : "")
              : "(removed)";
            const box = (rect) => (rect ? [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)] : null);
            return { node: name, from: box(source.previousRect), to: box(source.currentRect) };
          }),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.interactionId) perf.events.push({ name: entry.name, duration: entry.duration, start: entry.startTime });
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    new PerformanceObserver((list) => { perf.longTasks += list.getEntries().length; }).observe({ type: "longtask", buffered: true });
  } catch (error) {
    window.__perfError = String(error);
  }
})();`;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** A minimal Chrome DevTools Protocol client over the WebSocket Node already has. */
class Cdp {
  static async connect(url) {
    const client = new Cdp();
    await client.#open(url);
    return client;
  }

  #socket;
  #next = 0;
  #pending = new Map();
  #listeners = new Map();

  #open(url) {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      this.#socket = socket;
      socket.onopen = () => resolve();
      socket.onerror = () => reject(new Error("could not open the CDP socket"));
      socket.onclose = () => {
        for (const { reject: fail } of this.#pending.values()) fail(new Error("the browser went away"));
        this.#pending.clear();
      };
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.id && this.#pending.has(message.id)) {
          const { resolve: done, reject: fail } = this.#pending.get(message.id);
          this.#pending.delete(message.id);
          if (message.error) fail(new Error(message.error.message));
          else done(message.result);
          return;
        }
        for (const listener of this.#listeners.get(message.method) ?? []) listener(message.params, message.sessionId);
      };
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.#next;
    return new Promise((resolve, reject) => {
      this.#pending.set(id, { resolve, reject });
      this.#socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  on(method, listener) {
    const list = this.#listeners.get(method) ?? [];
    list.push(listener);
    this.#listeners.set(method, list);
    return () => this.#listeners.set(method, (this.#listeners.get(method) ?? []).filter((item) => item !== listener));
  }

  once(method, timeoutMs = 45_000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error("timed out waiting for " + method));
      }, timeoutMs);
      const off = this.on(method, (params) => {
        clearTimeout(timer);
        off();
        resolve(params);
      });
    });
  }

  close() {
    try {
      this.#socket.close();
    } catch {
      /* already gone */
    }
  }
}

async function launchChrome(profile) {
  if (!CHROME) throw new Error("No Chrome binary found. Set CHROME_PATH.");
  const child = spawn(
    CHROME,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--mute-audio",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--user-data-dir=" + profile,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk.toString()).slice(-4000);
  });
  const portFile = join(profile, "DevToolsActivePort");
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (existsSync(portFile)) {
      const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
      if (port && path) return { child, browser: `ws://127.0.0.1:${port}${path}` };
    }
    if (child.exitCode !== null) throw new Error("Chrome exited before it was ready:\n" + stderr);
    await sleep(100);
  }
  child.kill("SIGKILL");
  throw new Error("Chrome never opened its debugging port:\n" + stderr);
}

/** One tab with its own metrics, its own network accounting and a bound evaluate/send. */
async function openPage(cdp, viewport) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const requests = new Map();
  const offResponse = cdp.on("Network.responseReceived", ({ requestId, response, type }) => {
    requests.set(requestId, {
      url: response.url,
      type,
      fromCache: !!response.fromDiskCache || !!response.fromMemoryCache,
    });
  });
  const offFinished = cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const row = requests.get(requestId);
    if (row) row.bytes = encodedDataLength;
  });
  const offFailed = cdp.on("Network.loadingFailed", ({ requestId }) => requests.delete(requestId));

  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Network.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: viewport.deviceScaleFactor,
      mobile: viewport.mobile,
    },
    sessionId,
  );
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: COLLECTOR }, sessionId);

  const evaluate = async (expression) => {
    const result = await cdp.send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true },
      sessionId,
    );
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || "evaluate failed");
    return result.result.value;
  };
  const close = async () => {
    offResponse();
    offFinished();
    offFailed();
    await cdp.send("Target.closeTarget", { targetId }).catch(() => {});
  };
  return { sessionId, targetId, requests, evaluate, close };
}

/** Wait until the app has painted its own content, then let images and fonts settle. */
async function settle(page, readySelector) {
  const started = Date.now();
  let ready = false;
  while (Date.now() - started < 25_000) {
    ready = await page
      .evaluate(`(() => !!document.querySelector(${JSON.stringify(readySelector)}))()`)
      .catch(() => false);
    if (ready) break;
    await sleep(120);
  }
  if (!ready) {
    const where = await page.evaluate("location.href").catch(() => "?");
    const text = await page.evaluate("document.body ? document.body.innerText.slice(0, 300) : ''").catch(() => "");
    throw new Error("the page never rendered " + readySelector + " at " + where + "\n" + text);
  }
  await sleep(1200);
  return Date.now() - started;
}

/** A real click through the input pipeline, so the Event Timing entry is a real interaction. */
async function click(cdp, page, selectors) {
  for (const selector of selectors) {
    const box = await page
      .evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`)
      .catch(() => null);
    if (!box) continue;
    const point = { x: Math.round(box.x), y: Math.round(box.y), button: "left", clickCount: 1 };
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y }, page.sessionId);
    await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...point }, page.sessionId);
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point }, page.sessionId);
    await sleep(400);
    return selector;
  }
  return null;
}

function inpOf(events) {
  if (!events?.length) return 0;
  return Math.max(...events.map((entry) => entry.duration));
}

/** What a host would send for the built files: raw, gzip and brotli. */
export function bundleSize() {
  const assets = [];
  for (const app of APPS) {
    const directory = join(root, "apps", app.name, "dist", "assets");
    if (!existsSync(directory)) continue;
    for (const file of readdirSync(directory)) {
      if (!/\.(js|css)$/.test(file)) continue;
      const bytes = readFileSync(join(directory, file));
      assets.push({
        app: app.name,
        file,
        kind: file.endsWith(".js") ? "js" : "css",
        raw: bytes.length,
        gzip: gzipSync(bytes, { level: 9 }).length,
        brotli: brotliCompressSync(bytes).length,
      });
    }
  }
  const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
  const pick = (kind) => assets.filter((item) => item.kind === kind);
  const totals = (list) => ({ raw: sum(list, "raw"), gzip: sum(list, "gzip"), brotli: sum(list, "brotli"), files: list.length });
  return { assets, js: totals(pick("js")), css: totals(pick("css")) };
}

async function measureScenario(cdp, scenario) {
  const page = await openPage(cdp, scenario.viewport);
  const loadEvent = cdp.once("Page.loadEventFired", 45_000);
  await cdp.send("Page.navigate", { url: scenario.url }, page.sessionId);
  await loadEvent.catch(() => null);
  const painted = await settle(page, scenario.ready);
  const clicked = await click(cdp, page, scenario.interact);
  const collected = await page.evaluate("window.__perf || {}");
  const href = scenario.capture
    ? await page.evaluate(
        `(() => { const a = document.querySelector('.grid .product a.product-main'); return a ? a.getAttribute('href') : null; })()`,
      )
    : null;

  const rows = [...page.requests.values()].filter((row) => row.bytes !== undefined);
  const byType = {};
  for (const row of rows) byType[row.type] = (byType[row.type] ?? 0) + row.bytes;
  const total = rows.reduce((sum, row) => sum + row.bytes, 0);
  const images = rows
    .filter((row) => row.type === "Image")
    .map((row) => ({ url: row.url.split("/").pop(), bytes: row.bytes }))
    .sort((a, b) => b.bytes - a.bytes);

  await page.close();
  return {
    paintedMs: painted,
    lcp: Math.round(collected.lcp ?? 0),
    lcpElement: collected.lcpElement ?? "",
    cls: Number((collected.cls ?? 0).toFixed(4)),
    shifts: (collected.shifts ?? []).slice(0, 6),
    inp: Math.round(inpOf(collected.events)),
    longTasks: collected.longTasks ?? 0,
    clicked,
    transferred: total,
    byType,
    images: images.slice(0, 8),
    requests: rows.length,
    href,
  };
}

/** The card's own href is `/#/product/<id>`; the harness needs the router's `#/product/<id>`. */
export function productUrl(origin, language, href) {
  const path = String(href ?? "/product/none").replace(/^\/?#/, "").replace(/^\/+/, "");
  return `${origin}/?lang=${language}#/${path}`;
}

async function run() {
  const servers = [];
  if (serve) {
    for (const app of APPS) servers.push(await startPreviewServer(app));
    servers.push(await startProxy());
    await sleep(400);
  }
  const result = {
    label,
    base,
    chrome: CHROME,
    startedAt: new Date().toISOString(),
    bundle: bundleSize(),
    scenarios: [],
  };
  try {
    for (const language of LANGUAGES) {
      for (const viewport of VIEWPORTS) {
        // Cold: a profile with nothing stored, which is what a first visit costs.
        for (let cold = 0; cold < coldRuns; cold += 1) {
          const profile = mkdtempSync(join(tmpdir(), "perf-cold-"));
          const { child, browser } = await launchChrome(profile);
          const cdp = await Cdp.connect(browser);
          try {
            const catalogue = await measureScenario(cdp, {
              id: "catalogue",
              language,
              viewport,
              url: `${base}/?lang=${language}${CATALOGUE}`,
              ready: ".grid .product",
              interact: [".catalog-heading__controls button", ".toolbar button", ".chip"],
              capture: true,
            });
            result.scenarios.push({ id: "catalogue", kind: "cold", language, viewport: viewport.name, ...catalogue });
            const href = catalogue.href;
            if (href) result.productHref = href;
            const product = await measureScenario(cdp, {
              id: "product",
              language,
              viewport,
              url: productUrl(base, language, href),
              ready: ".product-page",
              interact: [".choices button", ".purchase button", ".product-page .primary"],
            });
            result.scenarios.push({ id: "product", kind: "cold", language, viewport: viewport.name, ...product });
          } finally {
            cdp.close();
            child.kill("SIGKILL");
            await sleep(150);
            rmSync(profile, { recursive: true, force: true });
          }
        }
        // Warm: the same profile, already holding the demo store, which is a repeat visit.
        const profile = mkdtempSync(join(tmpdir(), "perf-warm-"));
        const { child, browser } = await launchChrome(profile);
        const cdp = await Cdp.connect(browser);
        try {
          for (let run = 0; run < runs; run += 1) {
            const catalogue = await measureScenario(cdp, {
              id: "catalogue",
              language,
              viewport,
              url: `${base}/?lang=${language}${CATALOGUE}`,
              ready: ".grid .product",
              interact: [".catalog-heading__controls button", ".toolbar button", ".chip"],
              capture: true,
            });
            result.scenarios.push({ id: "catalogue", kind: "warm", language, viewport: viewport.name, ...catalogue });
            if (catalogue.href) result.productHref = catalogue.href;
            const product = await measureScenario(cdp, {
              id: "product",
              language,
              viewport,
              url: productUrl(base, language, catalogue.href ?? result.productHref),
              ready: ".product-page",
              interact: [".choices button", ".purchase button", ".product-page .primary"],
            });
            result.scenarios.push({ id: "product", kind: "warm", language, viewport: viewport.name, ...product });
          }
        } finally {
          cdp.close();
          child.kill("SIGKILL");
          await sleep(150);
          rmSync(profile, { recursive: true, force: true });
        }
        process.stderr.write(`measured ${language} ${viewport.name}\n`);
      }
    }
  } finally {
    if (servers.length) await stopServers(servers);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(result, null, 2));
  process.stdout.write(table(result) + "\n");
  process.stdout.write(`wrote ${out}\n`);
}

/** One row per run, the way the report quotes them. */
export function table(result) {
  const rows = [["page", "kind", "lang", "width", "LCP", "INP", "CLS", "KB", "JS KB", "img KB", "clicked"]];
  for (const row of result.scenarios) {
    rows.push([
      row.id,
      row.kind,
      row.language,
      row.viewport,
      String(row.lcp),
      String(row.inp),
      String(row.cls),
      String(Math.round(row.transferred / 1024)),
      String(Math.round((row.byType.Script ?? 0) / 1024)),
      String(Math.round((row.byType.Image ?? 0) / 1024)),
      row.clicked ?? "-",
    ]);
  }
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => String(row[column]).length)));
  return rows
    .map(
      (row, index) =>
        row
          .map((cell, column) => (column === 0 ? String(cell).padEnd(widths[column]) : String(cell).padStart(widths[column])))
          .join("  ") + (index === 0 ? "\n" + widths.map((width) => "-".repeat(width)).join("  ") : ""),
    )
    .join("\n");
}

/** Only a direct run measures anything; a test imports the helpers above. */
const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  run().catch((error) => {
    console.error(error.stack || String(error));
    process.exit(1);
  });
}
