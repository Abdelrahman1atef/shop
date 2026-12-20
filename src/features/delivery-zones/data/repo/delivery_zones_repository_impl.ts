import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { DeliveryZonesDataSource } from "../data_source/delivery_zones_data_source";
import type { DeliveryZonesList } from "../model/responses/delivery_zones";
import type { DeliveryZonesRepository } from "./delivery_zones_repository";

export class DeliveryZonesRepositoryImpl implements DeliveryZonesRepository {
  constructor(private readonly source: DeliveryZonesDataSource) {}

  list(): MaybeAsyncResult<DeliveryZonesList> {
    try {
      return ok(this.source.list());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
