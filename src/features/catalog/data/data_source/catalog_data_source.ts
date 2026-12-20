import type { Product } from "../../../../shared/domain/shop";
import type {
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../model/responses/catalog_products";

export interface CatalogDataSource {
  list(query: CatalogQuery): CatalogProducts;
  product(id: string): CatalogProduct | undefined;
  related(product: Product, limit: number): Product[];
}
