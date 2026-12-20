import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { Delivery } from "../../../../../shared/domain/shop";
import type { CheckoutDataSource } from "../checkout_data_source";
import type { DeliveryQuote } from "../../model/responses/delivery_quote";
import { checkoutEndpoints } from "./endpoints";

/** Network implementation of the delivery quote; unused in this build. */
export class CheckoutRemoteDataSource implements CheckoutDataSource {
  constructor(private readonly api: ApiConsumer) {}

  quote(delivery: Delivery): DeliveryQuote {
    void this.api.post(checkoutEndpoints.quote, delivery, z.unknown());
    throw new Error("Checkout API is not configured in this build.");
  }
}
