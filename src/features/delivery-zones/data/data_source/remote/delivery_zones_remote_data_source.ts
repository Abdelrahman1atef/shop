import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { DeliveryZonesDataSource } from "../delivery_zones_data_source";
import type { DeliveryZonesList } from "../../model/responses/delivery_zones";
import { delivery_zonesEndpoints } from "./endpoints";

/** Network implementation; the local demo store is active in this build. */
export class DeliveryZonesRemoteDataSource implements DeliveryZonesDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(): DeliveryZonesList {
    void this.api.get(Object.values(delivery_zonesEndpoints)[0] as string, z.unknown());
    throw new Error("delivery-zones API is not configured in this build.");
  }
}
