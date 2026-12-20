import type { Product } from "@shop/shared/domain/shop";
import type {
  CatalogFacets,
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../model/responses/catalog_products";

export interface CatalogDataSource {
  list(query: CatalogQuery): CatalogProducts;
  /** The counts beside each filter option, for the filter panel. */
  facets(query: CatalogQuery): CatalogFacets;
  product(id: string): CatalogProduct | undefined;
  related(product: Product, limit: number): Product[];
}
