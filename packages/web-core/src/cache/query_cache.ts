import type { Failure } from "../result/failure";
import { err, ok, type Result } from "../result/result";
import { createInFlight } from "../http/dedupe";
import { persistable, type Persistence } from "./persistence";

export type CacheEntry<T> = {
  value: T;
  updatedAt: number;
  ttlMs: number;
  etag?: string;
};

export type CacheSnapshot<T> = { value: T; stale: boolean; updatedAt: number };

export type CacheEventType = "set" | "invalidate" | "revalidate" | "hydrate" | "optimistic" | "rollback";

export type CacheEvent = { type: CacheEventType; key: string };

/** A loader receives a signal so a superseded read can be aborted. */
export type Loader<T> = (signal: AbortSignal) => Promise<Result<T, Failure>>;

export type ReadOptions = {
  ttlMs?: number;
  /** Answer from the stale copy now and refresh behind the caller. */
  staleWhileRevalidate?: boolean;
  signal?: AbortSignal;
  /** Skip the fresh copy and go to the loader. */
  force?: boolean;
};

export type QueryCacheOptions = {
  now?: () => number;
  defaultTtlMs?: number;
  persistence?: Persistence;
  onEvent?: (event: CacheEvent) => void;
};

export type QueryCache = {
  peek<T>(key: string): CacheSnapshot<T> | undefined;
  set<T>(key: string, value: T, options?: { ttlMs?: number; etag?: string }): void;
  invalidate(match: string | ((key: string) => boolean)): void;
  clear(): void;
  keys(): string[];
  readThrough<T>(key: string, loader: Loader<T>, options?: ReadOptions): Promise<Result<T, Failure>>;
  revalidate<T>(key: string, loader: Loader<T>, options?: ReadOptions): Promise<Result<T, Failure>>;
  optimistic<T, U>(
    key: string,
    patch: (current: T | undefined) => T,
    run: () => Promise<Result<U, Failure>>,
  ): Promise<Result<U, Failure>>;
  subscribe(key: string, listener: () => void): () => void;
  subscribeAll(listener: (event: CacheEvent) => void): () => void;
  hydrate(): Promise<void>;
  flush(): Promise<void>;
};

/**
 * Read-through cache with stale-while-revalidate.
 *
 * The three behaviours that matter are all here rather than in a screen:
 * a fresh copy answers without a request; a stale copy answers immediately and
 * refreshes behind the caller; and two callers asking for the same key in the
 * same tick share one request. Every write is observable, so a component can
 * re-render without polling.
 */
