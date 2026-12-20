import type { Shop } from "../../domain/shop";
import type { Action } from "../shop_commands";
import type { Result } from "@shop/core/result/result";

/** The shop aggregate: one read, one command entry point, one subscription. */
export interface ShopRepository {
  read(): Result<Shop, import("@shop/core/result/failure").Failure>;
  dispatch(
    action: Action | "reset",
  ): Result<Shop, import("@shop/core/result/failure").Failure>;
  subscribe(listener: () => void): () => void;
  warning(): string;
}
