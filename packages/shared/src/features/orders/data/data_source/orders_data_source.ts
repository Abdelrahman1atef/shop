import type { Order } from "../../../../domain/shop";
import type { OrderList } from "../model/responses/orders";

/** One page of orders, or every order when no limit is given. The filters narrow before paging. */
export type OrdersPage = {
  /** The session supplier: a supplier reads only the orders that carry its lines. */
  supplier?: string;
  /** The session customer: a signed-in person reads only the orders their number owns. */
  customer?: string;
  limit?: number;
  offset?: number;
  /** The customer history tabs: Delivered, or everything not delivered yet. */
  history?: string;
  /** One order stage, or All. */
  stage?: string;
  search?: string;
};

export interface OrdersDataSource {
  list(page?: OrdersPage): OrderList | Promise<OrderList>;
  order(id: string): Order | undefined | Promise<Order | undefined>;
}
