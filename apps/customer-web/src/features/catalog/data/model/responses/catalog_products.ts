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
};

export type CatalogQuery = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
  filters?: CatalogFilters;
  /** 24 cards per page; the home rows and New arrivals keep their own short lists. */
  page?: number;
  pageSize?: number;
};

export type CatalogProducts = {
  products: Product[];
  total: number;
};

export type CatalogProduct = Product;
