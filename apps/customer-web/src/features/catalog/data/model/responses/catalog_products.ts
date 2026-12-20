import type { Product } from "@shop/shared/domain/shop";
import type { CatalogScope, SortOrder } from "../enums/collections";

export type CatalogQuery = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
  /** 24 cards per page; the home rows and New arrivals keep their own short lists. */
  page?: number;
  pageSize?: number;
};

export type CatalogProducts = {
  products: Product[];
  total: number;
};

export type CatalogProduct = Product;
