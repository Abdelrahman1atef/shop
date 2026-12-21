import { describe, expect, it } from "vitest";
import { cacheKey, createQueryCache } from "../src/cache/query_cache";
import {
  createIndexedDbPersistence,
  createLocalStoragePersistence,
  createMemoryPersistence,
  isSensitiveKey,
  persistable,
  safePersistence,
} from "../src/cache/persistence";
import { createCursorReader, createOffsetReader, mergePages } from "../src/cache/pagination";
import { err, ok } from "../src/result/result";
import { failure } from "../src/result/failure";

function clock(start = 1_000) {
  let value = start;
  return { now: () => value, advance: (ms: number) => (value += ms) };
}

const item = { id: "p1", name: "Product" };

describe("read-through cache", () => {
  it("answers a fresh copy without calling the loader", async () => {
    const time = clock();
    const cache = createQueryCache({ now: time.now, defaultTtlMs: 1000 });
    let calls = 0;
    const loader = async () => {
      calls += 1;
      return ok(item);
    };
    await cache.readThrough("product/p1", loader);
    await cache.readThrough("product/p1", loader);
    expect(calls).toBe(1);
    expect(cache.peek<typeof item>("product/p1")?.stale).toBe(false);
  });

  it("goes back to the loader once the copy is stale and the caller needs it fresh", async () => {
    const time = clock();
    const cache = createQueryCache({ now: time.now, defaultTtlMs: 1000 });
    let calls = 0;
    const loader = async () => {
      calls += 1;
      return ok({ ...item, name: `v${calls}` });
    };
    await cache.readThrough("product/p1", loader);
    time.advance(1500);
    const result = await cache.readThrough("product/p1", loader, { staleWhileRevalidate: false });
    expect(calls).toBe(2);
    expect(result.ok && result.value.name).toBe("v2");
  });

  it("answers with the stale copy at once and refreshes behind the caller", async () => {
    const time = clock();
    const cache = createQueryCache({ now: time.now, defaultTtlMs: 1000 });
    let calls = 0;
    let release: (() => void) | undefined;
    const loader = async () => {
      calls += 1;
      if (calls === 2) await new Promise<void>((resolve) => (release = resolve));
      return ok({ ...item, name: `v${calls}` });
    };
    await cache.readThrough("product/p1", loader);
    time.advance(2000);
    const stale = await cache.readThrough("product/p1", loader);
    expect(stale.ok && stale.value.name).toBe("v1");
    expect(calls).toBe(2);
    release?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(cache.peek<typeof item>("product/p1")?.value.name).toBe("v2");
  });

  it("shares one request between two callers asking in the same tick", async () => {
    const cache = createQueryCache();
    let calls = 0;
    const loader = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return ok(item);
    };
    await Promise.all([
      cache.readThrough("product/p1", loader, { force: true }),
      cache.readThrough("product/p1", loader, { force: true }),
    ]);
    expect(calls).toBe(1);
  });

  it("keeps the last good copy when a refresh fails", async () => {
    const cache = createQueryCache();
    await cache.readThrough("product/p1", async () => ok(item));
    const failed = await cache.readThrough("product/p1", async () => err(failure("network", "down")), {
      force: true,
    });
    expect(failed.ok).toBe(false);
    expect(cache.peek<typeof item>("product/p1")?.value).toEqual(item);
  });

  it("invalidates by key and by prefix", async () => {
    const cache = createQueryCache();
    cache.set("catalog/1", [item]);
    cache.set("catalog/2", [item]);
    cache.set("product/p1", item);
    cache.invalidate("catalog");
    expect(cache.keys()).toEqual(["product/p1"]);
  });

  it("rolls an optimistic write back when the server refuses", async () => {
    const cache = createQueryCache();
    cache.set("cart", { lines: 1 });
    const events: string[] = [];
    cache.subscribeAll((event) => events.push(event.type));
    const result = await cache.optimistic<{ lines: number }, void>(
      "cart",
      (current) => ({ lines: (current?.lines ?? 0) + 1 }),
      async () => err(failure("conflict", "Stock changed")),
    );
    expect(result.ok).toBe(false);
    expect(cache.peek<{ lines: number }>("cart")?.value.lines).toBe(1);
    expect(events).toContain("optimistic");
    expect(events).toContain("rollback");
  });

  it("keeps an optimistic write when the server accepts it", async () => {
    const cache = createQueryCache();
    cache.set("cart", { lines: 1 });
    await cache.optimistic<{ lines: number }, void>("cart", () => ({ lines: 2 }), async () => ok(undefined));
    expect(cache.peek<{ lines: number }>("cart")?.value.lines).toBe(2);
  });

  it("notifies only the listeners of the key that changed", () => {
    const cache = createQueryCache();
    let first = 0;
    let second = 0;
    cache.subscribe("a", () => (first += 1));
    cache.subscribe("b", () => (second += 1));
    cache.set("a", 1);
    expect(first).toBe(1);
    expect(second).toBe(0);
  });

  it("builds a stable key", () => {
    expect(cacheKey("catalog", 2, "ar", undefined)).toBe("catalog/2/ar");
  });
});

