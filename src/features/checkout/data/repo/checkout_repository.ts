import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { Delivery } from "../../../../shared/domain/shop";
import type { DeliveryQuote } from "../model/responses/delivery_quote";

export interface CheckoutRepository {
  quote(delivery: Delivery): MaybeAsyncResult<DeliveryQuote>;
}
