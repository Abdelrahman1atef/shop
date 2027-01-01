import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { shopStorageKey, previousShopStorageKey } from "@shop/shared/data/storage_keys";

/**
 * A small stand-in for IndexedDB: one store, string values, and switches for the failures a real
 * browser reports: a database that will not open, a store that does not exist yet, and a write
 * whose transaction aborts. A gate can hold reads until the test lets them through, so a write
 * can be made to land mid-hydration.
 */
function fakeIndexedDb(
  initial: Record<string, string> = {},
  options: {
    /** The database refuses to open, as it does when the browser blocks storage. */
    openFails?: boolean;
    /** A write to this key aborts its transaction instead of storing the value. */
    writeFails?: (name: string) => boolean;
    /** False when the database opens without the snapshot store, so the upgrade creates it. */
    storeExists?: boolean;
  } = {},
) {
  const data = new Map<string, string>(Object.entries(initial));
  const created: string[] = [];
  const stores = new Set<string>(options.storeExists === false ? [] : ["snapshots"]);
  let gate: Promise<void> | null = null;
  const db = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => {
      stores.add(name);
      created.push(name);
    },
    transaction: () => {
      const transaction: {
        error?: unknown;
        oncomplete?: () => void;
        onerror?: () => void;
        objectStore: () => Record<string, unknown>;
      } = {
        objectStore: () => ({
          get(name: string) {
            const request: {
              result?: string;
              error?: unknown;
              onsuccess?: () => void;
              onerror?: () => void;
            } = { result: data.get(name) };
            const wait = gate;
            void (async () => {
              if (wait) await wait;
              setTimeout(() => request.onsuccess?.(), 0);
            })();
            return request;
          },
          put(value: string, name: string) {
            const request: {
              error?: unknown;
              onsuccess?: () => void;
              onerror?: () => void;
            } = {};
            setTimeout(() => {
              if (options.writeFails?.(name)) {
                request.error = new Error("write failed");
                transaction.error = request.error;
                request.onerror?.();
                transaction.onerror?.();
                return;
              }
              data.set(name, value);
              request.onsuccess?.();
              transaction.oncomplete?.();
            }, 0);
            return request;
          },
        }),
      };
      return transaction;
    },
  };
  const indexedDB = {
    open: () => {
      const request: {
        result?: unknown;
        error?: unknown;
        onupgradeneeded?: () => void;
        onsuccess?: () => void;
        onerror?: () => void;
      } = { result: db };
      setTimeout(() => {
        if (options.openFails) {
          request.error = new Error("open failed");
          request.onerror?.();
          return;
        }
        request.onupgradeneeded?.();
        request.onsuccess?.();
      }, 0);
      return request;
    },
  };
  return {
    indexedDB,
    data,
    created,
    hold: (promise: Promise<void>) => {
      gate = promise;
    },
  };
}

/** Imports the store fresh, so its module-level read runs against the current globals. */
async function loadStore() {
  vi.resetModules();
  return (await import("@shop/shared/data/shop_storage")) as typeof import("@shop/shared/data/shop_storage");
}

async function untilReady(store: { ready: () => boolean }) {
  for (let i = 0; i < 200 && !store.ready(); i += 1)
    await new Promise((resolve) => setTimeout(resolve, 5));
  expect(store.ready()).toBe(true);
}

const baseline = () => migrate(seed()).shop;

