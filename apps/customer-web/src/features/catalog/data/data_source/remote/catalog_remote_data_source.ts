import { z } from "zod";
import type { ApiConsumer } from "@shop/core/http/api_consumer";
import type { Product } from "@shop/shared/domain/shop";
import type { CatalogDataSource } from "../catalog_data_source";
import type {
  CatalogFacets,
  CatalogProducts,
  CatalogQuery,
} from "../../model/responses/catalog_products";
import { catalogEndpoints } from "./endpoints";

const productSchema = z.record(z.string(), z.unknown());

/**
 * Network implementation of the catalog contract. It is not wired into the
 * composition root: the demo store has no backend, so CatalogLocalDataSource
 * is active. Swapping the datasource in catalog_di.tsx is the only change
 * needed once the API exists.
 */
export class CatalogRemoteDataSource implements CatalogDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(query: CatalogQuery): CatalogProducts {
    void this.api.get(
      catalogEndpoints.products,
      z.array(productSchema),
      { headers: { "X-Catalog-Query": JSON.stringify(query) } },
    );
    throw new Error("Catalog API is not configured in this build.");
  }

  facets(): CatalogFacets {
    throw new Error("Catalog API is not configured in this build.");
  }

  product(id: string) {
    void this.api.get(catalogEndpoints.product(id), productSchema);
    return undefined;
  }

  related(_product: Product, _limit: number) {
    return [];
  }
}
