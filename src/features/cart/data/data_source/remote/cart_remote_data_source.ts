import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { CartDataSource } from "../cart_data_source";
import type { CartLines } from "../../model/responses/cart_lines";
import { cartEndpoints } from "./endpoints";

/** Network implementation; the local demo cart is the active datasource. */
export class CartRemoteDataSource implements CartDataSource {
  constructor(private readonly api: ApiConsumer) {}

  lines(): CartLines {
    void this.api.get(cartEndpoints.cart, z.unknown());
    throw new Error("Cart API is not configured in this build.");
  }
}
