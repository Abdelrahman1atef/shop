import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import { quote } from "@shop/shared/domain/delivery";
import type { Delivery } from "@shop/shared/domain/shop";
import { err, ok, type MaybeAsyncResult } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import type { CheckoutDataSource } from "../checkout_data_source";
import type { DeliveryQuote } from "../../model/responses/delivery_quote";
import type { PlacedOrder } from "../../model/responses/placed_order";
import type { OrderRequest } from "../../model/requests/order_request";

export class CheckoutLocalDataSource implements CheckoutDataSource {
  constructor(private readonly shop: ShopRepository) {}

  quote(delivery: Delivery): MaybeAsyncResult<DeliveryQuote> {
    const result = this.shop.read();
    if (result.isErr()) return err(result.error);
    const { country = "Egypt", city, district } = delivery;
    const { fee, rate } = quote(result.value.zones, country, city, district);
    return ok({ fee, rate });
  }

  /**
   * The demo store places its own orders through the store's `checkout` command, which the
   * checkout screen still calls in demo mode. This path exists so the two sources answer the same
   * contract; it is not the demo's way of ordering.
   */
  place(_request: OrderRequest, _key: string): MaybeAsyncResult<PlacedOrder> {
    return err(failure("unavailable", "Orders are placed in the demo store."));
  }
}
