import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { shopStorageKey, previousShopStorageKey } from "@shop/shared/data/storage_keys";

/**
 * A small stand-in for IndexedDB: one store, string values, and an optional gate that holds
 * reads until the test lets them through, so a write can be made to land mid-hydration.
 */
function fakeIndexedDb(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  let gate: Promise<void> | null = null;
  const db = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => {},
    transaction: () => {
      const transaction: {
        oncomplete?: () => void;
        onerror?: () => void;
        objectStore: () => Record<string, unknown>;
      } = {
        objectStore: () => ({
          get(name: string) {
            const request: { result?: string; onsuccess?: () => void } = {
              result: data.get(name),
            };
            const wait = gate;
            void (async () => {
              if (wait) await wait;
              setTimeout(() => request.onsuccess?.(), 0);
            })();
            return request;
          },
          put(value: string, name: string) {
            data.set(name, value);
            const request: { onsuccess?: () => void } = {};
            setTimeout(() => {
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
        onupgradeneeded?: () => void;
        onsuccess?: () => void;
      } = { result: db };
      setTimeout(() => {
        request.onupgradeneeded?.();
        request.onsuccess?.();
      }, 0);
      return request;
    },
  };
  return {
    indexedDB,
    data,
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

  it("STORAGE keeps the snapshot it replaces, so a migration stays reversible", async () => {
    const stored = JSON.stringify({ ...baseline(), accent: "Teal" as const });
    const fake = fakeIndexedDb({ shop: stored });
    vi.stubGlobal("indexedDB", fake.indexedDB);

    const { store } = await loadStore();
    await untilReady(store);
    store.send({ type: "accent", value: "Iris" }, store.snapshot());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(JSON.parse(fake.data.get("shop")!).accent).toBe("Iris");
    expect(JSON.parse(fake.data.get("shop.previous")!).accent).toBe("Teal");
  });
});
