import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * I18N-KEYS: every Arabic key an app can reach must be in that app's registered bundles.
 *
 * The three apps share one i18next instance. Each app registers `ar.base.json` (shared
 * screens, registered by core) plus one app bundle: `ar.customer.json` for the storefront,
 * `ar.management.json` for admin and supplier. A key used by a shared feature but missing
 * from the base bundle renders English inside the Arabic UI, which is what this test
 * prevents.
 *
 * Reachability is the real import graph, walked from each app's entry point, so a screen
 * that an app never imports cannot pull a key into its check.
 *
 * Known limit: keys are read from `t("literal")` calls and from `label:` / `title:` /
 * `placeholder:` literals that are rendered through `t()`. A key assembled at runtime from
 * data, or passed as a bare variable, is not seen here.
 */

const root = resolve(__dirname, "..");
const apps = ["customer", "admin", "supplier"] as const;

const bundleOf: Record<(typeof apps)[number], string> = {
  customer: "ar.customer.json",
  admin: "ar.management.json",
  supplier: "ar.management.json",
};

function readJson(path: string): Record<string, string> {
  return JSON.parse(readFileSync(join(root, path), "utf8")) as Record<string, string>;
}

const base = readJson("packages/core/src/i18n/ar.base.json");
const market = readJson("packages/core/src/i18n/market-ar.json");

function resolveImport(spec: string, fromFile: string): string | null {
  let target: string;
  if (spec.startsWith("@shop/core/")) {
    target = join(root, "packages/core/src", spec.slice("@shop/core/".length));
  } else if (spec.startsWith("@shop/shared/")) {
    target = join(root, "packages/shared/src", spec.slice("@shop/shared/".length));
  } else if (spec.startsWith(".")) {
    target = resolve(dirname(fromFile), spec);
  } else {
    return null;
  }
  const candidates = [
    target,
    `${target}.ts`,
    `${target}.tsx`,
    join(target, "index.ts"),
    join(target, "index.tsx"),
    `${target}.json`,
  ];
  for (const candidate of candidates) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      /* next candidate */
    }
  }
  return null;
}

function reachableFiles(entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file) || file.endsWith(".json")) continue;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    const specs = [
      ...source.matchAll(/from\s+"([^"]+)"/g),
      ...source.matchAll(/import\s+"([^"]+)"/g),
      ...source.matchAll(/import\("([^"]+)"\)/g),
    ].map((match) => match[1]);
    for (const spec of specs) {
      const next = resolveImport(spec, file);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return [...seen];
}

const T_KEY = [/\bt\(\s*"([^"]+)"/g, /\bt\(\s*'([^']+)'/g];

/**
 * Two places render a literal through `t()` from a property rather than a `t("...")` call:
 * the workspace tab labels (`label:` in a layout) and the overview metric titles. They are
 * read from those files only, so seed data and product copy that happen to sit in a `title:`
 * field are not mistaken for translation keys.
 */
const PROPERTY_KEY: Array<[RegExp, string]> = [
  [/\b(?:label|title):\s*"([^"]+)"/g, "layout/"],
  [/\btitle:\s*"([^"]+)"/g, "OverviewMetricsSection"],
];

function keysOf(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const found: string[] = [];
  for (const pattern of T_KEY) {
    for (const match of source.matchAll(pattern)) found.push(match[1]);
  }
  for (const [pattern, marker] of PROPERTY_KEY) {
    if (!file.includes(marker)) continue;
    for (const match of source.matchAll(pattern)) found.push(match[1]);
  }
  return found;
}

function keysUsedBy(app: (typeof apps)[number]): Set<string> {
  const entry = join(root, `apps/${app}-web/src/main.tsx`);
  const used = new Set<string>();
  for (const file of reachableFiles(entry)) {
    for (const key of keysOf(file)) used.add(key);
  }
  return used;
}

describe("I18N-KEYS Arabic copy reaches every screen an app can show", () => {
  for (const app of apps) {
    it(`I18N-KEYS ${app} registers Arabic for every key it can render`, () => {
      const registered = { ...market, ...base, ...readJson(`packages/core/src/i18n/${bundleOf[app]}`) };
      const missing = [...keysUsedBy(app)]
        .filter((key) => !(key in registered))
        .sort();
      expect(missing, `keys reachable from apps/${app}-web with no Arabic`).toEqual([]);
    });
  }

  it("I18N-KEYS keeps another app's screens out of the customer and staff bundles", () => {
    const customerOnly = Object.keys(readJson("packages/core/src/i18n/ar.customer.json"));
    const managementOnly = Object.keys(readJson("packages/core/src/i18n/ar.management.json"));
    const adminKeys = keysUsedBy("admin");
    const supplierKeys = keysUsedBy("supplier");
    const customerKeys = keysUsedBy("customer");

    const leakedToStaff = customerOnly.filter(
      (key) => (adminKeys.has(key) || supplierKeys.has(key)) && !(key in base),
    );
    const leakedToCustomer = managementOnly.filter(
      (key) => customerKeys.has(key) && !(key in base),
    );
    expect(leakedToStaff, "customer-only keys reachable from a staff app").toEqual([]);
    expect(leakedToCustomer, "staff-only keys reachable from the storefront").toEqual([]);
  });

  it("I18N-KEYS the base bundle holds every key the storefront and a staff app both reach", () => {
    // The storefront and the staff apps register different app bundles, so a key both sides
    // reach has to be in what core registers for all of them. A key only the two staff apps
    // reach is fine in their shared bundle, and a key only one app reaches is fine in its own.
    const reach = new Map<string, Set<string>>();
    for (const app of apps) {
      for (const file of reachableFiles(join(root, `apps/${app}-web/src/main.tsx`))) {
        if (!relative(root, file).startsWith("packages/shared/src/features/")) continue;
        for (const key of keysOf(file)) {
          const owners = reach.get(key) ?? new Set<string>();
          owners.add(app);
          reach.set(key, owners);
        }
      }
    }
    expect(reach.size).toBeGreaterThan(100);
    // core registers both files for every app: ar.base.json plus the marketplace preview copy.
    const registered = { ...market, ...base };
    const missing = [...reach.entries()]
      .filter(
        ([key, owners]) =>
          owners.has("customer") &&
          (owners.has("admin") || owners.has("supplier")) &&
          !(key in registered),
      )
      .map(([key]) => key)
      .sort();
    expect(missing, "keys the storefront and a staff app both reach but ar.base.json lacks").toEqual([]);
  });
});
