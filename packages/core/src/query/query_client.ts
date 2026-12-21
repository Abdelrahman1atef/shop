import { QueryClient } from "@tanstack/react-query";
import { forgetReads } from "./read";

/**
 * The query cache for repository reads that come from the API. Reads that the demo store
 * answers synchronously go through the read-through cache in `read.ts`, which is cleared by the
 * same invalidation whenever the shared shop snapshot changes.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 5 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});

export function invalidateAll() {
  // The store changed, so every read-through answer that was built from it is wrong now.
  forgetReads();
  return queryClient.invalidateQueries();
}
