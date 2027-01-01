import { orderSchema } from "@shop/contract/orders";
import type { ApiConsumer } from "@shop/core/http/api_consumer";
import { createApiConsumer } from "@shop/core/http/client";
import { err, type MaybeAsyncResult } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import type { Delivery } from "@shop/shared/domain/shop";
import type { CheckoutDataSource } from "../checkout_data_source";
import type { DeliveryQuote } from "../../model/responses/delivery_quote";
import type { PlacedOrder } from "../../model/responses/placed_order";
import type { OrderRequest } from "../../model/requests/order_request";
import { checkoutEndpoints } from "./endpoints";

/**
 * The order, on the API.
 *
 * The idempotency key travels in `idempotency-key`, the header the order route reads. The same
 * key with the same body answers the answer it already holds; the same key with a different body
 * is refused rather than written twice. The client therefore mints one key per checkout attempt
 * and keeps it for every retry of that attempt.
 */
export class CheckoutRemoteDataSource implements CheckoutDataSource {
  private readonly api: ApiConsumer;

  constructor(api?: ApiConsumer) {
    // The transport is the shared one, the same seam the categories and the catalogue use.
    this.api = api ?? createApiConsumer();
  }

  quote(_delivery: Delivery): MaybeAsyncResult<DeliveryQuote> {
    // The order is priced by the API when it is placed; the screen shows the cart's numbers until
    // then, so there is no separate quote read to make.
    return err(failure("unavailable", "The delivery quote is not served yet."));
  }

  place(request: OrderRequest, key: string): MaybeAsyncResult<PlacedOrder> {
    if (!key) return err(failure("unknown", "The order needs an idempotency key."));
    return this.api.post(checkoutEndpoints.orders, request, orderSchema, {
      headers: { "idempotency-key": key },
    });
  }
}
