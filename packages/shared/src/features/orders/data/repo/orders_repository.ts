import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { Order } from "../../../../domain/shop";
import type { OrderList } from "../model/responses/orders";

export interface OrdersRepository {
  list(): MaybeAsyncResult<OrderList>;
  order(id: string): MaybeAsyncResult<Order | undefined>;
}
