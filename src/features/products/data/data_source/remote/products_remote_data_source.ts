import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { ProductsDataSource } from "../products_data_source";
import type { ProductList, ProductScope } from "../../model/responses/products";
import { productsEndpoints } from "./endpoints";

/** Network implementation; the local demo store is the active datasource. */
export class ProductsRemoteDataSource implements ProductsDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(scope: ProductScope): ProductList {
    void this.api.get(productsEndpoints.list, z.unknown(), {
      headers: { "X-Product-Scope": JSON.stringify(scope) },
    });
    throw new Error("Products API is not configured in this build.");
  }
}
