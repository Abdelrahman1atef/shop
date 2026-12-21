import type { Failure } from "../result/failure";
import { err, ok, type Result } from "../result/result";
import { cacheKey, type Loader, type QueryCache } from "./query_cache";

export type Page<T> = {
  items: T[];
  /** Cursor for the next page, when the API uses cursors. */
  next?: string;
  total?: number;
};

export type PagedResult<T> = { items: T[]; next?: string; total?: number };

/**
 * Cursor pagination: each page is its own cache entry, so going back to a page
 * the reader already saw is free, and the first page is the only one that has
 * to be refetched after a write.
 */
export function createCursorReader<T>(options: {
  cache: QueryCache;
  keyBase: string;
  load: (cursor: string | undefined, signal: AbortSignal) => Promise<Result<Page<T>, Failure>>;
  identify?: (item: T) => string;
  ttlMs?: number;
}) {
  const { cache, keyBase } = options;
  return {
    async read(cursor?: string, signal?: AbortSignal): Promise<Result<PagedResult<T>, Failure>> {
      const loader: Loader<Page<T>> = (inner) => options.load(cursor, inner);
      const result = await cache.readThrough(cacheKey(keyBase, cursor ?? "first"), loader, {
        ttlMs: options.ttlMs,
        signal,
      });
      if (!result.ok) return result;
      return ok({ items: result.value.items, next: result.value.next, total: result.value.total });
    },

    /** Walks the whole list once; the cap stops a bad `next` from looping. */
    async readAll(maxPages = 20): Promise<Result<T[], Failure>> {
      const collected: T[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < maxPages; page += 1) {
        const result = await this.read(cursor);
        if (!result.ok) return result;
        collected.push(...result.value.items);
        if (!result.value.next) return ok(dedupe(collected, options.identify));
        cursor = result.value.next;
      }
      return err({ code: "validation", message: `Stopped after ${maxPages} pages.` });
    },

    invalidate() {
      cache.invalidate(keyBase);
    },
  };
}

/**
 * Offset pagination: the page number is the key, so page 3 stays cached while
 * the reader moves to page 4. Deterministic only when the API's sort is total,
 * which is the caller's promise to keep.
 */
export function createOffsetReader<T>(options: {
  cache: QueryCache;
  keyBase: string;
  pageSize: number;
  load: (offset: number, limit: number, signal: AbortSignal) => Promise<Result<Page<T>, Failure>>;
  ttlMs?: number;
}) {
  const { cache, keyBase, pageSize } = options;
  return {
    async read(page = 1, signal?: AbortSignal): Promise<Result<PagedResult<T>, Failure>> {
      const offset = Math.max(0, page - 1) * pageSize;
      const loader: Loader<Page<T>> = (inner) => options.load(offset, pageSize, inner);
      const result = await cache.readThrough(cacheKey(keyBase, `offset=${offset}`), loader, {
        ttlMs: options.ttlMs,
        signal,
      });
      if (!result.ok) return result;
      return ok({ items: result.value.items, next: result.value.next, total: result.value.total });
    },
    invalidate() {
      cache.invalidate(keyBase);
    },
  };
}

export function dedupe<T>(items: readonly T[], identify?: (item: T) => string): T[] {
  if (!identify) return [...items];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const id = identify(item);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(item);
  }
  return out;
}

/** Concatenates loaded pages, dropping the overlap a shifting feed produces. */
export function mergePages<T>(pages: readonly Page<T>[], identify?: (item: T) => string): T[] {
  return dedupe(
    pages.flatMap((page) => page.items),
    identify,
  );
}
