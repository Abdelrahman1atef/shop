import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { DeliveryZonesDataSource } from "../delivery_zones_data_source";
import type { DeliveryZonesList } from "../../model/responses/delivery_zones";

export class DeliveryZonesLocalDataSource implements DeliveryZonesDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list(): DeliveryZonesList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return { zones: result.value.zones };
  }
}
