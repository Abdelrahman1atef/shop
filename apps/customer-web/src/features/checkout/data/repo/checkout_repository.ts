import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { Delivery } from "@shop/shared/domain/shop";
import type { DeliveryQuote } from "../model/responses/delivery_quote";
import type { PlacedOrder } from "../model/responses/placed_order";
import type { OrderRequest } from "../model/requests/order_request";

export interface CheckoutRepository {
  quote(delivery: Delivery): MaybeAsyncResult<DeliveryQuote>;
  place(request: OrderRequest, key: string): MaybeAsyncResult<PlacedOrder>;
}
