import { create } from "zustand";
import type { CatalogScope, SortOrder } from "../data/model/enums/collections";
import { defaultSort } from "../data/model/enums/collections";
import type { CatalogFilters } from "../data/model/responses/catalog_products";
import type { CatalogState } from "./catalog_states";

export type CatalogFilterState = Required<Pick<CatalogFilters, "inStock">> &
  Omit<CatalogFilters, "inStock">;

export const noFilters: CatalogFilterState = { inStock: false, nextDay: false };

/** Whether anything is narrowing the list, which decides what an empty result means. */
export function filtersActive(filters: CatalogFilterState) {
  return Boolean(
    filters.category ||
    filters.brand ||
    filters.size ||
    filters.seller ||
    filters.packSize !== undefined ||
    filters.inStock ||
    filters.nextDay ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined,
  );
}

/** How many filters are narrowing the list, for the count on the Filters button. */
export function activeFilterCount(filters: CatalogFilterState) {
  return [
    filters.category,
    filters.brand,
    filters.size,
    filters.seller,
    filters.packSize !== undefined ? true : undefined,
    filters.inStock || undefined,
    filters.nextDay || undefined,
    filters.minPrice !== undefined || filters.maxPrice !== undefined
      ? true
      : undefined,
  ].filter(Boolean).length;
}

type CatalogStore = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
  filters: CatalogFilterState;
  page: number;
  screen: CatalogState;
  setScope: (scope: CatalogScope) => void;
  setSearch: (search: string) => void;
  setSort: (sort: SortOrder) => void;
  setFilter: <K extends keyof CatalogFilterState>(
    key: K,
    value: CatalogFilterState[K],
  ) => void;
  clearFilters: () => void;
  setPage: (page: number) => void;
  setScreen: (screen: CatalogState) => void;
};

/**
 * The catalog's own controls. Every change that alters the result set goes back
 * to the first page, so a shopper never lands on a page that no longer exists.
 */
export const useCatalogStore = create<CatalogStore>()((set) => ({
  scope: "Home",
  search: "",
  sort: defaultSort,
  filters: noFilters,
  page: 0,
  screen: { status: "loading" },
  setScope: (scope) => set({ scope, page: 0, filters: noFilters }),
  setSearch: (search) => set({ search, page: 0, filters: noFilters }),
  setSort: (sort) => set({ sort, page: 0 }),
  setFilter: (key, value) =>
    set((state) => ({ filters: { ...state.filters, [key]: value }, page: 0 })),
  clearFilters: () => set({ filters: noFilters, page: 0 }),
  setPage: (page) => set({ page }),
  setScreen: (screen) => set({ screen }),
}));
