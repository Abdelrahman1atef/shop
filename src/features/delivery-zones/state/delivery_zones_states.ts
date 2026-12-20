import type { Failure } from "../../../core/result/failure";
import type { Zone } from "../../../shared/domain/delivery";

export type DeliveryZonesState =
  | { status: "loading" }
  | { status: "success"; zones: Zone[] }
  | { status: "error"; failure: Failure };
