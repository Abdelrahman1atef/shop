import { hasIndexedDb, readSnapshot, snapshotKey, writeSnapshot } from "../snapshot_db";
import { shopStorageKey } from "../storage_keys";
import { demoDatasetMarker } from "./marker";
import { demoShop, DEMO_PRODUCTS, DEMO_SELLERS, type DemoOptions } from "./generate";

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

/**
 * The catalogue the payload is born with, when the storefront reads the API.
 *
 * The demo dataset is a development fixture, not data a buyer should ever see, so in API mode
 * the generated products and categories never reach storage at all: the scaffold (pages,
 * banners, home composition, zones, settings, suppliers) is written with the API's catalogue in
 * the two fields the catalogue lives in. A browser that already holds a demo snapshot is
 * cleaned up by the replacement the boot sends, which is the same rule applied to a store that
 * predates it.
 */
function withCatalogue(
  json: string,
  catalogue?: { products: unknown[]; categories: unknown[]; suppliers?: unknown[] },
): string {
  if (!catalogue) return json;
  const shop = JSON.parse(json) as Record<string, unknown>;
  const products = catalogue.products as { id: string }[];
  shop.products = catalogue.products;
  if (catalogue.categories.length) shop.categories = catalogue.categories;

  /**
   * The rest of the scaffold was built against the demo catalogue, and the store checks that the
   * parts agree: a cart line for a product the shop no longer holds, a bundle of demo offers, or
   * an offer from a seller the shop does not know all fail the whole snapshot, and a failed
   * snapshot is not a store with a hole in it - it is the samples plus a "saved data is damaged"
   * bar. That is what a first load in API mode used to get: the products were the API's and the
   * cart, the orders, the reviews and the sellers were still the demo's, so nothing read back.
   *
   * In API mode the buyer's own history belongs to the API, so the scaffold carries none of it:
   * the cart keeps only what the catalogue can still resolve, and the lists, orders, reviews,
   * bundles and addresses of the demo customer are not written at all. The sellers are the
   * offers' own ids, so the demo's supplier book would be a book of strangers.
   */
  const ids = new Set(products.map((product) => product.id));
  shop.cart = ((shop.cart as { id: string }[] | undefined) ?? []).filter((line) => ids.has(line.id));
  shop.saved = ((shop.saved as string[] | undefined) ?? []).filter((id) => ids.has(id));
  shop.recentlyViewed = ((shop.recentlyViewed as string[] | undefined) ?? []).filter((id) =>
    ids.has(id),
  );
  shop.lists = [];
  shop.orders = [];
  shop.reviews = [];
  shop.bundles = [];
  shop.addresses = [];
  shop.customers = [];
  delete shop.delivery;
  // The book is the sellers the catalogue names - never the demo's four, which are strangers to
  // a catalogue the API supplied and would fail the snapshot's own check.
  shop.suppliers = catalogue.suppliers ?? [];
  return JSON.stringify(shop);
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

/** A snapshot at least this long is a generated catalogue, not the small hand-written sample. */
const INSTALLED_HINT = 200_000;

/**
 * The install marker, and whether localStorage can hold it at all. A browser that blocks
 * localStorage cannot remember the install, so the caller falls back to looking at the snapshot.
 */
function marker(): { value: string | null; usable: boolean } {
  try {
    localStorage.getItem(demoDatasetMarker);
    return { value: localStorage.getItem(demoDatasetMarker), usable: true };
  } catch {
    return { value: null, usable: false };
  }
}

/**
 * Put the generated marketplace where the app reads its demo data.
 *
 * Nothing is generated or read when the marker says the dataset is already installed: booting the
 * app must not build and stringify four megabytes to throw them away. IndexedDB holds the
 * snapshot, so the full five thousand products fit with room to spare; without it the demo store
 * falls back to localStorage, where two copies have to fit, so the size steps down a ladder.
 */
export async function writeDemoSnapshot(
  options: DemoOptions & {
    force?: boolean;
    catalogue?: { products: unknown[]; categories: unknown[]; suppliers?: unknown[] };
  } = {},
): Promise<InstallResult> {
  const requested = options.products ?? DEMO_PRODUCTS;
  const installed = marker();
  if (!options.force) {
    if (installed.value !== null) {
      return { installed: false, reason: "own-store", storage: "none", products: requested, characters: 0 };
    }
    // Without a usable marker, the snapshot itself is the evidence: anything that long is
    // already the generated catalogue, so a browser that blocks localStorage does not rebuild
    // four megabytes on every load.
    if (!installed.usable && hasIndexedDb()) {
      const existing = await readSnapshot(snapshotKey).catch(() => null);
      if (existing !== null && existing.length >= INSTALLED_HINT) {
        return { installed: false, reason: "own-store", storage: "indexeddb", products: requested, characters: 0 };
      }
    }
  }

  if (hasIndexedDb()) {
    const json = withCatalogue(demoShopJson({ ...options, products: requested }), options.catalogue);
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
  for (const products of options.products ? [options.products] : LADDER) {
    const json = withCatalogue(demoShopJson({ ...options, products }), options.catalogue);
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

/** The installer the app boots with: skipped in tests, where the fixtures are their own. */
export async function installDemoSeed(
  options: DemoOptions & {
    force?: boolean;
    catalogue?: { products: unknown[]; categories: unknown[]; suppliers?: unknown[] };
  } = {},
): Promise<InstallResult> {
  if (import.meta.env.MODE === "test") {
    return {
      installed: false,
      reason: "test",
      storage: "none",
      products: options.products ?? DEMO_PRODUCTS,
      characters: 0,
    };
  }
  return writeDemoSnapshot(options);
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
