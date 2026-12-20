import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { DeliveryZonesList } from "../model/responses/delivery_zones";

export interface DeliveryZonesRepository {
  list(): MaybeAsyncResult<DeliveryZonesList>;
}