describe("STORAGE the saved snapshot", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("STORAGE shows the stored snapshot after a load, not the samples", async () => {
    const stored = { ...baseline(), accent: "Teal" as const };
    const fake = fakeIndexedDb({ shop: JSON.stringify(stored) });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);

    expect(store.snapshot().accent).toBe("Teal");
    expect(store.snapshot().accent).not.toBe(seed().accent);
  });

  it("STORAGE drops a stored cart, favourite and view that name a listing the catalogue no longer holds", async () => {
    // What a browser holds after the API has replaced the demo catalogue: the products it still
    // serves, and a cart from an earlier session that names one it does not.
    const base = baseline();
    const kept = { ...base.products[0], id: "p-kept-listing" };
    const gone = base.products[1];
    const stored = {
      ...base,
      products: [kept],
      cart: [
        { id: kept.id, quantity: 1 },
        { id: gone.id, quantity: 2 },
      ],
      saved: [gone.id],
      recentlyViewed: [gone.id],
    };
    const fake = fakeIndexedDb({ shop: JSON.stringify(stored) });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);

    // The line whose listing survived stays; the ones that did not go with the catalogue they
    // belonged to, instead of throwing on the next write.
    expect(store.snapshot().cart.map((line) => line.id)).toEqual([kept.id]);
    expect(store.snapshot().saved).toEqual([]);
    expect(store.snapshot().recentlyViewed).toEqual([]);
  });

  it("STORAGE refuses a write that lands before the stored snapshot is in memory", async () => {
    const stored = JSON.stringify({ ...baseline(), accent: "Teal" as const });
    const fake = fakeIndexedDb({ shop: stored });
    let release = () => {};
    fake.hold(new Promise<void>((resolve) => (release = resolve)));
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    expect(store.ready()).toBe(false);

    expect(() => store.send({ type: "accent", value: "Iris" }, store.snapshot())).toThrow(
      /still loading/,
    );
    expect(fake.data.get("shop")).toBe(stored);

    release();
    await untilReady(store);
    expect(store.snapshot().accent).toBe("Teal");
    expect(fake.data.get("shop")).toBe(stored);
  });

  it("STORAGE carries the legacy localStorage snapshot across once and then removes it", async () => {
    const legacy = JSON.stringify({ ...baseline(), accent: "Iris" as const });
    localStorage.setItem(shopStorageKey, legacy);
    const fake = fakeIndexedDb();
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);

    expect(store.snapshot().accent).toBe("Iris");
    expect(fake.data.get("shop")).toBe(legacy);
    expect(localStorage.getItem(shopStorageKey)).toBeNull();
    expect(localStorage.getItem(previousShopStorageKey)).toBeNull();

    // A second load reads the snapshot from IndexedDB, not the (now gone) legacy key.
    const second = await loadStore();
    await untilReady(second.store);
    expect(second.store.snapshot().accent).toBe("Iris");
    expect(fake.data.get("shop")).toBe(legacy);
  });

  it("STORAGE loads an already-migrated snapshot to the same shop every time", async () => {
    const stored = JSON.stringify(baseline());
    const fake = fakeIndexedDb({ shop: stored });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const first = await loadStore();
    await untilReady(first.store);
    const once = JSON.stringify(first.store.snapshot());

    const second = await loadStore();
    await untilReady(second.store);
    const twice = JSON.stringify(second.store.snapshot());

    expect(twice).toBe(once);
    expect(fake.data.get("shop")).toBe(stored);
    expect(second.store.snapshot().products.length).toBe(first.store.snapshot().products.length);
  });

  it("STORAGE keeps the snapshot it replaces when a send replaces it", async () => {
    const stored = JSON.stringify({ ...baseline(), accent: "Teal" as const });
    const fake = fakeIndexedDb({ shop: stored });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);
    // The load already kept the stored snapshot as the previous one, so dropping it here leaves
    // only what the send itself writes. That is what proves the send keeps the replaced copy.
    fake.data.delete("shop.previous");
    store.send({ type: "accent", value: "Iris" }, store.snapshot());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(JSON.parse(fake.data.get("shop")!).accent).toBe("Iris");
    expect(JSON.parse(fake.data.get("shop.previous")!).accent).toBe("Teal");
  });

  it("STORAGE keeps an unreadable payload under its own key instead of replacing it", async () => {
    const damaged = "{ not a shop";
    const fake = fakeIndexedDb({ shop: damaged });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);

    // The samples show, the damaged payload is untouched where it was, and a copy is kept.
    expect(store.snapshot().accent).toBe(seed().accent);
    expect(fake.data.get("shop")).toBe(damaged);
    expect(fake.data.get("shop.broken")).toBe(damaged);
    expect(store.damaged()).toBe("kept");
    expect(store.warning()).toContain("damaged");
  });

  it("STORAGE reports a write the store refuses instead of claiming it was saved", async () => {
    const stored = JSON.stringify({ ...baseline(), accent: "Teal" as const });
    const fake = fakeIndexedDb({ shop: stored }, { writeFails: (name) => name === "shop" });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);
    expect(() =>
      store.send({ type: "accent", value: "Iris" }, store.snapshot()),
    ).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 20));

    // The change is in memory only, and the session says so rather than staying silent.
    expect(store.snapshot().accent).toBe("Iris");
    expect(JSON.parse(fake.data.get("shop")!).accent).toBe("Teal");
    expect(store.warning()).toContain("could not be stored");
  });

  it("STORAGE fails open when the database will not open", async () => {
    const fake = fakeIndexedDb({}, { openFails: true });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);

    // The samples are usable and the session says the saved data could not be read.
    expect(store.snapshot().accent).toBe(seed().accent);
    expect(store.warning()).toContain("could not be read");
    expect(() =>
      store.send({ type: "accent", value: "Iris" }, store.snapshot()),
    ).not.toThrow();
  });

  it("STORAGE creates the snapshot store when the database opens without it", async () => {
    const fake = fakeIndexedDb({}, { storeExists: false });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);
    store.send({ type: "accent", value: "Iris" }, store.snapshot());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(fake.created).toEqual(["snapshots"]);
    expect(JSON.parse(fake.data.get("shop")!).accent).toBe("Iris");
  });

  it("STORAGE reports loading until the stored snapshot is in memory", async () => {
    const stored = JSON.stringify({ ...baseline(), accent: "Teal" as const });
    const fake = fakeIndexedDb({ shop: stored });
    let release = () => {};
    fake.hold(new Promise<void>((resolve) => (release = resolve)));
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    const { useShopStore } = await import("@shop/shared/state/shop_store");
    // The screen the apps render is the session's own state, so this is what the gate reads.
    expect(useShopStore.getState().screen.status).toBe("loading");

    release();
    await untilReady(store);
    const screen = useShopStore.getState().screen;
    expect(screen.status).toBe("success");
    expect(screen.status === "success" && screen.shop.accent).toBe("Teal");
  });
});
