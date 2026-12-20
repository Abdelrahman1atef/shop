import type { DeliveryQuote } from "../model/responses/delivery_quote";
import type { Delivery } from "@shop/shared/domain/shop";

export interface CheckoutDataSource {
  quote(delivery: Delivery): DeliveryQuote;
}
