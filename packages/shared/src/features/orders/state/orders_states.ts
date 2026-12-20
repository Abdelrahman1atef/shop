import type { Failure } from "@shop/core/result/failure";
import type { Order } from "../../../domain/shop";
import type { OrderHistoryFilter, OrderStageFilter } from "../data/model/enums/order_scopes";

export type OrdersState =
  | { status: "loading" }
  | { status: "success"; orders: Order[]; total: number }
  | { status: "error"; failure: Failure };

export type OrderFilterState = {
  history: OrderHistoryFilter;
  stage: OrderStageFilter;
  search: string;
};
