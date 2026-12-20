import type { Product } from "@shop/shared/domain/shop";
import type { MaybeAsyncResult } from "@shop/core/result/result";
import type {
  CatalogFacets,
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../model/responses/catalog_products";

export interface CatalogRepository {
  list(query: CatalogQuery): MaybeAsyncResult<CatalogProducts>;
  facets(query: CatalogQuery): MaybeAsyncResult<CatalogFacets>;
  product(id: string): MaybeAsyncResult<CatalogProduct | undefined>;
  related(product: Product, limit: number): MaybeAsyncResult<Product[]>;
}
