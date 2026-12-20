import {
  hasIndexedDb,
  readSnapshot,
  snapshotKey,
  writeSnapshot,
} from "../snapshot_db";
import { shopStorageKey } from "../storage_keys";
import { demoDatasetMarker } from "./marker";
import { demoShop, DEMO_PRODUCTS, DEMO_SELLERS, type DemoOptions } from "./generate";

/** Below this many products a stored snapshot is still the small hand-written sample. */
const SAMPLE_SIZE = 200;
/** The localStorage fallback's sizes, largest first, for browsers without IndexedDB. */
const LADDER = [DEMO_PRODUCTS, 4000, 3000, 2400, 1800, 1400, 1000, 600];
/** A scratch key, so a size is only accepted once a second copy of it also fits. */
const PROBE_KEY = "kelancare.demo.probe";

export type InstallResult = {
  installed: boolean;
  reason: "installed" | "own-store" | "no-storage" | "test" | "failed";
  storage: "indexeddb" | "localstorage" | "none";
  products: number;
  characters: number;
};

let cached: string | undefined;
let cachedKey = "";

/**
 * The generated marketplace as JSON. Built once per page load: five thousand products are cheap
 * to generate but not cheap to build twice.
 */
export function demoShopJson(options: DemoOptions = {}): string {
  const key = JSON.stringify(options);
  if (cached === undefined || cachedKey !== key) {
    cached = JSON.stringify(demoShop(options));
    cachedKey = key;
  }
  return cached;
}

function productCount(raw: string | null): number | undefined {
  if (!raw) return undefined;
  try {
    const data = JSON.parse(raw) as { products?: unknown[] };
    return Array.isArray(data.products) ? data.products.length : undefined;
  } catch {
    return undefined;
  }
}

function mark(products: number) {
  try {
    localStorage.setItem(demoDatasetMarker, String(products));
  } catch {
    /* the marker is a convenience, not the source of truth */
  }
}

/**
 * IndexedDB fires no storage event, and the store has already read its snapshot by the time the
 * installer finishes writing, so the store is asked to re-read through the one hook it exposes:
 * the visibility check it runs when the tab is looked at again.
 */
function rereadStore() {
  if (typeof document === "undefined") return;
  if (document.visibilityState !== "visible") return;
  document.dispatchEvent(new Event("visibilitychange"));
}

function fitsTwice(json: string): boolean {
  try {
    localStorage.setItem(PROBE_KEY, json);
    try {
      localStorage.setItem(shopStorageKey, json);
    } finally {
      localStorage.removeItem(PROBE_KEY);
    }
    return true;
  } catch {
    try {
      localStorage.removeItem(PROBE_KEY);
    } catch {
      /* nothing to clean up */
    }
    return false;
  }
}

/**
 * Put the generated marketplace where the app reads its demo data.
 *
 * IndexedDB holds the snapshot now, so the full five thousand products fit with room to spare.
 * The installer only takes over an empty store or the small hand-written sample, never a store
 * somebody has been working in. Without IndexedDB it falls back to localStorage, where the demo
 * store keeps two copies of the snapshot, so it steps down the size ladder until both fit.
 */
