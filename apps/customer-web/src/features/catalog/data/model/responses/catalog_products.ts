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
  /**
   * One value of one size group, keyed `Group=Value` (e.g. `Glove size=L`) so a value that two
   * groups happen to share is still two different filters.
   */
  size?: string;
  /** A pack size the listing is sold in, in units. */
  packSize?: number;
  /** A supplier with a published offer on the listing. */
  seller?: string;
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

/** A size option: the group it belongs to, the key the filter uses, and the text it prints. */
export type CatalogSizeFacet = CatalogFacet & { group: string; label: string };

/**
 * The counts the filter panel prints. `total` is what the current filters
 * leave; each list is counted with its own constraint lifted, so the panel
 * never hides the options that are still reachable.
 */
export type CatalogFacets = {
  total: number;
  brands: CatalogFacet[];
  categories: CatalogFacet[];
  /**
   * The size values the listings in scope offer, each carrying the option group it came from, so
   * the panel can show one vocabulary under its own heading instead of one mixed list.
   */
  sizes: CatalogSizeFacet[];
  /** Pack sizes the listings are sold in, as unit counts in a string. */
  packs: CatalogFacet[];
  /** Suppliers with a published offer on a listing in scope, by supplier id. */
  sellers: CatalogFacet[];
};
