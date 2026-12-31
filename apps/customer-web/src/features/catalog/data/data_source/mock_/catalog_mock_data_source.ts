import type { Product } from "@shop/shared/domain/shop";
import type { CatalogDataSource } from "../catalog_data_source";

/** Deterministic fixture used by tests that need a fixed catalog. */
export function mockCatalog(products: Product[]): CatalogDataSource {
  return {
    list: () => ({ products, total: products.length }),
    facets: () => ({
      total: products.length,
      brands: [],
      categories: [],
      sizes: [],
      packs: [],
      sellers: [],
    }),
    product: (id) => products.find((p) => p.id === id),
    related: (product, limit) =>
      products.filter((p) => p.id !== product.id).slice(0, limit),
  };
}
