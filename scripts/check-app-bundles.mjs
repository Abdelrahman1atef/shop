#!/usr/bin/env node
/**
 * Fails when an app bundle carries code that belongs to another app.
 * The acceptance tests at the repo root are exempt (see check-boundaries.mjs);
 * this check is about what actually ships.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Markers are screen-level identifiers, not shared vocabulary. The two staff
 * apps deliberately share the management features, so only the customer
 * boundary is absolute; admin and supplier are each checked against customer
 * screens and admin is checked against customer screens only.
 */
const ADMIN = [
  "Delivery zones",
  "Allow supplier submissions",
  "Store accent color",
  "Home banners",
];
const CUSTOMER = [
  // A customer screen's own words. The admin composer names the same rows a shopper sees, so a
  // row title cannot be a marker; the hero carousel's own controls only exist on the storefront.
  "Previous slide",
  "Featured collections",
  "Search products, brands and more",
];
const ONLY = {
  "admin-web": ADMIN,
  "supplier-web": ADMIN,
  "customer-web": CUSTOMER,
};
const FORBIDDEN = {
  "customer-web": [...ADMIN, ...CUSTOMER],
  "admin-web": CUSTOMER,
  "supplier-web": CUSTOMER,
};

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const problems = [];
for (const [app, own] of Object.entries(ONLY)) {
  const dist = join("apps", app, "dist", "assets");
  if (!statSync(join("apps", app, "dist"), { throwIfNoEntry: false })) {
    problems.push(`${app}: no build output (run npm run build first)`);
    continue;
  }
  const source = walk(dist)
    .filter((file) => /\.(js|css)$/.test(file))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  for (const marker of FORBIDDEN[app] ?? []) {
    if (own.includes(marker)) continue;
    if (source.includes(marker))
      problems.push(`${app} bundle contains another app's screen: "${marker}"`);
  }
}
if (problems.length) {
  console.error("Bundle isolation violations:\n" + problems.join("\n"));
  process.exit(1);
}
console.log("Bundle isolation OK: each app ships only its own screens");
