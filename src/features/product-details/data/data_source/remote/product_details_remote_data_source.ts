import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { ProductDetailsDataSource } from "../product_details_data_source";
import type { ProductDetails } from "../../model/responses/product_details";
import { productDetailsEndpoints } from "./endpoints";

/** Network implementation; the local store is the active datasource. */
export class ProductDetailsRemoteDataSource implements ProductDetailsDataSource {
  constructor(private readonly api: ApiConsumer) {}

  load(id: string): ProductDetails {
    void this.api.get(productDetailsEndpoints.product(id), z.unknown());
    throw new Error("Product API is not configured in this build.");
  }
}
