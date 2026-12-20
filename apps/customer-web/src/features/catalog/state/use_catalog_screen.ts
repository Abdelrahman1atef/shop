import { useEffect, useMemo } from "react";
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
  const screen = useMemo<CatalogState>(() => {
    const answer = repository.list({
      scope,
      search,
      sort,
      filters,
      page,
      pageSize,
    });
    return answer instanceof Promise
      ? { status: "loading" }
      : toCatalogState(answer);
  }, [repository, scope, search, sort, filters, page, pageSize, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
