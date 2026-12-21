import { useEffect, useMemo, useRef } from "react";
import { readThrough } from "@shop/core/query/read";
import { queryKeys } from "@shop/core/query/query_keys";
import { useShop } from "@shop/shared/state/use_shop";
import { useCatalogRepository } from "../di/catalog_di";
import { toCatalogState, type CatalogState } from "./catalog_states";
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
): CatalogState {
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
  const screen = useMemo<CatalogState>(() => {
    const answer = readThrough(
      [...queryKeys.catalog.list(scope), search, sort, filters, page, pageSize],
      () => repository.list({ scope, search, sort, filters, page, pageSize }),
      { staleTime: 10_000, signal: control.signal },
    );
    return answer instanceof Promise
      ? { status: "loading" }
      : toCatalogState(answer);
  }, [repository, scope, search, sort, filters, page, pageSize, shop, control]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