export async function installDemoSeed(
  options: DemoOptions & { force?: boolean } = {},
): Promise<InstallResult> {
  const requested = options.products ?? DEMO_PRODUCTS;
  if (import.meta.env.MODE === "test") {
    // Tests keep their own fixtures; the installer never rewrites the store under them.
    return { installed: false, reason: "test", storage: "none", products: requested, characters: 0 };
  }

  if (hasIndexedDb()) {
    const json = demoShopJson({ ...options, products: requested });
    let existing: string | null = null;
    try {
      existing = await readSnapshot(snapshotKey);
    } catch {
      existing = null;
    }
    const stored = productCount(existing);
    if (!options.force && stored !== undefined && stored >= SAMPLE_SIZE) {
      return {
        installed: false,
        reason: "own-store",
        storage: "indexeddb",
        products: stored,
        characters: 0,
      };
    }
    try {
      await writeSnapshot(snapshotKey, json);
      mark(requested);
      rereadStore();
      return {
        installed: true,
        reason: "installed",
        storage: "indexeddb",
        products: requested,
        characters: json.length,
      };
    } catch {
      /* fall through to the localStorage path */
    }
  }

  if (typeof localStorage === "undefined") {
    return { installed: false, reason: "no-storage", storage: "none", products: requested, characters: 0 };
  }
  const existing = productCount(localStorage.getItem(shopStorageKey));
  if (!options.force && existing !== undefined && existing >= SAMPLE_SIZE) {
    return { installed: false, reason: "own-store", storage: "localstorage", products: existing, characters: 0 };
  }
  for (const products of options.products ? [options.products] : LADDER) {
    const json = demoShopJson({ ...options, products });
    if (!fitsTwice(json)) continue;
    try {
      localStorage.setItem(shopStorageKey, json);
      mark(products);
    } catch {
      continue;
    }
    if (typeof StorageEvent !== "undefined") {
      window.dispatchEvent(new StorageEvent("storage", { key: shopStorageKey, newValue: json }));
    }
    return { installed: true, reason: "installed", storage: "localstorage", products, characters: json.length };
  }
  return { installed: false, reason: "failed", storage: "localstorage", products: requested, characters: 0 };
}

export type DemoStats = {
  products: number;
  published: number;
  offers: number;
  suppliers: number;
  categories: Record<string, number>;
  offersBySupplier: Record<string, number>;
  leadBySupplier: Record<string, number>;
  outOfStock: number;
  onOffer: number;
  withPack: number;
  multiSupplier: number;
  orders: number;
  shipments: number;
  characters: number;
  kilobytes: number;
  generateMs?: number;
};

/** The numbers the README and the delivery report quote, measured from the dataset itself. */
export function demoStats(options: DemoOptions = {}): DemoStats {
  const started = performance.now();
  const shop = demoShop(options);
  const generateMs = Math.round(performance.now() - started);
  const categories: Record<string, number> = {};
  const offersBySupplier: Record<string, number> = {};
  const leadBySupplier: Record<string, number> = {};
  for (const category of shop.categories) categories[category.name] = 0;
  for (const supplier of shop.suppliers ?? []) {
    offersBySupplier[supplier.id] = 0;
    leadBySupplier[supplier.id] = 0;
  }
  let published = 0;
  let offers = 0;
  let outOfStock = 0;
  let onOffer = 0;
  let withPack = 0;
  let multiSupplier = 0;
  for (const product of shop.products) {
    categories[product.category] = (categories[product.category] ?? 0) + 1;
    if (product.status === "Published") published += 1;
    if (product.stock === 0) outOfStock += 1;
    if (product.original || product.pack?.original) onOffer += 1;
    if (product.pack) withPack += 1;
    if ((product.offers?.length ?? 0) > 1) multiSupplier += 1;
    for (const offer of product.offers ?? []) {
      offers += 1;
      offersBySupplier[offer.supplier] = (offersBySupplier[offer.supplier] ?? 0) + 1;
    }
    const lead = product.offers?.[0];
    if (lead) leadBySupplier[lead.supplier] = (leadBySupplier[lead.supplier] ?? 0) + 1;
  }
  const characters = demoShopJson(options).length;
  return {
    products: shop.products.length,
    published,
    offers,
    suppliers: shop.suppliers?.length ?? 0,
    categories,
    offersBySupplier,
    leadBySupplier,
    outOfStock,
    onOffer,
    withPack,
    multiSupplier,
    orders: shop.orders.length,
    shipments: shop.orders.reduce((sum, order) => sum + (order.shipments?.length ?? 0), 0),
    characters,
    kilobytes: Math.round(characters / 1024),
    generateMs,
  };
}

/** The supplier count the demo marketplace ships with, re-exported for the report. */
export { DEMO_SELLERS };