describe("persistence", () => {
  it("round-trips through localStorage and drops corrupt entries", async () => {
    const store = new Map<string, string>();
    const fake = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
      key: (index: number) => [...store.keys()][index] ?? null,
      get length() {
        return store.size;
      },
    };
    const persistence = createLocalStoragePersistence("app", fake);
    await persistence.write("catalog", { value: 1 });
    expect(await persistence.read("catalog")).toEqual({ value: 1 });
    expect(await persistence.keys()).toEqual(["catalog"]);
    store.set("app.catalog", "{not json");
    expect(await persistence.read("catalog")).toBeUndefined();
    expect(store.has("app.catalog")).toBe(false);
  });

  it("refuses a key that looks like a secret", async () => {
    expect(isSensitiveKey("auth.token")).toBe(true);
    expect(isSensitiveKey("catalog/page1")).toBe(false);
    expect(persistable("auth.token").ok).toBe(false);
    const cache = createQueryCache({ persistence: createMemoryPersistence() });
    cache.set("auth.token", "abc");
    await cache.flush();
    expect(cache.keys()).toContain("auth.token");
  });

  it("hydrates from persistence after a reload", async () => {
    const persistence = createMemoryPersistence();
    const first = createQueryCache({ persistence });
    first.set("catalog", [item]);
    await first.flush();
    const second = createQueryCache({ persistence });
    await second.hydrate();
    expect(second.peek<typeof item[]>("catalog")?.value).toEqual([item]);
  });

  it("degrades to memory when IndexedDB is absent", async () => {
    const persistence = safePersistence(
      createIndexedDbPersistence({ database: "db", store: "s", factory: undefined }),
    );
    expect(await persistence.read("k")).toBeUndefined();
    await persistence.write("k", 1);
    expect(persistence.lastFailure()?.code).toBe("unknown");
  });
});

describe("pagination", () => {
  it("caches each cursor page separately", async () => {
    const cache = createQueryCache();
    const seen: string[] = [];
    const reader = createCursorReader<{ id: string }>({
      cache,
      keyBase: "orders",
      load: async (cursor) => {
        seen.push(cursor ?? "first");
        return ok({ items: [{ id: cursor ?? "a" }], next: cursor ? undefined : "c2" });
      },
    });
    await reader.read();
    await reader.read("c2");
    await reader.read();
    expect(seen).toEqual(["first", "c2"]);
  });

  it("walks every page and de-duplicates the overlap", async () => {
    const cache = createQueryCache();
    const reader = createCursorReader<{ id: string }>({
      cache,
      keyBase: "feed",
      identify: (entry) => entry.id,
      load: async (cursor) => {
        if (!cursor) return ok({ items: [{ id: "1" }, { id: "2" }], next: "p2" });
        return ok({ items: [{ id: "2" }, { id: "3" }] });
      },
    });
    const all = await reader.readAll();
    expect(all.ok && all.value.map((entry) => entry.id)).toEqual(["1", "2", "3"]);
  });

  it("computes the offset page from the page number", async () => {
    const cache = createQueryCache();
    const offsets: number[] = [];
    const reader = createOffsetReader<{ id: string }>({
      cache,
      keyBase: "catalog",
      pageSize: 20,
      load: async (offset) => {
        offsets.push(offset);
        return ok({ items: [{ id: String(offset) }], total: 100 });
      },
    });
    await reader.read(3);
    await reader.read(3);
    expect(offsets).toEqual([40]);
  });

  it("merges pages without duplicates", () => {
    expect(mergePages([{ items: [{ id: "1" }, { id: "2" }] }, { items: [{ id: "2" }] }], (entry) => entry.id)).toEqual([
      { id: "1" },
      { id: "2" },
    ]);
  });
});
