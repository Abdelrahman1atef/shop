import { useCallback, useEffect, useRef, useState } from "react";
import type { QueryCache, Loader } from "../cache/query_cache";
import type { Failure } from "../result/failure";

export type ResourceState<T> = {
  status: "loading" | "success" | "error";
  data?: T;
  failure?: Failure;
  /** True while a refresh runs behind data that is already on screen. */
  revalidating: boolean;
};

export type Resource<T> = ResourceState<T> & { refresh: () => void };

/**
 * A component's view of the cache: it shows what is there immediately, then
 * whatever the loader says, and it stops caring the moment the route changes.
 * The loader lives in a ref so an inline arrow does not restart the request on
 * every render, which is the bug this hook exists to prevent.
 */
export function useResource<T>(options: {
  cache: QueryCache;
  cacheKey: string;
  load: Loader<T>;
  ttlMs?: number;
  enabled?: boolean;
}): Resource<T> {
  const { cache, cacheKey, enabled = true } = options;
  const loadRef = useRef(options.load);
  loadRef.current = options.load;
  const [state, setState] = useState<ResourceState<T>>(() => {
    const cached = cache.peek<T>(cacheKey);
    return cached
      ? { status: "success", data: cached.value, revalidating: cached.stale }
      : { status: "loading", revalidating: false };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const cached = cache.peek<T>(cacheKey);
    setState((current) =>
      cached
        ? { status: "success", data: cached.value, revalidating: true, ...(current.failure ? {} : {}) }
        : { status: "loading", revalidating: false },
    );
    const unsubscribe = cache.subscribe(cacheKey, () => {
      const next = cache.peek<T>(cacheKey);
      if (next) setState({ status: "success", data: next.value, revalidating: false });
    });
    void cache
      .readThrough(cacheKey, loadRef.current, { ttlMs: options.ttlMs, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.ok) {
          setState({ status: "success", data: result.value, revalidating: false });
          return;
        }
        if (result.error.code === "cancelled") return;
        setState((current) =>
          current.data !== undefined
            ? { ...current, revalidating: false, failure: result.error }
            : { status: "error", failure: result.error, revalidating: false },
        );
      });
    return () => {
      controller.abort();
      unsubscribe();
    };
  }, [cache, cacheKey, enabled, options.ttlMs, attempt]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, refresh };
}
