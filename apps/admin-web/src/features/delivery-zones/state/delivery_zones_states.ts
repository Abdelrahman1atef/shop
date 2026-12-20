import type { Failure } from "@shop/core/result/failure";
import type { Zone } from "@shop/shared/domain/delivery";

export type DeliveryZonesState =
  | { status: "loading" }
  | { status: "success"; zones: Zone[] }
  | { status: "error"; failure: Failure };
