#!/usr/bin/env node
/**
 * Proves the one-origin layout: / serves the storefront, /admin/ serves the super admin,
 * /supplier/ serves the supplier portal, and each path's own assets load from its own build.
 *
 * Run after `npm run build`. It starts the same preview servers `npm run preview` uses, reads
 * each path, then follows the first module the page loads and checks the file that comes back
 * belongs to the same app.
 */
import { APPS, ORIGIN_PORT, startPreviewServer, startProxy, stopServers } from "./app_servers.mjs";

const EXPECTED = {
  "customer-web": { path: "/", own: "/assets/", title: "Kelancare", marker: "Search products, brands and more" },
  "admin-web": { path: "/admin/", own: "/admin/assets/", title: "Super admin", marker: "Delivery zones" },
  "supplier-web": { path: "/supplier/", own: "/supplier/assets/", title: "Supplier", marker: "Packages & offers" },
};

const failures = [];
const servers = [];
for (const app of APPS) servers.push(await startPreviewServer(app));
servers.push(await startProxy());

const origin = `http://127.0.0.1:${ORIGIN_PORT}`;

async function get(path) {
  const response = await fetch(`${origin}${path}`);
  return { status: response.status, body: await response.text() };
}

try {
  for (const [app, expected] of Object.entries(EXPECTED)) {
    const page = await get(expected.path);
    if (page.status !== 200) {
      failures.push(`${app}: ${expected.path} returned ${page.status}`);
      continue;
    }
    if (!page.body.includes(`<title>`) || !page.body.includes(expected.title)) {
      failures.push(`${app}: ${expected.path} did not serve the ${app} index.html`);
    }
    const scripts = [...page.body.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    if (!scripts.length) {
      failures.push(`${app}: ${expected.path} served an index with no script`);
      continue;
    }
    for (const src of scripts) {
      if (!src.startsWith(expected.own)) {
        failures.push(`${app}: ${expected.path} loads ${src}, expected a path under ${expected.own}`);
        continue;
      }
      const asset = await get(src);
      if (asset.status !== 200) {
        failures.push(`${app}: ${src} returned ${asset.status}`);
        continue;
      }
      if (!asset.body.includes(expected.marker)) {
        failures.push(`${app}: ${src} does not look like the ${app} bundle (missing "${expected.marker}")`);
      }
    }
  }
} finally {
  await stopServers(servers);
}

if (failures.length) {
  console.error("App paths FAILED:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(
  `App paths OK: / -> customer-web, /admin/ -> admin-web, /supplier/ -> supplier-web, each loading its own assets`,
);
