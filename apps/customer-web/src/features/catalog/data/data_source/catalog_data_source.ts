import type { Product } from "@shop/shared/domain/shop";
import type {
  CatalogFacets,
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../model/responses/catalog_products";

/**
 * The catalog's source. The demo store answers on the spot and the API answers later, so every
 * method may return either; the repository settles the two into one answer.
 */
export interface CatalogDataSource {
  list(query: CatalogQuery): CatalogProducts | Promise<CatalogProducts>;
  /** The counts beside each filter option, for the filter panel. */
  facets(query: CatalogQuery): CatalogFacets | Promise<CatalogFacets>;
  product(id: string): CatalogProduct | undefined | Promise<CatalogProduct | undefined>;
  related(product: Product, limit: number): Product[] | Promise<Product[]>;
}
