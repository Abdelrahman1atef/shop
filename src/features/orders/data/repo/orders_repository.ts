import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { Order } from "../../../../shared/domain/shop";
import type { OrderList } from "../model/responses/orders";

export interface OrdersRepository {
  list(): MaybeAsyncResult<OrderList>;
  order(id: string): MaybeAsyncResult<Order | undefined>;
}
