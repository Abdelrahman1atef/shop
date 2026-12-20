import type { Product } from "../../../../shared/domain/shop";
import type { MaybeAsyncResult } from "../../../../core/result/result";
import type {
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../model/responses/catalog_products";

export interface CatalogRepository {
  list(query: CatalogQuery): MaybeAsyncResult<CatalogProducts>;
  product(id: string): MaybeAsyncResult<CatalogProduct | undefined>;
  related(product: Product, limit: number): MaybeAsyncResult<Product[]>;
}