export function createQueryCache(options: QueryCacheOptions = {}): QueryCache {
  const now = options.now ?? (() => Date.now());
  const defaultTtlMs = options.defaultTtlMs ?? 30_000;
  const entries = new Map<string, CacheEntry<unknown>>();
  const listeners = new Map<string, Set<() => void>>();
  const anyListeners = new Set<(event: CacheEvent) => void>();
  const inFlight = createInFlight<unknown>();
  const dirty = new Set<string>();

  function emit(type: CacheEventType, key: string) {
    options.onEvent?.({ type, key });
    for (const listener of anyListeners) listener({ type, key });
    const perKey = listeners.get(key);
    if (perKey) for (const listener of perKey) listener();
  }

  function store<T>(key: string, value: T, ttlMs: number, etag?: string) {
    entries.set(key, { value, updatedAt: now(), ttlMs, etag });
    if (persistable(key).ok) dirty.add(key);
    emit("set", key);
  }

  async function writePersisted(key: string) {
    const persistence = options.persistence;
    if (!persistence) return;
    const entry = entries.get(key);
    if (!entry) return;
    if (!persistable(key).ok) return;
    await persistence.write(key, entry);
    dirty.delete(key);
  }

  const cache: QueryCache = {
    peek<T>(key: string): CacheSnapshot<T> | undefined {
      const entry = entries.get(key) as CacheEntry<T> | undefined;
      if (!entry) return undefined;
      return { value: entry.value, stale: now() - entry.updatedAt >= entry.ttlMs, updatedAt: entry.updatedAt };
    },

    set<T>(key: string, value: T, setOptions: { ttlMs?: number; etag?: string } = {}) {
      store(key, value, setOptions.ttlMs ?? defaultTtlMs, setOptions.etag);
      void writePersisted(key);
    },

    invalidate(match: string | ((key: string) => boolean)) {
      const hit = typeof match === "string" ? (key: string) => key === match || key.startsWith(`${match}/`) : match;
      for (const key of [...entries.keys()]) {
        if (!hit(key)) continue;
        entries.delete(key);
        dirty.delete(key);
        void options.persistence?.remove(key);
        emit("invalidate", key);
      }
    },

    clear() {
      cache.invalidate(() => true);
    },

    keys() {
      return [...entries.keys()];
    },

    async readThrough<T>(key: string, loader: Loader<T>, readOptions: ReadOptions = {}) {
      const entry = entries.get(key) as CacheEntry<T> | undefined;
      const ttlMs = readOptions.ttlMs ?? defaultTtlMs;
      if (entry && !readOptions.force) {
        const stale = now() - entry.updatedAt >= entry.ttlMs;
        if (!stale) return ok(entry.value);
        if (readOptions.staleWhileRevalidate ?? true) {
          void cache.revalidate(key, loader, { ...readOptions, signal: undefined });
          return ok(entry.value);
        }
      }
      return cache.revalidate(key, loader, { ...readOptions, ttlMs });
    },

    async revalidate<T>(key: string, loader: Loader<T>, readOptions: ReadOptions = {}) {
      const ttlMs = readOptions.ttlMs ?? defaultTtlMs;
      const result = (await inFlight.run(
        key,
        async (signal) => {
          const loaded = await loader(signal);
          if (loaded.ok) {
            store(key, loaded.value, ttlMs);
            emit("revalidate", key);
            void writePersisted(key);
          }
          return loaded as Result<unknown, Failure>;
        },
        readOptions.signal,
      )) as Result<T, Failure>;
      return result;
    },

    async optimistic<T, U>(
      key: string,
      patch: (current: T | undefined) => T,
      run: () => Promise<Result<U, Failure>>,
    ) {
      const before = entries.get(key) as CacheEntry<T> | undefined;
      const next = patch(before?.value);
      entries.set(key, { value: next, updatedAt: now(), ttlMs: before?.ttlMs ?? defaultTtlMs, etag: before?.etag });
      emit("optimistic", key);
      const result = await run();
      if (!result.ok) {
        // The server refused, so the copy on screen was never true. Put the old
        // one back before anyone can act on the lie.
        if (before) entries.set(key, before);
        else entries.delete(key);
        emit("rollback", key);
      }
      return result;
    },

    subscribe(key: string, listener: () => void) {
      const set = listeners.get(key) ?? new Set<() => void>();
      set.add(listener);
      listeners.set(key, set);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(key);
      };
    },

    subscribeAll(listener: (event: CacheEvent) => void) {
      anyListeners.add(listener);
      return () => anyListeners.delete(listener);
    },

    async hydrate() {
      const persistence = options.persistence;
      if (!persistence) return;
      let keys: string[] = [];
      try {
        keys = await persistence.keys();
      } catch {
        return;
      }
      for (const key of keys) {
        if (entries.has(key) || !persistable(key).ok) continue;
        try {
          const stored = (await persistence.read(key)) as CacheEntry<unknown> | undefined;
          if (stored && typeof stored === "object" && "value" in stored && typeof stored.updatedAt === "number") {
            entries.set(key, stored);
            emit("hydrate", key);
          }
        } catch {
          continue;
        }
      }
    },

    async flush() {
      for (const key of [...dirty]) await writePersisted(key);
    },
  };

  return cache;
}

/** Builds a stable cache key from a prefix and its parts, skipping empties. */
export function cacheKey(...parts: (string | number | boolean | undefined | null)[]): string {
  return parts
    .filter((part) => part !== undefined && part !== null && part !== "")
    .map((part) => String(part))
    .join("/");
}

/** A failed load never poisons the cache: the stale copy stays, if there was one. */
export function failureOf<T>(result: Result<T, Failure>): Failure | undefined {
  return result.ok ? undefined : result.error;
}

export { err };
