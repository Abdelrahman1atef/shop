import { useEffect, useMemo, useRef } from "react";
import { useRead } from "@shop/core/query/use_read";
import { queryKeys } from "@shop/core/query/query_keys";
import { useShop } from "@shop/shared/state/use_shop";
import { useCatalogRepository } from "../di/catalog_di";
import type { CatalogState } from "./catalog_states";
import { useCatalogStore } from "./catalog_store";
import type { CatalogScope, SortOrder } from "../data/model/enums/collections";
import type { CatalogFilters } from "../data/model/responses/catalog_products";

/**
 * Derives the catalog screen state from the repository. The local datasource
 * answers synchronously, so the first paint already has products; the same
 * union covers the API path, which resolves later.
 */
export function useCatalogScreen(
  scope: CatalogScope,
  search: string,
  sort: SortOrder,
  filters: CatalogFilters = {},
  page = 0,
  pageSize = 24,
): CatalogState & { retry: () => void } {
  const repository = useCatalogRepository();
  const { shop } = useShop();
  const setScreen = useCatalogStore((state) => state.setScreen);
  // One key per result set: a new search, sort, filter or page is a new read, and the read it
  // replaces is cancelled rather than allowed to answer a screen that has moved on.
  const key = JSON.stringify([scope, search, sort, filters, page, pageSize]);
  const control = useMemo(() => new AbortController(), [key]);
  const previous = useRef<AbortController | null>(null);
  useEffect(() => {
    previous.current?.abort();
    previous.current = control;
  }, [control]);
  const read = useRead(
    [...queryKeys.catalog.list(scope), search, sort, filters, page, pageSize],
    () => repository.list({ scope, search, sort, filters, page, pageSize }),
    { staleTime: 10_000, signal: control.signal, revision: shop },
  );
  // The read is subscribed, so an answer that arrives later reaches this screen. `shop` stays in
  // the identity because the demo store is the source: a change to it is a change to the answer.
  const screen = useMemo<CatalogState>(() => {
    if (read.status === "loading") return { status: "loading" };
    if (read.status === "error") return { status: "error", failure: read.failure };
    return {
      status: "success",
      products: read.value.products,
      total: read.value.total,
      refreshing: read.refreshing,
      refreshFailure: read.refreshFailure,
    };
  }, [read]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return { ...screen, retry: read.retry } as CatalogState & { retry: () => void };
}
