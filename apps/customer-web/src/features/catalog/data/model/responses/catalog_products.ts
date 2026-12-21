import type { Product } from "@shop/shared/domain/shop";
import type { CatalogScope, SortOrder } from "../enums/collections";

/** Extra constraints inside the current scope. All of them are optional. */
export type CatalogFilters = {
  /** A category id, offered only where the scope is not already that category. */
  category?: string;
  brand?: string;
  /** Cents, like every price in the store. */
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  /** Only what the store can put on the road in time to arrive tomorrow. */
  nextDay?: boolean;
};

export type CatalogQuery = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
  filters?: CatalogFilters;
  /** 24 cards per page; the home rows and New arrivals keep their own short lists. */
  page?: number;
  pageSize?: number;
  /** The moment a delivery promise is read at; the store's clock when it is not given. */
  now?: string;
};

export type CatalogProducts = {
  products: Product[];
  total: number;
};

export type CatalogProduct = Product;

/** One filter option and how many products choosing it would leave. */
export type CatalogFacet = { value: string; count: number };

/**
 * The counts the filter panel prints. `total` is what the current filters
 * leave; each list is counted with its own constraint lifted, so the panel
 * never hides the options that are still reachable.
 */
export type CatalogFacets = {
  total: number;
  brands: CatalogFacet[];
  categories: CatalogFacet[];
};
