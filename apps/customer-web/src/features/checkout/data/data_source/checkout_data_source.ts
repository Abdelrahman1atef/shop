import type { Delivery } from "@shop/shared/domain/shop";
import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { DeliveryQuote } from "../model/responses/delivery_quote";
import type { PlacedOrder } from "../model/responses/placed_order";
import type { OrderRequest } from "../model/requests/order_request";

export interface CheckoutDataSource {
  quote(delivery: Delivery): MaybeAsyncResult<DeliveryQuote>;
  /**
   * Places the order. `key` is the idempotency key for this attempt: the API replays the answer
   * it already holds when the same key arrives with the same body, which is what makes a retry
   * after a timeout safe instead of a second order.
   */
  place(request: OrderRequest, key: string): MaybeAsyncResult<PlacedOrder>;
}
