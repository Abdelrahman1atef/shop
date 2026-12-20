import type { Product } from "../../../../../shared/domain/shop";
import type { CatalogScope, SortOrder } from "../enums/collections";

export type CatalogQuery = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
};

export type CatalogProducts = {
  products: Product[];
  total: number;
};

export type CatalogProduct = Product;
