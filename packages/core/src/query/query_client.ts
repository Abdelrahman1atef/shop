import { QueryClient } from "@tanstack/react-query";

/**
 * One cache for every repository read. The local datasource resolves
 * synchronously, so entries are revalidated on each mount and invalidated
 * whenever the shared shop snapshot changes.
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
  return queryClient.invalidateQueries();
}
