import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import { quote } from "../../../../../shared/domain/delivery";
import type { Delivery } from "../../../../../shared/domain/shop";
import type { CheckoutDataSource } from "../checkout_data_source";
import type { DeliveryQuote } from "../../model/responses/delivery_quote";

export class CheckoutLocalDataSource implements CheckoutDataSource {
  constructor(private readonly shop: ShopRepository) {}

  quote(delivery: Delivery): DeliveryQuote {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const { country = "Egypt", city, district } = delivery;
    const { fee, rate } = quote(result.value.zones, country, city, district);
    return { fee, rate };
  }
}
