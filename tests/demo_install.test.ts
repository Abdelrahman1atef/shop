// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeDemoSnapshot } from "@shop/shared/data/demo/install";
import { demoDatasetMarker } from "@shop/shared/data/demo/marker";

/** A minimal in-memory IndexedDB, enough for the snapshot store: one store, get and put. */
function installIndexedDb() {
  const rows = new Map<string, Map<string, unknown>>();
  const rowsFor = () => {
    if (!rows.has("snapshots")) rows.set("snapshots", new Map());
    return rows.get("snapshots")!;
  };
  const settle = (run: () => unknown) => {
    const request: Record<string, unknown> = {};
    setTimeout(() => {
      try {
        request.result = run();
        (request.onsuccess as (() => void) | undefined)?.();
      } catch (error) {
        request.error = error;
        (request.onerror as (() => void) | undefined)?.();
      }
    }, 0);
    return request;
  };
  const database = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => undefined,
    transaction: () => {
      const transaction: Record<string, unknown> = {
        objectStore: () => ({
          get: (key: string) => settle(() => rowsFor().get(key)),
          put: (value: unknown, key: string) => {
            rowsFor().set(key, value);
            return settle(() => undefined);
          },
        }),
      };
      setTimeout(() => (transaction.oncomplete as (() => void) | undefined)?.(), 1);
      return transaction;
    },
  };
  globalThis.indexedDB = {
    open: () => {
      const request: Record<string, unknown> = { result: database };
      setTimeout(() => {
        (request.onupgradeneeded as (() => void) | undefined)?.();
        (request.onsuccess as (() => void) | undefined)?.();
      }, 0);
      return request;
    },
  } as unknown as IDBFactory;
  return rowsFor;
}

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("DEMO installer", () => {
  it("DEMO writes the snapshot to IndexedDB and records what it installed", async () => {
    const rows = installIndexedDb();
    const result = await writeDemoSnapshot({ products: 400 });
    expect(result.installed).toBe(true);
    expect(result.storage).toBe("indexeddb");
    expect(result.products).toBe(400);
    expect(result.characters).toBeGreaterThan(100000);
    expect(JSON.parse(String(rows().get("shop"))).products.length).toBe(400);
    expect(localStorage.getItem(demoDatasetMarker)).toBe("400");
  });

  it("DEMO does not generate or write anything once its marker is there", async () => {
    const rows = installIndexedDb();
    localStorage.setItem(demoDatasetMarker, "5000");
    const result = await writeDemoSnapshot();
    expect(result.installed).toBe(false);
    expect(result.reason).toBe("own-store");
    expect(result.characters).toBe(0);
    expect(rows().has("shop")).toBe(false);
  });

  it("DEMO steps down the size ladder until two copies fit in localStorage", async () => {
    delete (globalThis as { indexedDB?: IDBFactory }).indexedDB;
    const limit = 1_200_000;
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (typeof value === "string" && value.length > limit) {
        throw new DOMException("quota", "QuotaExceededError");
      }
      return original.call(this, key, value);
    });
    const result = await writeDemoSnapshot();
    expect(result.installed).toBe(true);
    expect(result.storage).toBe("localstorage");
    expect(result.products).toBeLessThan(5000);
    expect(result.characters).toBeLessThan(limit);
    const stored = JSON.parse(localStorage.getItem("dentora.demo.v1") ?? "{}");
    expect(stored.products.length).toBe(result.products);
  });

  it("DEMO reports a full storage instead of pretending it installed", async () => {
    delete (globalThis as { indexedDB?: IDBFactory }).indexedDB;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    const result = await writeDemoSnapshot();
    expect(result.installed).toBe(false);
    expect(result.reason).toBe("failed");
  });
});
