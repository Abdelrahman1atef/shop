import { shopStorageKey } from "../storage_keys";
import { demoDatasetMarker } from "./marker";
import { demoShop, DEMO_PRODUCTS, type DemoOptions } from "./generate";

/** Below this many products the stored snapshot is still the small hand-written sample. */
const SAMPLE_SIZE = 200;

export type InstallResult = {
  installed: boolean;
  reason: "installed" | "already-installed" | "own-store" | "no-storage" | "test" | "failed";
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

function readStored(): string | null {
  try {
    return localStorage.getItem(shopStorageKey);
  } catch {
    return null;
  }
}

function storedProductCount(raw: string | null): number | undefined {
  if (!raw) return undefined;
  try {
    const data = JSON.parse(raw) as { products?: unknown[] };
    return Array.isArray(data.products) ? data.products.length : undefined;
  } catch {
    return undefined;
  }
}

/** How much the store can hold, tried largest first. */
const LADDER = [DEMO_PRODUCTS, 4000, 3000, 2400, 1800, 1400, 1000, 600];
/** A scratch key, so a size is only accepted once a second copy of it also fits. */
const PROBE_KEY = "kelancare.demo.probe";

/**
 * Put the generated marketplace where the app reads its demo data: the same local snapshot the
 * storefront, the admin and the supplier portal share. It only takes over an empty store or the
 * small hand-written sample, so a store somebody has been working in is left alone.
 *
 * The demo store keeps the snapshot it replaces, so a dataset is only accepted when two copies
 * of it fit: the store tries the full five thousand products first and steps down until the
 * browser's storage can hold the catalogue and still save a cart change.
 */
export function installDemoSeed(
  options: DemoOptions & { force?: boolean } = {},
): InstallResult {
  const requested = options.products ?? DEMO_PRODUCTS;
  if (typeof localStorage === "undefined") {
    return { installed: false, reason: "no-storage", products: requested, characters: 0 };
  }
  if (import.meta.env.MODE === "test") {
    // Tests keep their own fixtures; the installer never rewrites the store under them.
    return { installed: false, reason: "test", products: requested, characters: 0 };
  }
  const existing = storedProductCount(readStored());
  const ours = existing !== undefined && existing >= SAMPLE_SIZE;
  if (!options.force && ours) {
    return { installed: false, reason: "own-store", products: existing, characters: 0 };
  }
  const sizes = options.products ? [options.products] : LADDER;
  for (const products of sizes) {
    const json = demoShopJson({ ...options, products });
    if (!fitsTwice(json)) continue;
    try {
      localStorage.setItem(shopStorageKey, json);
      localStorage.setItem(demoDatasetMarker, String(products));
    } catch {
      continue;
    }
    // The store already read its snapshot when it was imported; tell it the snapshot changed.
    if (typeof StorageEvent !== "undefined") {
      window.dispatchEvent(new StorageEvent("storage", { key: shopStorageKey, newValue: json }));
    }
    return { installed: true, reason: "installed", products, characters: json.length };
  }
  return { installed: false, reason: "failed", products: requested, characters: 0 };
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
};

/** The numbers the README and the delivery report quote, measured from the dataset itself. */
export function demoStats(options: DemoOptions = {}): DemoStats {
  const shop = demoShop(options);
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
  };
}
