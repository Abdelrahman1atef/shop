import type { Order } from "../../../../shared/domain/shop";
import type { OrderList } from "../model/responses/orders";

export interface OrdersDataSource {
  list(): OrderList;
  order(id: string): Order | undefined;
}
