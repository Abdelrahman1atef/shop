import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { Order } from "../../../../domain/shop";
import type { OrderList } from "../model/responses/orders";
import type { OrdersPage } from "../data_source/orders_data_source";

export interface OrdersRepository {
  list(page?: OrdersPage): MaybeAsyncResult<OrderList>;
  order(id: string): MaybeAsyncResult<Order | undefined>;
}
