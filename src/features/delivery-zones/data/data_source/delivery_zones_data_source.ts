import type { DeliveryZonesList } from "../model/responses/delivery_zones";

export interface DeliveryZonesDataSource {
  list(): DeliveryZonesList;
}
