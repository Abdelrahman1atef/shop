import type { Failure } from "../../../core/result/failure";
import type { Order } from "../../../shared/domain/shop";
import type { OrderHistoryFilter, OrderStageFilter } from "../data/model/enums/order_scopes";

export type OrdersState =
  | { status: "loading" }
  | { status: "success"; orders: Order[] }
  | { status: "error"; failure: Failure };

export type OrderFilterState = {
  history: OrderHistoryFilter;
  stage: OrderStageFilter;
  search: string;
};
