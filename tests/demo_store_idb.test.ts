// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { demoShop } from "@shop/shared/data/demo/index";

/**
 * A minimal in-memory IndexedDB, enough for the snapshot store: one database, one object store,
 * get and put. jsdom ships no IndexedDB, so this is how the IndexedDB path is exercised.
 */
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

describe("DEMO store on IndexedDB", () => {
  it("loads the generated marketplace from IndexedDB and writes a change back", async () => {
    const rows = installIndexedDb();
    const shop = demoShop({ products: 300 });
    rows().set("shop", JSON.stringify(shop));

    const { store } = await import("@shop/shared/data/shop_storage");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(store.ready()).toBe(true);
    const loaded = store.snapshot();
    expect(loaded.products.length).toBe(300);
    expect(loaded.suppliers?.length).toBe(100);

    const target = loaded.products.find(
      (product) => product.status === "Published" && !loaded.saved.includes(product.id),
    )!;
    store.send({ type: "favorite", id: target.id }, store.snapshot());
    expect(store.snapshot().saved).toContain(target.id);

    await new Promise((resolve) => setTimeout(resolve, 40));
    const written = JSON.parse(String(rows().get("shop")));
    expect(written.products.length).toBe(300);
    expect(written.saved).toContain(target.id);
    // The snapshot it replaced is kept, which is what makes the migration reversible.
    expect(rows().has("shop.previous")).toBe(true);
  });
});
